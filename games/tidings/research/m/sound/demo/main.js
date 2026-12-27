import { render, loud, DECK } from './thump.js'
import { steps as WALK, picks as TAKEN, landing } from './data.js'
import { idle } from './idle.js'

const $ = (s) => document.getElementById(s), zh = document.documentElement.lang.startsWith('zh'), still = matchMedia('(prefers-reduced-motion:reduce)').matches
const T = zh ? {
  tabs: ['画面卡住', '沙上的脚步', '鱼落板上'], on: '开声音', off: '关声音', where: '声音在哪里算', worklet: '声音线程', page: '页面里', stall: '卡住画面', len: '卡多久', ms: ' 毫秒', longest: '最长一帧 ', holes: '声音坏了 ', none: '0 毫秒', rep: '橙色：旧声重放', sil: '橙色：无声',
  pic: '画面：一格一帧', snd: '声音：每一小段 128 个样本', rec: '录下的一次，本页在 RTX PRO 6000 上跑', live: '此刻，在这台设备上', hint: '按“卡住画面”，画面停住，听海还在不在。再换到“页面里”，按一次。',
  game: '游戏的取法', dice: '掷骰子', walk: '走', stop: '停', lvl: '脚步轻重', adds: '脚步比海 ', again: '接连重复 ', near: '同一声最近隔 ', apart: ' 步', cnt: '已走 ', cnt2: ' 步', times2: ' 次', next: '下一步从这几声里取', all: '下一步从十声里随便取', tail: '用过的排到最后', hist: '取过的，最新的在右', sea: '海', going: '走', trace: '实测：A 计权响度，分贝', recp: '录下的一次，苹果笔记本，26 步',
  deck: { pvc: '充气板', first: '充气板，第一版', tin: '铁皮', steel: '钢板', wood: '木板', plank: '船甲板', crate: '冷藏箱盖', ice: '冰' }, kg: '鱼', v: '落下', kgu: ' 公斤', vu: ' 米/秒', drop: '落下', hush: '先静一静', top: '最响 ', lev: '响度，分贝', recl: '虚线：游戏里录下的一次', spec: '频谱与振型', real: '真鱼落钢板 243 赫兹', hz: ' 赫兹', press: '点一下，让鱼落下', calc: '算一声用了 ', sec: ' 秒',
} : {
  tabs: ['Stall', 'Steps', 'Thump'], on: 'Sound on', off: 'Sound off', where: 'Sound is made in the', worklet: 'sound thread', page: 'page itself', stall: 'Stall the picture', len: 'Stall', ms: ' ms', longest: 'longest frame ', holes: 'broken sound ', none: '0 ms', rep: 'orange: old sound again', sil: 'orange: silence', 
  pic: 'picture: one cell, one frame', snd: 'sound: 128 samples a block', rec: 'recorded run of this page, RTX PRO 6000', live: 'live, on this device', hint: 'Stall the picture and listen for the sea. Then make the sound in the page itself and do it again.',
  game: 'rule of the game', dice: 'dice', walk: 'Walk', stop: 'Stop', lvl: 'Steps', adds: 'steps against sea ', again: 'twice in a row ', near: 'nearest return ', apart: ' steps', cnt: 'step ', cnt2: '', times2: '', next: 'the next step is one of these', all: 'the next step is any of the ten', tail: 'a used one goes to the end', hist: 'taken so far, newest at the right', sea: 'sea', going: 'walking', trace: 'measured: level, dB(A)', recp: 'recorded run, Apple laptop, 26 steps',
  deck: { pvc: 'inflated board', first: 'board, first version', tin: 'tin', steel: 'steel', wood: 'wood', plank: 'boat deck', crate: 'crate lid', ice: 'ice' }, kg: 'Fish', v: 'Speed', kgu: ' kg', vu: ' m/s', drop: 'Drop it', hush: 'hush before', top: 'strongest ', lev: 'level, dB', recl: 'dashed: recorded in the game', spec: 'spectrum and modes', real: 'real fish on steel, 243 Hz', hz: ' Hz', press: 'press here to drop it', calc: 'computed in ', sec: ' s',
}
document.title = zh ? '不断的声音' : 'Sound that never stops'
const el = (t, p = {}, ...k) => { const e = document.createElement(t), { at, ...o } = p; Object.assign(e, o); for (const a in at ?? {}) e.setAttribute(a, at[a]); e.append(...k); return e }
const C = $('c'), g = C.getContext('2d'); let W = 0, H = 0, css = {}
const look = () => { const s = getComputedStyle(document.documentElement); for (const k of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong']) css[k.replace('-', '')] = s.getPropertyValue('--' + k).trim() }
look(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', look)
new ResizeObserver(() => { const r = C.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; C.width = Math.round(W * d); C.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0) }).observe(C)
const line = (pts, col, w = 1, dash = []) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = css[col]; g.lineWidth = w; g.setLineDash(dash); g.stroke(); g.setLineDash([]) }
const bare = new URLSearchParams(location.search).has('bare') // for the cover picture: no words
const text = (s, x, y, col = 'ink2', al = 'left') => { if (bare) return; g.fillStyle = css[col]; g.textAlign = al; g.fillText(s, x, y) }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k

// ---- sound ----
const S = { ac: null, on: false, mode: 'worklet', frames: [], blocks: [], off: Infinity, sand: null, kept: new Map() }
async function start() {
  if (S.ac) { await S.ac.resume(); S.on = true; ui(); return }
  const ac = (S.ac = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 })); ac.resume(); S.on = true; ui()
  S.master = ac.createGain(); S.master.connect(ac.destination); S.an = ac.createAnalyser(); S.an.fftSize = 1024; S.master.connect(S.an); S.hush = ac.createGain(); S.hush.connect(S.master)
  await ac.audioWorklet.addModule('sea.js'); await import('./sea.js')
  S.probe = new AudioWorkletNode(ac, 'probe'); S.probe.connect(S.hush)
  S.probe.port.onmessage = ({ data: [t, q] }) => { S.off = Math.min(S.off, performance.now() / 1000 - t); q.forEach(([p, bad], i) => S.blocks.push([t - (q.length - 1 - i) * 128 / 48000, p, bad])); if (S.blocks.length > 6000) S.blocks.splice(0, 2000) }
  source()
  const raw = await (await fetch('sand.mp3')).arrayBuffer(); S.sand = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(raw)
}
/** The sea in the sound thread, or, as the fallback of the game does it, in the page with a buffer of 2048 samples. */
function source() {
  const { ac } = S; if (!ac || !S.probe) return
  S.src?.disconnect(); if (S.src?.onaudioprocess) S.src.onaudioprocess = null
  if (S.mode === 'worklet') S.src = new AudioWorkletNode(ac, 'sea', { numberOfInputs: 0, outputChannelCount: [1] })
  else { const k = new globalThis.Sea(ac.sampleRate), n = ac.createScriptProcessor(2048, 0, 1); n.onaudioprocess = (e) => k.process(e.outputBuffer.getChannelData(0)); S.src = n }
  S.src.connect(S.probe); S.probe.port.postMessage(0)
}
const stop = () => { S.on = false; S.ac?.suspend(); ui() }
const A = () => S.ac?.currentTime ?? 0

