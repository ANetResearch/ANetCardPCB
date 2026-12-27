// Reader for .fish files (SPEC.md, version 1.x). No dependencies; browsers from 2023 on (DecompressionStream 'deflate-raw') and Node 20.
//
//   import { openFish } from './fishfile.js'
//   const fish = await openFish('https://…/lutjanus-argentimaculatus.fish')      // address, File, Blob, ArrayBuffer or Uint8Array
//   fish.name('zh-Hant', 'en'); fish.citation(); (await fish.text('zh')).body
//   img.src = URL.createObjectURL(await fish.blob(fish.asset('side').path))      // unpacked, size, CRC and SHA-256 checked
//   fish.weight(52)                                                              // kilograms at 52 cm, or null
//
// From an address only the needed parts are fetched, if the server knows ranges. Same rules and same error codes as tools/fishfile.py.

export const MIMETYPE = 'application/vnd.tidings.fish+zip', VERSION = [1, 0]
const KNOWN_NEEDS = new Set(), MIB = 1 << 20, FIRST = 65536
const MAX = { file: 64 * MIB, entries: 512, entry: 64 * MIB, total: 256 * MIB, json: MIB, name: 200 }
const SHOWN = /^(image\/(webp|png)|audio\/(ogg|mpeg)|model\/gltf-binary)$/

/** A file that cannot be used. `code` is a short stable word, the message is for people. */
export class FishError extends Error {
  constructor(code, message) { super(message); this.name = 'FishError'; this.code = code }
}
/** The file is sound but needs a newer reader. Its id, names and scientific name can still be read. */
export class NewerVersion extends FishError {}

/** True for an entry name that section 1 of the specification allows. */
export function safeName(name) {
  const n = new TextEncoder().encode(name).length
  return n > 0 && n <= MAX.name && !/[\x00-\x1f\x7f-\x9f\\:]|\p{Surrogate}/u.test(name) && name.split('/').every((p) => p && p !== '.' && p !== '..') && name.normalize('NFC') === name
}

/** Key of `table` (language tag to anything) that fits the wanted tags best, or null. */
export function best(table, ...wanted) {
  const keys = Object.keys(table), have = new Map([...keys].reverse().map((k) => [k.toLowerCase(), k]))
  for (const tag of [...wanted, 'en']) for (const p = tag.toLowerCase().replace(/^zh-(tw|hk|mo)\b/, 'zh-hant').split('-'); p.length; p.pop()) if (have.has(p.join('-'))) return have.get(p.join('-'))
  return keys[0] ?? null
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength), isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x), own = (o, k) => (isObject(o) && Object.hasOwn(o, k) ? o[k] : undefined)

function entryName(raw, flags) {
  let name = ''
  try { name = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw) } catch {}
  if (!name || (!(flags & 0x800) && raw.some((c) => c > 127)) || !safeName(name.endsWith('/') ? name.slice(0, -1) : name)) throw new FishError('name', `entry name is not allowed: ${JSON.stringify(name)}`)
  return name
}

/** The local header at `pos`: the entry, and `at`, where its content begins. */
function localHeader(b, pos = 0) {
  if (b.length < pos + 30 || view(b).getUint32(pos, true) !== 0x04034b50) throw new FishError('zip', 'no local header where one is expected')
  const v = view(b), u2 = (o) => v.getUint16(pos + o, true), u4 = (o) => v.getUint32(pos + o, true), n = u2(26), at = pos + 30 + n + u2(28)
  if (b.length < pos + 30 + n) throw new FishError('zip', 'the file ends within a header')
  return { path: entryName(b.subarray(pos + 30, pos + 30 + n), u2(6)), start: pos, flags: u2(6), method: u2(8), crc: u4(14), packed: u4(18), bytes: u4(22), at }
}

async function unpack(e, data) {
  if (e.flags & 0x41) throw new FishError('encrypted', `${e.path} is encrypted`)
  if (e.bytes > (e.path === 'fish.json' ? MAX.json : MAX.entry)) throw new FishError('limit', `${e.path} is larger than allowed`)
  if (e.method === 8) {
    const out = new Uint8Array(e.bytes), r = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
    let n = 0, ok = true
    try {
      for (let c; ok && !(c = await r.read()).done; n += c.value.length) if (n + c.value.length > e.bytes) ok = false; else out.set(c.value, n)
    } catch { ok = false }
    if (!ok) r.cancel().catch(() => {})
    if (!ok || n !== e.bytes) throw new FishError('damaged', `${e.path} cannot be unpacked`)
    data = out
  } else if (e.method !== 0) throw new FishError('method', `${e.path} is packed with unknown method ${e.method}`)
  if (data.length !== e.bytes || crc32(data) !== e.crc) throw new FishError('damaged', `${e.path} is damaged`)
  return data
}

