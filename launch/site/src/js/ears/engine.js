// SPDX-License-Identifier: GPL-3.0-or-later
// Runs tinyasr and tinylid (https://github.com/dkaraush/tinyasr, GPL-3.0-or-later, by Dmytro Karaush) as WebAssembly on one thread.
// This file and worker.js are published under the same licence; they talk with the rest of the page by messages only.

// which build the browser can run: with relaxed SIMD (a third faster), with plain SIMD, or none
const can = (b) => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, ...b])); } catch { return false; } };
export const simd = () => can([10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
export const relaxed = () => can([10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]);

export class Engine {
  // wasm: compressed module;  vad: compressed voice detector
  static async make(wasm, vad) {
    const e = new Engine(), all = async (b) => new Uint8Array(await new Response(unzip(b)).arrayBuffer());
    e.x = (await WebAssembly.instantiate(await all(wasm), { env: { now: () => performance.now() / 1000 } })).instance.exports;
    e.vad = await all(vad); e.packs = {};
    return e;
  }

  get mem() { return new Uint8Array(this.x.memory.buffer); }
  text(p) { if (!p) return ''; const m = this.mem, e = m.indexOf(0, p); return new TextDecoder().decode(m.slice(p, e)); }
  // f gets the address of the bytes in the module's memory, for as long as it runs
  lend(b, f) { const n = b.byteLength, p = this.x.tinyasr_alloc(n); try { this.mem.set(new Uint8Array(b.buffer, b.byteOffset, n), p); return f(p, n); } finally { this.x.tinyasr_dealloc(p, n); } }
  word(s, f) { return this.lend(new TextEncoder().encode(`${s}\0`), f); }

  // unpacks straight into the module's memory: a pack is 46 MB, once is enough
  async pour(zip, f) {
    const n = new DataView(zip.buffer, zip.byteOffset + zip.byteLength - 4).getUint32(0, true), p = this.x.tinyasr_alloc(n), rd = unzip(zip).getReader();
    try {
      let at = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; if (at + value.length > n) throw new Error('unpacked file too long'); this.mem.set(value, p + at); at += value.length; }
      if (at !== n) throw new Error('unpacked file too short');
      return f(p, n);
    } finally { this.x.tinyasr_dealloc(p, n); }
  }

  async addPack(name, zip) {
    const m = await this.pour(zip, (p, n) => this.lend(this.vad, (v, vn) => this.lend(new Uint8Array(256), (err) => this.x.tinyasr_load(p, n, v, vn, err, 256) || this.fail(err))));
    const langs = []; for (let i = 0; i < this.x.tinyasr_lang_count(m); i++) langs.push(this.text(this.x.tinyasr_lang(m, i)));
    this.packs[name] = { m, langs };
  }
  fail(err) { throw new Error(this.text(err) || 'tinyasr'); }

  async addTongues(zip) {
    this.lid = await this.pour(zip, (p, n) => this.x.tinylid_load(p, n));
    if (!this.lid) throw new Error('tinylid');
    this.lend(this.vad, (v, n) => this.x.tinylid_set_vad(this.lid, v, n));
    this.tongues = []; for (let i = 0; i < this.x.tinylid_num_languages(this.lid); i++) this.tongues.push(this.text(this.x.tinylid_language(this.lid, i)));
  }

  // the parts of the sound with a voice in them, one after the other
  voice(pcm) {
    const out = this.x.tinyasr_alloc(pcm.byteLength);
    try { const n = Number(this.lend(pcm, (p) => this.x.tinylid_speech(this.lid, p, pcm.length, out))); return n > 0 ? new Float32Array(this.x.memory.buffer, out, n).slice() : new Float32Array(0); } finally { this.x.tinyasr_dealloc(out, pcm.byteLength); }
  }

  // language -> probability, for a sound that is all voice
  guess(voice) {
    const n = this.tongues.length, out = this.x.tinyasr_alloc(n * 4);
    try {
      if (this.lend(voice, (p) => this.x.tinylid_predict(this.lid, p, voice.length, 16000, 0, out))) return {};
      const y = new Float32Array(this.x.memory.buffer, out, n); return Object.fromEntries(this.tongues.map((t, i) => [t, y[i]]));
    } finally { this.x.tinyasr_dealloc(out, n * 4); }
  }

  // A recording piece by piece: a sentence is written down as soon as the pause after it has been heard. end() gives all the words:
  // [{ text, start, end, join }]. The words are the same as when the whole recording comes at once.
  write(name, lang, beam = 4) {
    const { x } = this, f = this.word(lang, (l) => this.lend(new Uint8Array(512), (err) => x.tinyasr_file_new(this.packs[name].m, l, beam, err, 512) || this.fail(err))), words = [];
    const read = () => { for (let r; (r = x.tinyasr_file_next(f));) words.push(...JSON.parse(this.text(r))); };
    return {
      push: (pcm) => { this.lend(pcm, (p) => x.tinyasr_file_push(f, p, pcm.length)); read(); },
      end: () => { x.tinyasr_file_finish(f); read(); x.tinyasr_file_free(f); return words; },
      drop: () => x.tinyasr_file_free(f),
    };
  }
}

export const unzip = (b) => new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