// ---- 1 stall ----
const P1 = { ms: 134, hold: 0, since: 0, at: null }
/** Breaks since a moment: runs of blocks that are silent or repeated, [from, to, kind]. */
function holes(blocks, from) { const o = []; let a = null; for (const [t, , bad] of blocks) { if (t < from) continue; if (bad && a?.[2] === bad) a[1] = t; else { if (a) o.push(a); a = bad ? [t - 128 / 48000, t, bad] : null } } if (a) o.push(a); return o.filter(([x, y]) => y - x > 0.008) }
function stallScene(now, y0, y1) {
  const n = 7, t = still ? 0 : now, hor = y0 + (y1 - y0) * 0.36, wave = (x, k) => Math.sin(x * (0.021 - k * 0.0016) + t * (1.7 - k * 0.05) + k * 1.9) * 0.6 + Math.sin(x * 0.0083 + t * 0.9 + k) * 0.8
  for (let k = 0; k < n; k++) { const u = k / (n - 1), y = hor + (y1 - hor - 8) * u ** 1.5, a = 1 + u * 5, p = []; for (let x = 0; x <= W; x += 6) p.push([x, y + wave(x, k) * a]); line(p, k === 3 ? 'ink' : 'rulestrong', 1) }
  const bx = W * 0.5, k = 3, u = k / (n - 1), y = hor + (y1 - hor - 8) * u ** 1.5, h = wave(bx, k) * (1 + u * 5), r = (wave(bx + 50, k) - wave(bx - 50, k)) * (1 + u * 5) / 100
  g.save(); g.translate(bx, y + h - 2); g.rotate(r * 0.8); g.fillStyle = css.paper2; g.strokeStyle = css.ink; g.lineWidth = 1.3
  g.beginPath(); g.moveTo(-88, -4); g.quadraticCurveTo(-88, 2, -76, 2); g.lineTo(60, 2); g.quadraticCurveTo(88, 1, 104, -10); g.quadraticCurveTo(84, -4, 56, -4); g.lineTo(-88, -4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-64, 2); g.lineTo(-70, 12); g.lineTo(-76, 12); g.lineTo(-74, 2); g.stroke()
  g.strokeRect(-46, -17, 24, 13); g.beginPath(); g.moveTo(-46, -13); g.lineTo(-22, -13); g.moveTo(4, -4); g.lineTo(1, -20); g.lineTo(8, -34); g.moveTo(1, -20); g.lineTo(14, -14); g.lineTo(18, -4); g.moveTo(6, -30); g.lineTo(20, -25); g.stroke(); g.beginPath(); g.arc(9, -39, 4.5, 0, 7); g.fill(); g.stroke()
  g.beginPath(); g.moveTo(16, -24); g.quadraticCurveTo(58, -58, 92, -52); g.strokeStyle = css.ink; g.stroke(); g.beginPath(); g.moveTo(92, -52); g.lineTo(112, 8); g.strokeStyle = css.ink2; g.lineWidth = 0.7; g.stroke(); g.restore()
}
function stall(now) {
  const live = S.ac && S.blocks.length > 100, m = 12, span = W < 560 ? 3 : 6, fr = live ? S.frames : idle[S.mode].f, bl = live ? S.blocks.map(([t, p, q]) => [t + S.off, p, q]) : idle[S.mode].b.map((p, i) => [(i + 1) * idle.step, Math.abs(p) / 1000, p < 0 ? 2 : p ? 0 : 1]), end = live ? now : idle.end, X = (t) => W - m - (end - t) * (W - 2 * m) / span
  const y0 = H * 0.44, y1 = H * 0.62, y2 = Math.max(H * 0.72, y1 + 36), y3 = H * 0.92; stallScene(now, 30, Math.min(H * 0.4, y0 - 26))
  text(T.pic, m, y0 - 7); text(T.snd, m, y2 - 7); if (P1.kind) text(P1.kind, W - m, y2 - 7, 'markink', 'right'); g.strokeStyle = css.rulestrong; g.lineWidth = 1; g.strokeRect(m, y0, W - 2 * m, y1 - y0)
  g.save(); g.beginPath(); g.rect(m, 0, W - 2 * m, H); g.clip()
  let top = 0, tag = -99; g.beginPath(); for (const [t, d] of fr) { const x = X(t); if (x < m) continue; if (end - t < span) top = Math.max(top, d); g.moveTo(x, y0); g.lineTo(x, y1) } g.strokeStyle = css.ink2; g.globalAlpha = 0.75; g.lineWidth = 0.7; g.stroke(); g.globalAlpha = 1
  const ds = fr.map((f) => f[1]).sort((a, b) => a - b), slow = Math.max(26, 1.7 * (ds[ds.length >> 1] ?? 16.7)); for (const [t, d] of fr) if (d > slow && X(t) > m) { const x = X(t - d / 1000), w = X(t) - x; g.fillStyle = css.paper; g.fillRect(x, y0, w, y1 - y0); g.strokeStyle = css.mark; g.lineWidth = 1.5; g.strokeRect(x, y0, w, y1 - y0); if (d > Math.max(45, slow)) { const s = Math.round(d) + T.ms, tw = g.measureText(s).width; if (tw + 8 < w) text(s, x + w / 2, (y0 + y1) / 2 + 4, 'markink', 'center'); else if (x - tag > tw + 8) { text(s, x + w / 2, y1 + 14, 'markink', 'center'); tag = x } } }
  const mid = (y2 + y3) / 2, amp = (y3 - y2) / 2 / 0.16; g.beginPath(); let last = -9, hi = 0; for (const [t, p] of bl) { const x = X(t); if (x < m) continue; hi = Math.max(hi, p); if (x - last >= 1.4) { const h = Math.max(0.4, Math.min(hi * amp, (y3 - y2) / 2)); if (hi > 0) { g.moveTo(x, mid - h); g.lineTo(x, mid + h) } last = x; hi = 0 } } g.strokeStyle = css.ink; g.lineWidth = 1; g.stroke()
  const hs = holes(bl, end - span); let sum = 0, rep = 0; for (const [a, b, kind] of hs) { rep += kind === 2; if (kind === 2) { g.save(); g.beginPath(); g.rect(X(a), y2, X(b) - X(a), y3 - y2); g.clip(); g.fillStyle = css.paper; g.fillRect(X(a), y2, X(b) - X(a), y3 - y2); g.beginPath(); for (const [t, p] of bl) if (t > a - 0.02 && t < b + 0.02) { const x = X(t), h = Math.min(p * amp, (y3 - y2) / 2); g.moveTo(x, mid - h); g.lineTo(x, mid + h) } g.strokeStyle = css.mark; g.lineWidth = 1; g.stroke(); g.restore() } else { g.fillStyle = css.paper; g.fillRect(X(a), y2, X(b) - X(a), y3 - y2) } sum += b - a; const x = X(a), w = X(b) - x; g.strokeStyle = css.mark; g.lineWidth = 1.5; g.strokeRect(x, y2, w, y3 - y2) }
  let lab = -99; for (const [a, b] of hs) if (b - a > 0.02) { const s = Math.round((b - a) * 1000) + T.ms, x = clamp((X(a) + X(b)) / 2, m + 24, W - m - 24); if (x - lab > g.measureText(s).width + 8) { text(s, x, y3 + 14, 'markink', 'center'); lab = x } }
  P1.kind = hs.length ? (rep ? T.rep : T.sil) : ''; g.restore(); $('a').innerHTML = `${T.longest}<b>${Math.round(top)}${T.ms}</b>`; $('b').innerHTML = `${T.holes}<b>${hs.length ? Math.round(sum * 1000) + T.ms : T.none}</b>`
  text(live ? T.live : T.rec, W - m, H < 310 && W > 560 ? y0 - 7 : H - 8 + (H < 300 ? 3 : 0), 'ink2', 'right')
}