class Local {
  constructor(blob) { this.blob = blob; this.size = blob.size; if (this.size > MAX.file) throw new FishError('limit', 'the file is larger than allowed') }
  async read(start, end) { return new Uint8Array(await this.blob.slice(start, Math.max(start, end)).arrayBuffer()) }
}

class Http {
  remote = true; size = null; whole = null; head = null; requests = 0; fetched = 0
  constructor(url, get) { this.url = url; this.get = get }

  async read(start, end) {
    if (this.size !== null) end = Math.min(end, this.size)
    if (end <= start) return new Uint8Array(0)
    if (!this.whole && !(this.head && end <= this.head.length)) {
      const a = await this.ask({ headers: { Range: `bytes=${start}-${end - 1}` } })
      if (a.status === 206) {
        const m = /^bytes (\d+)-\d+\/(\d+|\*)$/.exec(a.headers.get('content-range') ?? ''), b = new Uint8Array(await a.arrayBuffer())
        this.fetched += b.length
        if (m && +m[1] !== start) throw new FishError('server', 'the server sent another part than asked for')
        if (m && m[2] !== '*') this.size = +m[2]
        if (b.length > end - start) throw new FishError('server', 'the server sent more than asked for')
        if (start === 0) { this.head = b; if (b.length < end) this.size ??= b.length }
        return b
      }
      await this.take(a)
    }
    return (this.whole ?? this.head).subarray(start, end)
  }

  async ask(more) {
    this.requests++
    let a
    try { a = await this.get(this.url, more) } catch (e) { throw new FishError('http', `${this.url} cannot be reached: ${e.message}`) }
    if (!a.ok) throw new FishError('http', `${this.url}: the server answers ${a.status}`)
    return a
  }

  async take(a) {
    const r = a.body.getReader(), parts = []
    let n = 0
    for (let c; !(c = await r.read()).done; parts.push(c.value)) if ((n += c.value.length) > MAX.file) { r.cancel().catch(() => {}); throw new FishError('limit', 'the file is larger than allowed') }
    this.whole = new Uint8Array(await new Blob(parts).arrayBuffer()); this.size = n; this.fetched += n
  }

  /** The size, if a server between origins hides it in the answers to ranges. */
  async measure() {
    if (this.size !== null) return
    const n = await this.ask({ method: 'HEAD' }).then((a) => +a.headers.get('content-length'), () => 0)
    if (n > 0 && n <= MAX.file) this.size = n
    else await this.all()
  }

  async all() { if (!this.whole) await this.take(await this.ask({})) }
}

/** An opened file. `data` is fish.json as it stands; `newer` says why the file needs a newer reader, or is null. */
export class Fish {
  #src; #base; #dir = null

