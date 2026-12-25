// The speech files. Each lies on the servers in pieces of 1 MiB with hashed names; the pieces come from our own server and from its copies
// at the same time, whoever is free takes the next one. A piece that fails or stands still is asked for at another place. The whole file is
// checked (SHA-256) and the pieces stay in the cache of the browser, so that a second visit, or a broken download, begins where it stopped.
export const PIECE = 1048576;
const CACHE = 'anet-ears-1', LANES = 4, STALL = 12000, ROUNDS = 4, WAIT = [800, 3000, 9000];
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Loader {
  // assets: name -> { size, sha256, pieces: [path] };  base: address of our own files;  mirrors: addresses of the copies
  constructor({ assets, base, mirrors = [], onBytes = () => {}, stall = STALL, wait = WAIT }) {
    const here = globalThis.location?.href;
    const at = (u) => new URL(u, here).href, own = at(base), away = [...new Set(mirrors.map(at))];
    this.assets = assets; this.own = own; this.onBytes = onBytes; this.stall = stall; this.wait = wait;
    // four requests at a time to every place; one only to our own server, whose line is narrow, as long as a copy answers
    this.sources = [...away.filter((url) => url !== own), own].map((url) => ({ url, home: url === own, lanes: 0, busy: 0, rate: 0, bad: 0 }));
    this.jobs = []; this.files = new Map(); this.wake = new Set();
  }

  // whole files as Uint8Array, in the order asked; the first ones asked for are fetched first
  async get(names) {
    const files = names.map((n) => this.file(n));
    this.report();
    return Promise.all(files.map((f) => f.done));
  }

  // the bytes are handed over once: whoever takes them keeps them
  forget(name) { this.files.delete(name); }
  stop() { this.over = true; for (const j of this.jobs) for (const t of j.running.values()) t.abort.abort(); this.jobs = []; this.ring(); }

  file(name) {
    let f = this.files.get(name);
    if (!f) { const spec = this.assets[name]; f = { name, spec, got: 0, size: spec?.size || 0 }; f.done = spec ? this.fetchFile(f) : Promise.reject(new Error(`no file ${name}`)); f.done.catch(() => {}); this.files.set(name, f); }
    return f;
  }

  async fetchFile(f) {
    const { spec } = f;
    for (let round = 0; ; round++) {
      f.bytes = new Uint8Array(spec.size); f.got = 0;
      const cache = await this.cache();
      await Promise.all(spec.pieces.map((path, i) => this.piece(f, path, i, cache, round)));
      if (hex(await crypto.subtle.digest('SHA-256', f.bytes)) === spec.sha256) { const b = f.bytes; f.bytes = null; return b; }
      // something is wrong with what we have got: throw it away and ask our own server alone, once
      await Promise.all(spec.pieces.map((path) => cache?.delete(this.own + path).catch(() => {})));
      if (round) throw new Error(`${f.name}: wrong check sum`);
    }
  }

  async cache() {
    if (this.store === undefined) this.store = globalThis.caches ? await caches.open(CACHE).catch(() => null) : null;
    return this.store;
  }

  async piece(f, path, i, cache, round) {
    const from = i * PIECE, size = Math.min(PIECE, f.spec.size - from), key = this.own + path;
    const kept = await cache?.match(key).then((r) => r?.arrayBuffer()).catch(() => null);
    if (kept?.byteLength === size) { f.bytes.set(new Uint8Array(kept), from); f.got += size; this.report(); return; }
    const buf = await new Promise((ok, no) => {
      this.jobs.push({ f, path, size, only: round ? this.own : null, tried: new Set(), running: new Map(), rounds: 0, from: 0, got: 0, ok, no });
      this.start();
    });
    f.bytes.set(buf, from);
    cache?.put(key, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {});
  }

  start() {
    for (const s of this.sources) while (s.lanes < LANES) { s.lanes++; this.lane(s); }
    this.ring();
  }
  ring() { const w = [...this.wake]; this.wake.clear(); w.forEach((ok) => ok()); }

  // the next piece for this place: one that nobody works on, else one that somebody much slower, or somebody who stands still, holds
  next(s) {
    const now = performance.now();
    if (s.home && s.busy && this.sources.some((x) => !x.home && x.bad < 3)) return null;
    for (const j of this.jobs) if (!j.running.size && !j.tried.has(s) && j.from <= now && (!j.only || j.only === s.url)) return j;
    if (this.jobs.some((j) => !j.running.size && !j.only)) return null;
    for (const j of this.jobs) {
      if (j.running.size !== 1 || j.running.has(s) || j.tried.has(s) || j.only) continue;
      const [other, t] = [...j.running][0];
      if (now - t.last > this.stall / 3 || (s.rate > other.rate * 1.5 && now - t.t0 > 400)) return j;
    }
    return null;
  }

  async lane(s) {
    while (this.jobs.length && !this.over) {
      const j = this.next(s);
      if (!j) { let ring; await Promise.race([new Promise((ok) => { ring = ok; this.wake.add(ok); }), pause(400)]); this.wake.delete(ring); continue; }
      const t = { abort: new AbortController(), t0: performance.now(), last: performance.now(), got: 0 };
      j.running.set(s, t); s.busy++;
      const dog = setInterval(() => { if (performance.now() - t.last > this.stall) t.abort.abort(); }, 500);
      let buf = null;
      try { buf = await this.ask(s, j, t); s.bad = 0; const ms = performance.now() - t.t0; s.rate = s.rate ? s.rate * 0.6 + (j.size / ms) * 0.4 : j.size / ms; } catch { /* asked for again below */ }
      clearInterval(dog); j.running.delete(s); s.busy--;
      if (j.over || this.over) continue;
      if (buf) {
        j.over = true; for (const o of j.running.values()) o.abort.abort();
        this.jobs.splice(this.jobs.indexOf(j), 1); j.f.got += j.size; j.got = 0; j.ok(buf); this.report();
      } else {
        s.bad++; j.tried.add(s); j.got = Math.max(0, ...[...j.running.values()].map((o) => o.got)); this.report();
        if (!j.running.size && this.sources.every((x) => j.tried.has(x) || (j.only && x.url !== j.only))) {   // nobody has it: a little later once more, from the beginning
          if (++j.rounds >= ROUNDS) { j.over = true; this.jobs.splice(this.jobs.indexOf(j), 1); j.no(new Error(`${j.path}: not to be had`)); } else { j.tried.clear(); j.from = performance.now() + this.wait[Math.min(j.rounds, this.wait.length) - 1]; }
        }
        if (s.bad > 2) await pause(Math.min(8000, 500 * s.bad));     // a place that fails again and again is asked less often
      }
      this.ring();
    }
    s.lanes--;
  }

  async ask(s, j, t) {
    const r = await fetch(s.url + j.path, { signal: t.abort.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: this.store ? 'no-store' : j.rounds || j.only ? 'reload' : 'default' });     // kept once, by us
    if (!r.ok || !r.body) throw new Error(`${r.status}`);
    const buf = new Uint8Array(j.size), rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      if (t.got + value.length > j.size) { rd.cancel().catch(() => {}); throw new Error('too long'); }
      buf.set(value, t.got); t.got += value.length; t.last = performance.now();
      if (t.got > j.got) { j.got = t.got; this.report(); }
    }
    if (t.got !== j.size) throw new Error('too short');
    return buf;
  }

  report() {
    const per = {};
    for (const [n, f] of this.files) per[n] = { got: f.got, size: f.size };
    for (const j of this.jobs) if (per[j.f.name]) per[j.f.name].got += j.got;
    this.onBytes(per);
  }

  // what is left in the cache from an older version goes
  async tidy() {
    const cache = await this.cache(), wanted = new Set(Object.values(this.assets).flatMap((a) => a.pieces.map((p) => this.own + p)));
    for (const r of (await cache?.keys().catch(() => [])) || []) if (!wanted.has(r.url)) cache.delete(r).catch(() => {});
  }
}