// ---- 2 steps ----
const P2 = { rule: 'game', order: [...Array(10).keys()], pos: [...Array(10).keys()], hist: [], own: false, db: 0, walk: false, next: 0, lit: -1, lt: 0, wave: null, n: 0 }
const GAIN = 0.2168 // brings 2.4 steps a second to +0.5 dB(A) against a sea of -35.1 dB(A), as measured
/** Rule of the game: take one of the first third of the list, move it to the end. */
function pick() {
  const n = 10; if (P2.rule === 'dice') return Math.floor(Math.random() * n)
  const o = Math.floor(Math.random() * Math.max(Math.min(2, n - 1), Math.ceil(n / 3))), s = P2.order[o]; P2.order.splice(o, 1); P2.order.push(s); return s
}
function step(now) {
  if (!P2.own) { P2.own = true; P2.hist = [] }
  const s = pick(); P2.hist.push(s); P2.n++; if (P2.hist.length > 400) P2.hist.shift(); P2.lit = s; P2.lt = now
  if (S.sand && S.on) { const n = S.ac.createBufferSource(), v = S.ac.createGain(); n.buffer = S.sand; n.playbackRate.value = 0.96 + 0.08 * Math.random(); v.gain.value = GAIN * 10 ** (P2.db / 20) * (P2.n % 2 ? 1 : 0.92); n.connect(v).connect(S.master); n.start(S.ac.currentTime + 0.01, 0.4 + 0.58 * s, 0.52) }
}
const shape = () => { if (P2.wave || !S.sand) return; const d = S.sand.getChannelData(0); P2.wave = Array.from({ length: 10 }, (_, k) => Array.from({ length: 40 }, (_, i) => { let m = 0; const a = Math.round((0.4 + 0.58 * k + (0.5 * i) / 40) * 48000); for (let j = 0; j < 600; j += 3) m = Math.max(m, Math.abs(d[a + j] ?? 0)); return m })) }
const repeats = (h) => h.reduce((n, s, i) => n + (i && s === h[i - 1]), 0)
const nearest = (h) => { let b = Infinity; h.forEach((s, i) => { for (let j = i - 1; j >= 0 && i - j < b; j--) if (h[j] === s) { b = i - j; break } }); return b }
function stepsView(now) {
  if (P2.walk && now >= P2.next) { step(now); P2.next = now + 0.42 + 0.02 * Math.random() }
  const m = 12, small = W < 560, h = P2.own ? P2.hist : TAKEN, ya = 66, yb = H * 0.36; shape()
  // measured trace
  const tx = (t) => m + 34 + (t - 1) * (W - 2 * m - 34) / 22.5, ty = (d) => yb - (d + 45) * (yb - ya) / 21; text(T.trace, m, ya - 12)
  for (const d of [-40, -30]) { line([[m + 34, ty(d)], [W - m, ty(d)]], 'rulestrong', 0.7, [2, 4]); text(String(d).replace('-', '−'), m + 28, ty(d) + 4, 'ink2', 'right') }
  const seg = (a, b) => WALK.slice(a * 20, b * 20).map((d, i) => [tx(a + i / 20), ty(clamp(d, -45, -24))]); line(seg(1, 11.7), 'ink', 1); line(seg(11.7, 23.4), 'mark', 1); const mean = (a, b, d, s, col) => { line([[tx(a), ty(d)], [tx(b), ty(d)]], col, 1.8); const w = g.measureText(s).width; g.fillStyle = css.paper2; g.fillRect(tx(b) - w - 6, yb - 6, w + 8, 16); text(s, tx(b) - 2, yb + 6, col === 'mark' ? 'markink' : 'ink', 'right') }
  mean(1, 11, -35.1, T.sea + ' −35.1', 'ink'); { const l = 10 * Math.log10(10 ** -3.506 + 10 ** ((-34.55 + P2.db) / 10)); mean(12.7, 22.7, clamp(l, -45, -24), T.going + ' ' + l.toFixed(1).replace('-', '−'), 'mark') }
  // the ten sounds in their order
  const n = 10, bw = (W - 2 * m) / n, y1 = H * 0.485, y2 = H * 0.68, game = P2.rule === 'game'; P2.order.forEach((s, i) => { P2.pos[s] = still ? i : mix(P2.pos[s], i, 0.16) })
  text(game ? T.next : T.all, m, y1 - 18, 'markink'); if (game && !small) text(T.tail, W - m, y1 - 18, 'ink2', 'right'); { const e = m + bw * (game ? 4 : 10) - 4; line([[m, y1 - 6], [m, y1 - 11], [e, y1 - 11], [e, y1 - 6]], 'mark', 1.2) }
  for (let s = 0; s < n; s++) { const x = m + P2.pos[s] * bw, on = s === P2.lit && now - P2.lt < 0.4, w = bw - 5; g.fillStyle = css.paper; g.fillRect(x, y1, w, y2 - y1); g.strokeStyle = css[on ? 'mark' : 'rulestrong']; g.lineWidth = on ? 2 : 1; g.strokeRect(x, y1, w, y2 - y1); const mid = (y1 + y2) / 2 + 5, v = P2.wave?.[s] ?? BAKED[s]; g.beginPath(); v.forEach((a, i) => { const px = x + 4 + (i * (w - 8)) / 40, q = Math.max(0.5, a * (y2 - y1) * 0.5); g.moveTo(px, mid - q); g.lineTo(px, mid + q) }); g.strokeStyle = css[on ? 'mark' : 'ink']; g.lineWidth = 1; g.stroke(); text(s + 1, x + 5, y1 + 13, on ? 'markink' : 'ink2') }
  // history
  const cols = small ? 26 : 52, hx = (i) => W - m - 6 - (h.length - 1 - i) * ((W - 2 * m - 40) / (cols - 1)), y3 = H * 0.77, y4 = H - 24, hy = (s) => y3 + ((9 - s) * (y4 - y3)) / 9; text(T.hist, m, y3 - 10); for (let s = 0; s < 10; s += 3) { line([[m + 22, hy(s)], [W - m, hy(s)]], 'rulestrong', 0.6, [1, 5]); text(s + 1, m + 14, hy(s) + 4, 'ink2', 'right') }
  const vis = h.map((s, i) => [hx(i), hy(s), i]).filter((p) => p[0] > m + 24); line(vis, 'ink2', 0.7); for (const [x, y, i] of vis) { const same = i && h[i] === h[i - 1], big = same ? 4.5 : 2.6; g.beginPath(); g.arc(x, y, big, 0, 7); g.fillStyle = css[same ? 'mark' : 'ink']; g.fill(); if (same) { g.beginPath(); g.arc(hx(i - 1), y, big, 0, 7); g.fill(); line([[hx(i - 1), y], [x, y]], 'mark', 2) } }
  if (!P2.own) text(T.recp, W - m, H - 7, 'ink2', 'right')
  const d = nearest(h); $('a').innerHTML = small ? `${T.again}<b>${repeats(h)}${T.times2}</b>` : `${T.cnt}<b>${h.length}${T.cnt2}</b> · ${T.again}<b>${repeats(h)}${T.times2}</b>`; $('b').innerHTML = d < 99 ? `${T.near}<b>${d}${d === 1 ? T.apart.replace('steps', 'step') : T.apart}</b>` : ''
}