  static async open(src) {
    const f = new Fish()
    f.#src = src
    let head = await src.read(0, FIRST), first
    try { first = localHeader(head) } catch {}
    if (first?.path !== 'mimetype' || first.method !== 0 || new TextDecoder().decode(head.subarray(first.at, first.at + first.packed)) !== MIMETYPE) throw new FishError('type', 'this is not a .fish file')
    const second = localHeader(head, first.at + first.packed)
    if (second.path !== 'fish.json' || second.flags & 8) throw new FishError('order', 'fish.json is not the second entry')
    if (second.packed > MAX.json) throw new FishError('limit', 'fish.json is larger than allowed')
    f.#base = second.at + second.packed
    if (f.#base > head.length) { const more = await src.read(head.length, f.#base), b = new Uint8Array(head.length + more.length); b.set(head); b.set(more, head.length); head = b }
    const json = await unpack(second, head.subarray(second.at, f.#base))
    let d
    try { d = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(json)) } catch (e) { throw new FishError('json', `fish.json cannot be read: ${e.message}`) }
    const m = /^(\d{1,6})\.(\d{1,6})$/.exec(own(d, 'format'))
    if (!m || typeof own(d, 'id') !== 'string' || !isObject(own(d, 'names')) || !isObject(own(d, 'scientific'))) throw new FishError('json', 'fish.json lacks format, id, scientific or names')
    f.data = d; f.version = [+m[1], +m[2]]
    const odd = Array.isArray(d.needs ?? []) ? (d.needs ?? []).filter((n) => !KNOWN_NEEDS.has(n)) : ['?']
    f.newer = f.version[0] !== VERSION[0] ? `format ${d.format}` : odd.length ? `needs ${odd.join(', ')}` : null
    if (!f.newer && !isObject(d.files)) throw new FishError('json', 'fish.json lacks files')
    return f
  }

  // which fish it is: works for every version
  get id() { return this.data.id }
  /** Requests and bytes fetched so far; for files opened from an address. */
  get traffic() { return { requests: this.#src.requests ?? 0, bytes: this.#src.fetched ?? 0 } }
  /** Common name in the best fitting language that has one; else the scientific name. */
  name(...wanted) {
    const have = Object.fromEntries(Object.entries(this.data.names).filter(([, v]) => v?.main).map(([k, v]) => [k, v.main])), k = best(have, ...wanted)
    return k === null ? this.data.scientific.name ?? '' : have[k]
  }
  /** Scientific name with author and year, as zoologists write it. */
  citation() {
    const s = this.data.scientific, who = [s.author, s.year].filter(Boolean).join(', ')
    return `${s.name ?? ''} ${s.brackets && who ? `(${who})` : who}`.trim()
  }

  // content
  #usable() { if (this.newer) throw new NewerVersion('newer', `${this.id} needs a newer reader: ${this.newer}`) }

  /** {lang, body} in the best fitting language, or null. */
  async text(...wanted) {
    this.#usable()
    const t = this.data.texts ?? {}, lang = best(t, ...wanted)
    return lang === null ? null : { lang, body: new TextDecoder().decode(await this.read(t[lang].path)) }
  }
  /** Record of `side`, `thumb`, `pixel`, `model` or `sounds`; that of the kind where the variant has none of its own. */
  asset(kind, variant = null) {
    this.#usable()
    const usable = (a) => (Array.isArray(a) ? a.filter(usable) : a && (a.needs ?? []).every((n) => KNOWN_NEEDS.has(n)) ? a : null), base = usable(own(this.data.assets, kind))
    if (variant === null) return base
    const v = (this.data.variants ?? []).find((v) => v.id === variant)
    if (!v) throw new RangeError(`no variant ${variant}`)
    const mine = usable(own(v.assets, kind))
    return mine?.material_variant && !mine.path ? { ...base, ...mine } : mine ?? base
  }
  /** Kilograms at this length, by the formula of the file; `length` is the measure (TL, FL, SL …). */
  weight(cm, length) {
    this.#usable()
    const f = this.data.length_weight, size = this.data.size?.length, ratio = { ...this.data.length_ratio, [size]: 1 }
    if (!f) return null
    length ??= size ?? f.length
    if (length !== f.length) { if (!ratio[length] || !ratio[f.length]) return null; cm = (cm / ratio[length]) * ratio[f.length] }
    return (f.a * cm ** f.b) / 1000
  }
  /** All entries from the central directory: Map of path to {path, bytes, packed, …}. Folders are left out. */
  async entries() { return (this.#dir ??= await this.#central()) }
  /** Entries this version does not define or that nothing in fish.json points to. */
  async unknown() {
    this.#usable()
    const used = new Set(['mimetype', 'fish.json']), walk = (x) => { if (typeof x?.path === 'string') used.add(x.path); if (x && typeof x === 'object') Object.values(x).forEach(walk) }
    walk([this.data.texts, this.data.assets, this.data.variants])
    return [...(await this.entries()).keys()].filter((p) => !used.has(p))
  }
  /** Content of an entry as Uint8Array, unpacked and checked. */
  async read(path) {
    this.#usable()
    const row = own(this.data.files, path) ?? {}
    let data = this.#src.remote && !this.#dir ? await this.#near(path, row) : null
    if (!data) {
      const e = (await this.entries()).get(path)
      if (!e) throw new FishError('missing', `${path} is not in the file`)
      const n = e.start + 30 + new TextEncoder().encode(path).length + e.packed
      let block = await this.#src.read(e.start, n), h = localHeader(block)
      if (h.at + e.packed > block.length) { block = await this.#src.read(e.start, e.start + h.at + e.packed); h = localHeader(block) }
      if (h.path !== path || h.method !== e.method || (!(h.flags & 8) && (h.packed !== e.packed || h.bytes !== e.bytes || h.crc !== e.crc))) throw new FishError('zip', `the two headers of ${path} differ`)
      data = await unpack(e, block.subarray(h.at, h.at + e.packed))
    }
    if (row.sha256 && globalThis.crypto?.subtle) {
      const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
      if (Array.from(h, (x) => x.toString(16).padStart(2, '0')).join('') !== row.sha256) throw new FishError('damaged', `${path} does not have the checksum given in fish.json`)
    }
    return data
  }
  /** The same as a Blob. Its type is set for pictures, sounds and models only, so that no entry can pass for a page. */
  async blob(path) {
    const type = own(this.data.files, path)?.type
    return new Blob([await this.read(path)], { type: SHOWN.test(type) ? type : 'application/octet-stream' })
  }

  /** Reads an entry by `at` and `packed` alone; null if they do not fit. */
  async #near(path, { at, packed, bytes }) {
    if (!Number.isInteger(at) || !Number.isInteger(packed) || at < 0 || packed < 0 || packed > MAX.entry) return null
    const start = this.#base + at, n = 30 + new TextEncoder().encode(path).length + packed
    let block, h
    try { block = await this.#src.read(start, start + n); h = localHeader(block) } catch (e) { if (e.code === 'http' && !/answers 416/.test(e.message)) throw e; return null }
    return h.path === path && h.packed === packed && h.bytes === bytes && !(h.flags & 8) && h.at + packed === block.length && block.length === n ? unpack(h, block.subarray(h.at)) : null
  }

  async #central() {
    const s = this.#src, bad = (m) => { throw new FishError('zip', m) }
    if (s.remote) await s.measure()
    let end = await s.read(Math.max(0, s.size - 22), s.size)
    const right = () => end.length === 22 && view(end).getUint32(0, true) === 0x06054b50
    if (!right() && s.remote && !s.whole) { await s.all(); end = await s.read(Math.max(0, s.size - 22), s.size) }
    if (!right()) bad('the end of the file is missing or damaged')
    const v = view(end), n = v.getUint16(8, true), length = v.getUint32(12, true), start = v.getUint32(16, true)
    if (v.getUint32(4, true) || v.getUint16(20, true) || n !== v.getUint16(10, true) || start + length !== s.size - 22) bad('the central directory does not fit the file')
    if (n > MAX.entries) throw new FishError('limit', 'more entries than allowed')
    const d = await s.read(start, start + length), w = view(d), out = new Map(), seen = new Set(), spans = []
    let p = 0, total = 0
    for (let i = 0; i < n; i++) {
      if (d.length < p + 46 || w.getUint32(p, true) !== 0x02014b50) bad('the central directory is damaged')
      const u2 = (o) => w.getUint16(p + o, true), u4 = (o) => w.getUint32(p + o, true), a = u2(28)
      const e = { path: entryName(d.subarray(p + 46, p + 46 + a), u2(8)), start: u4(42), packed: u4(20), bytes: u4(24), crc: u4(16), method: u2(10), flags: u2(8) }
      p += 46 + a + u2(30) + u2(32)
      if (seen.has(e.path.toLowerCase())) throw new FishError('twice', `${e.path} is there twice`)
      seen.add(e.path.toLowerCase()); spans.push([e.start, e.start + 30 + a + e.packed]); total += e.bytes
      if (e.bytes > MAX.entry || total > MAX.total) throw new FishError('limit', `${e.path}: unpacked size larger than allowed`)
      if (!e.path.endsWith('/')) out.set(e.path, e)
    }
    spans.sort((a, b) => a[0] - b[0]); spans.push([start, 0])
    if (p !== length || spans.some((x, i) => i && spans[i - 1][1] > x[0])) bad('entries overlap or the directory has a wrong length')
    return out
  }
}

/** Opens a .fish file: address (string or URL), File, Blob, ArrayBuffer or typed array. */
export async function openFish(source, { fetch: get = (...a) => fetch(...a) } = {}) {
  if (typeof source === 'string' || source instanceof URL) return Fish.open(new Http(String(source), get))
  return Fish.open(new Local(source instanceof Blob ? source : new Blob([source])))
}