// ---- 3 thump ----
const P3 = { deck: 'pvc', kg: 2.4, v: 4.2, hush: true, t0: -9, tr: [], s: null, seed: 1, calc: 0 }
const fft = (re) => { const n = re.length, im = new Float32Array(n); for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t } } for (let l = 2; l <= n; l <<= 1) { const a = (-2 * Math.PI) / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += l) { let r = 1, q = 0; for (let k = 0; k < l / 2; k++) { const p = i + k, o = p + l / 2, x = re[o] * r - im[o] * q, y = re[o] * q + im[o] * r; re[o] = re[p] - x; im[o] = im[p] - y; re[p] += x; im[p] += y; const t = r * wr - q * wi; q = r * wi + q * wr; r = t } } } return im }
function make(seed) {
  const a = performance.now(), s = render(P3.deck, P3.kg, P3.v, 48000, seed); P3.calc = performance.now() - a; const k = loud(P3.kg, P3.v) * (DECK[P3.deck].gain ?? 1), n = 32768, re = new Float32Array(n), m = Math.min(s.length, 16800); for (let i = 0; i < m; i++) re[i] = s[i] * k * (0.5 + 0.5 * Math.cos((Math.PI * i) / m)); const im = fft(re), f = []; let best = [0, -1]
  for (let i = 0; i < 160; i++) { const lo = 40 * 150 ** (i / 160), hi = 40 * 150 ** ((i + 1) / 160); let e = 0; const a0 = Math.max(1, Math.round((lo * n) / 48000)), b0 = Math.max(a0 + 1, Math.round((hi * n) / 48000)); for (let j = a0; j < b0; j++) { const p = re[j] ** 2 + im[j] ** 2; e = Math.max(e, p); if (p > best[1]) best = [(j * 48000) / n, p] } f.push([Math.sqrt(lo * hi), e]) }
  P3.s = { s, k, f: f.map(([h, e]) => [h, 10 * Math.log10(e / best[1] + 1e-9)]), top: best[0] }
}
function hit(s, k, at, rate = 1) { const b = S.ac.createBuffer(1, s.length, 48000), n = S.ac.createBufferSource(), v = S.ac.createGain(); b.copyToChannel(s, 0); n.buffer = b; n.playbackRate.value = rate * (0.97 + 0.06 * Math.random()); v.gain.value = k; n.connect(v).connect(S.master); n.start(at) }
async function drop() {
  if (!S.on || !S.ac) await start()
  make(++P3.seed); const fall = P3.v / 9.81, b = render(P3.deck, P3.kg, 1.22, 48000, P3.seed + 7), now = A(), k2 = loud(P3.kg, 1.22) * 0.72 * (DECK[P3.deck].gain ?? 1)
  P3.t0 = performance.now() / 1000; P3.fall = fall; P3.tr = []; P3.run = true
  if (P3.hush && S.hush) { const q = S.hush.gain; q.cancelScheduledValues(now); q.setTargetAtTime(10 ** (-14 / 20), now, 0.1 / 3); q.setTargetAtTime(1, now + 0.1 + fall + 0.02, 1.1 / 3) }
  hit(P3.s.s, P3.s.k, now + fall); hit(b, k2, now + fall + 0.25, 1.12)
}
const buf = new Float32Array(1024)
function fish(x, y, L, bend, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); const c = (u) => bend * L * (u * u - 0.25) * 1.2, top = [], bot = [], hgt = (u) => { const a = u + 0.5; return L * 0.118 * Math.pow(Math.sin(Math.PI * Math.min(1, (a / 0.93) ** 0.74)), 0.85) + L * 0.02 * Math.min(1, a * 9) }
  for (let i = 0; i <= 30; i++) { const u = -0.5 + (i / 30) * 0.84; top.push([u * L, c(u) - hgt(u)]); bot.push([u * L, c(u) + hgt(u) * 0.92]) }
  const tail = [[0.37 * L, c(0.37) - L * 0.028], [0.44 * L, c(0.44) - L * 0.085], [0.51 * L, c(0.5) - L * 0.115], [0.47 * L, c(0.47)], [0.51 * L, c(0.5) + L * 0.105], [0.44 * L, c(0.44) + L * 0.075], [0.37 * L, c(0.37) + L * 0.026]]
  g.beginPath(); [...top, ...tail, ...bot.reverse()].forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = css.paper; g.fill(); g.strokeStyle = css.ink; g.lineWidth = 1.4; g.stroke()
  g.beginPath(); for (let i = 5; i <= 27; i++) { const u = -0.5 + (i / 30) * 0.86; i === 5 ? g.moveTo(u * L, c(u) - hgt(u) * 0.25) : g.lineTo(u * L, c(u) - hgt(u) * 0.25) } g.strokeStyle = css.ink2; g.lineWidth = 0.8; g.stroke(); g.beginPath(); g.arc(-0.43 * L, c(-0.43) - L * 0.022, L * 0.012 + 1, 0, 7); g.fillStyle = css.ink; g.fill()
  g.beginPath(); for (let i = 0; i <= 8; i++) { const u = -0.2 + i * 0.028, h = c(u) - hgt(u); g.moveTo(u * L, h); g.lineTo(u * L + L * 0.02, h - L * 0.055 * Math.sin((Math.PI * (i + 1.5)) / 10)) } g.moveTo(-0.3 * L, c(-0.3) - hgt(-0.3)); g.quadraticCurveTo(-0.25 * L, c(-0.27), -0.31 * L, c(-0.3) + hgt(-0.3) * 0.8); for (const [u, w, e] of [[0.1, 0.17, -1], [0.12, 0.13, 1], [-0.16, 0.07, 1]]) { const y = (v) => c(v) + e * hgt(v) * (e > 0 ? 0.92 : 1); g.moveTo(u * L, y(u)); g.quadraticCurveTo((u + w * 0.35) * L, y(u) + e * L * 0.07, (u + w) * L, y(u + w) + e * L * 0.012) } g.strokeStyle = css.ink; g.lineWidth = 0.9; g.stroke(); g.restore()
}
function thumpView(now) {
  if (!P3.s) make(1); const m = 12, small = W < 640, d = DECK[P3.deck], t = now - P3.t0, fall = P3.fall ?? P3.v / 9.81, hitT = t - fall
  const x0 = m, x1 = small ? W - m : W * 0.4, yT = 44, yB = small ? H * 0.42 : H - 26, deckY = yB - (small ? 22 : 40), L = clamp((small ? 78 : 128) * P3.kg ** 0.34, 34, (x1 - x0) * 0.8), high = Math.max(16, (deckY - yT - L * 0.27) * clamp((P3.v / 4.6) ** 2, 0.12, 1))
  // deck and fish
  const cx = (x0 + x1) / 2, amp = hitT > 0 ? Math.exp(-hitT / 0.32) * 9 : 0, sag = (x) => { const u = (x - x0) / (x1 - x0); let y = 0; for (let k = 0; k < 3; k++) y += Math.sin(Math.PI * (2 * k + 1) * u) * Math.cos(hitT * (15 + 17 * k) + 0.2) * (k % 2 ? -1 : 1) / (k + 1); return y * amp }
  const thick = { pvc: 24, first: 24, tin: 5, steel: 7, wood: 14, plank: 20, crate: 9, ice: 18 }[P3.deck] * (small ? 0.75 : 1), up = [], lo = []; for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 40) { up.push([x, deckY + sag(x)]); lo.push([x, deckY + thick + sag(x) * (thick > 20 ? 0.35 : 1)]) }
  line(up, amp > 0.4 ? 'mark' : 'ink', 1.8); line(lo, 'ink', 1.2); g.beginPath(); const put = (i, sl = 0) => { const a = up[i], b = lo[Math.min(40, i + sl)]; if (a && b) { g.moveTo(...a); g.lineTo(...b) } }
  if (/pvc|first/.test(P3.deck)) for (let i = 0; i <= 40; i++) put(i); else if (/wood|plank/.test(P3.deck)) for (let i = 0; i <= 40; i += 8) put(i); else if (P3.deck === 'ice') for (let i = 0; i <= 38; i += 2) put(i, 2); else for (let i = 0; i <= 40; i += 20) put(i); g.strokeStyle = css.ink2; g.lineWidth = 0.7; g.stroke()
  const rest = deckY - L * 0.115, f1 = rest - high, y = t < 0 || t > 9 ? f1 : t < fall ? f1 + high * (t / fall) ** 2 : rest - (hitT < 0.25 ? Math.sin((Math.PI * hitT) / 0.25) * 11 : 0) + sag(cx) * 0.6, bend = t < 9 && hitT > 0 ? 0.9 * Math.exp(-hitT * 3.4) * Math.cos(hitT * 21) : 0.12
  if (t > 4.2) P3.t0 = -99; fish(cx, y, L, bend, t < fall && t > 0 ? -0.12 * (1 - t / fall) : t > 9 ? -0.12 : 0)
  if (t > 9) { const ax = cx + L * 0.5 + 16; line([[ax, f1], [ax, rest + 6]], 'mark', 1); line([[ax - 3, rest], [ax, rest + 6], [ax + 3, rest]], 'mark', 1); text(P3.v.toFixed(1) + T.vu, ax + 7, (f1 + rest) / 2 + 4, 'markink') }
  if (!P3.run && !small) text(T.press, x0, yB + 12, 'ink2')
  // level
  const lx = small ? m + 26 : W * 0.4 + 56, rx = W - m, ly = small ? H * 0.515 : 66, lb = small ? H * 0.68 : H * 0.47, LX = (s) => lx + (s + 1.2) * (rx - lx) / 3.1, LY = (v) => lb - clamp((v + 60) / 60, 0, 1) * (lb - ly); text(T.lev, lx, ly - 9); text(T.recl, rx, ly - 9, 'ink2', 'right')
  for (const v of [-60, -30, 0]) { line([[lx, LY(v)], [rx, LY(v)]], 'rulestrong', 0.7, v === -60 ? [] : [2, 4]); text(String(v).replace('-', '−'), lx - 5, LY(v) + 4, 'ink2', 'right') } line(landing.map((v, i) => [LX(i * 0.02 - 2.03), LY(v)]).filter((p) => p[0] >= lx && p[0] <= rx), 'ink2', 1, [3, 3])
  if (P3.run && S.an && t < fall + 2) { S.an.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; P3.tr.push([hitT, 10 * Math.log10(e / 1024 + 1e-9)]) } line(P3.tr.map(([s, v]) => [LX(s), LY(v)]).filter((p) => p[0] >= lx && p[0] <= rx), 'mark', 1.8)
  // spectrum
  const sy = small ? H * 0.78 : H * 0.6, sb = H - 24, SX = (f) => lx + (Math.log(f / 40) / Math.log(150)) * (rx - lx), SY = (v) => sb - clamp((v + 48) / 48, 0, 1) * (sb - sy); text(T.spec, lx, sy - 9); line([[lx, sb], [rx, sb]], 'rulestrong', 1); for (const f of small ? [100, 1000] : [50, 100, 500, 1000, 5000]) { line([[SX(f), sb], [SX(f), sb + 4]], 'ink2', 1); text(f + (f === 1000 ? T.hz : ''), SX(f), sb + 16, 'ink2', 'center') }
  const w = clamp(P3.kg / 2.4, 0.08, 12), low = w ** -0.09, mx = Math.max(...d.m.map((q) => q[2])); for (const [f, , a] of d.m) { const x = SX(f * low); line([[x, sb], [x, sb - (sb - sy) * 0.8 * (a / mx)]], 'ink2', 1); g.beginPath(); g.arc(x, sb - (sb - sy) * 0.8 * (a / mx), 2, 0, 7); g.fillStyle = css.ink2; g.fill() }
  line([[SX(243), sy - 2], [SX(243), sb]], 'ink', 1, [4, 4]); if (!small) text(T.real, SX(243) + 6, sy + 4, 'ink'); line(P3.s.f.map(([f, v]) => [SX(f), SY(v)]), 'mark', 1.6)
  $('a').innerHTML = `${T.top}<b>${Math.round(P3.s.top)}${T.hz}</b>`; $('b').innerHTML = small ? (P3.run ? '' : T.press) : `${T.calc}<b>${P3.calc.toFixed(1)}${T.ms}</b>`
}

// ---- page ----
const BAKED = idle.wave; let tab = +(new URLSearchParams(location.search).get('tab') ?? 0)
const slider = (name, v, a, b, st, say, set) => { const o = el('output', { textContent: say(v) }), i = el('input', { type: 'range', min: a, max: b, step: st, value: v, at: { 'aria-label': name }, oninput: () => { set(+i.value); o.textContent = say(+i.value) } }); return el('label', { className: 'sl' }, el('span', { textContent: name }), o, i) }
const set = (items, cur, on, cl = 'set') => el('div', { className: cl }, ...items.map(([k, n]) => el('button', { type: 'button', textContent: n, at: { 'aria-pressed': cur === k }, onclick: () => on(k) })))
function ui() {
  document.body.className = 't' + (tab + 1); $('tabs').replaceChildren(...T.tabs.map((n, i) => { const b = el('button', { type: 'button', at: { role: 'tab', 'aria-selected': i === tab }, onclick: () => { tab = i; P2.walk = false; ui() } }); b.innerHTML = `<i>0${i + 1}</i>${n}`; return b }))
  $('set').replaceChildren(el('button', { type: 'button', textContent: S.on ? T.off : T.on, at: { 'aria-pressed': S.on }, onclick: () => (S.on ? stop() : start()) }))
  C.setAttribute('aria-label', T.tabs[tab]); $('ctl').replaceChildren(...[
    () => [el('button', { type: 'button', className: 'box', textContent: T.stall, onclick: doStall }), slider(T.len, P1.ms, 20, 800, 1, (v) => v + T.ms, (v) => (P1.ms = v)), el('div', {}, el('span', { textContent: T.where, style: 'color:var(--ink-2)' }), set([['worklet', T.worklet], ['page', T.page]], S.mode, (k) => { S.mode = k; source(); ui() })), el('p', { className: 'note wide', textContent: T.hint, style: 'margin:0' })],
    () => [el('button', { type: 'button', className: 'box', textContent: P2.walk ? T.stop : T.walk, at: { 'aria-pressed': P2.walk }, onclick: async () => { P2.walk = !P2.walk; ui(); if (P2.walk && !S.on) await start() } }), set([['game', T.game], ['dice', T.dice]], P2.rule, (k) => { P2.rule = k; P2.own = true; P2.hist = []; ui() }), slider(T.lvl, P2.db, -12, 12, 0.5, (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' dB', (v) => { P2.db = v; $('n').innerHTML = said() }), (() => { const p = el('p', { className: 'note', id: 'n', style: 'margin:0' }); p.innerHTML = said(); return p })()],
    () => [el('button', { type: 'button', className: 'box', textContent: T.drop, onclick: drop }), slider(T.kg, Math.log10(P3.kg), -0.7, 1.4, 0.01, () => P3.kg.toFixed(P3.kg < 10 ? 1 : 0) + T.kgu, (v) => { P3.kg = 10 ** v; make(P3.seed) }), slider(T.v, P3.v, 1, 5, 0.1, (v) => v.toFixed(1) + T.vu, (v) => { P3.v = v; make(P3.seed) }), el('button', { type: 'button', className: 'sw', textContent: T.hush, at: { role: 'switch', 'aria-checked': P3.hush }, onclick: () => { P3.hush = !P3.hush; ui() } }), set(Object.entries(T.deck), P3.deck, (k) => { P3.deck = k; make(P3.seed); ui() }, 'set chips')],
  ][tab]())
}
const said = () => `${T.adds}<b>${((v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1))(0.5 + P2.db)} dB(A)</b>`
async function doStall() { if (!S.on || !S.ac) { await start(); await new Promise((r) => setTimeout(r, 700)) } P1.hold = P1.ms }
C.addEventListener('click', () => { if (tab === 2) drop() }); C.addEventListener('keydown', (e) => { if (tab === 2 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); drop() } })
let last = 0
function frame(t) {
  const now = performance.now() / 1000; if (last) { S.frames.push([t / 1000, t - last]); if (S.frames.length > 900) S.frames.splice(0, 300) } last = t
  g.font = `${W < 560 ? 10.5 : 11}px "Geist Mono",ui-monospace,Menlo,"PingFang SC","Noto Sans SC","Microsoft YaHei",monospace`; g.textBaseline = 'alphabetic'; g.clearRect(0, 0, W, H); if (W) [stall, stepsView, thumpView][tab](now)
  if (P1.hold) { const e = performance.now() + P1.hold; P1.hold = 0; while (performance.now() < e); }
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => { last = 0 })
ui(); if (bare) for (const e of [document.querySelector('.top'), $('ctl'), $('a'), $('b')]) e.hidden = true; requestAnimationFrame(frame); globalThis.__sound = { S, P1, P2, P3, start, doStall, source, ui, drop, holes, step, tab: (i) => { tab = i; ui() } }
