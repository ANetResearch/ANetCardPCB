// Five recorded loads of the game feed its real loading screen. Above: load/play.js in a frame of its own. Below: what was on the wire, and what the line showed.
const $ = (i) => document.getElementById(i), zh = document.documentElement.lang.startsWith('zh'), Q = new URLSearchParams(location.search), R = await (await fetch('runs.json')).json(), c = $('c'), g = c.getContext('2d')
const T = zh ? {
  open: '到标题', go: '按下开始以后', openS: '标题', goS: '开始', s: ' 秒', reel: '收线', hand: '自己来', self: '自动', own: '线程', worker: '单独一条', page: '与网页同一条', busy: '让网页卡住 2 秒', busyS: '卡住 2 秒', rate: '快慢', again: '再来一遍', wait: '网页卡住了……', real: '实际', shown: '显示', borrowed: '借来的', idle: '没有下载', mb: '兆字节',
  kinds: ['程序', '渔排与船', '退潮岛', '手', '桨板与渔具', '声音', '字', '其他'], alt: '下载记录：横轴是时间，每一条是一个文件；上方两条线是实际进度与画面显示的进度',
  gap: '十点三十一分的版本。第 6 秒以后有十五秒什么也没下载：排在后面的文件在等一个信号，信号又在等这些文件。', opened: '十点三十四分的版本，比有空档的那一版晚三分钟。改了一个数字，那段长空档没有了。', all: '按下开始以后，手上排着的全部照下，三十五兆字节，岛排在很后面。', first: '先只下第一眼要的，别的让路。', drip: '标题也修好以后再量。名单上的二十四秒就到齐了，却还在等名单以外的贴图，每隔一秒半放行一个。', stood: (s, n) => `网页停了 ${s} 秒。这段时间里海画了 ${n} 张。`,
} : {
  open: 'To the title', go: 'After Start', openS: 'Title', goS: 'Start', s: ' s', reel: 'Reel', hand: 'By hand', self: 'By itself', own: 'Thread', worker: 'Its own', page: 'The page’s', busy: 'Block the page for 2 s', busyS: 'Block 2 s', rate: 'Speed', again: 'Once more', wait: 'The page is blocked…', real: 'real', shown: 'shown', borrowed: 'borrowed', idle: 'no download', mb: 'MB',
  kinds: ['code', 'rafts, boats', 'island', 'hands', 'board, tackle', 'sound', 'type', 'other'], alt: 'Record of the download: time runs to the right, every bar is a file; the two lines above are the real progress and the progress on screen',
  gap: 'The build of 10:31. From second 6 nothing is downloaded for fifteen seconds: the next files wait for a signal, and the signal waits for those files.', opened: 'The build of 10:34, three minutes after the one with the gap. One number was changed and the long gap is gone.', all: 'After Start, everything in the queue goes on downloading: 35 MB, with the island far back.', first: 'Only what the first look needs; the rest makes way.', drip: 'Measured again after the title was repaired too. The list is complete after 24 s, but something waits for textures that are not on it. They pass one every 1.5 s.', stood: (s, n) => `The page stood still for ${s} s. The sea drew ${n} pictures in that time.`,
}
const LAB = { gap: 50, open: 25, all: 92, first: 25, drip: 42 }, narrow = () => innerWidth < 700
const st = { run: R[Q.get('run')] ? Q.get('run') : 'open', self: Q.get('self') === '1', own: Q.get('own') !== '0', rate: +(Q.get('rate') ?? 1) }
const bare = Q.get('bare') === '1'; if (bare) { document.body.classList.add('bare') } // picture without words
let t = 0, last = 0, phase = 'run', S = null, frame = null, hist = [], stamps = [], C = {}, note = '', lanes = [], N = 1, robot = 0, mb = 0, from = 0
const P = (run, t) => { if (run.p) { let k = 0; for (const [a, b] of run.p) if (a <= t) k = b; return k } return bytes(run, t) / bytes(run, run.end) }
const part = (r, t) => Math.max(0, Math.min(1, (t - r[0]) / Math.max(.05, r[1] - r[0]))), bytes = (run, t) => { let s = 0; for (const r of run.rows) s += r[2] * part(r, t); return s }
const pack = () => { const L = [], run = R[st.run]; lanes = run.rows.map((r) => { let i = L.findIndex((e) => e <= r[0] + .02); if (i < 0) i = L.length; L[i] = Math.max(r[1], r[0] + .1); return i }); N = L.length; run.idle ??= (() => { const o = []; let e = 0; for (const r of run.rows) { if (r[0] > e + 1) o.push([e, r[0]]); e = Math.max(e, r[1]) } if (run.end > e + 1) o.push([e, run.end]); return o })() }
window.recolour = () => { const v = getComputedStyle(document.documentElement); for (const k of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong']) C[k] = v.getPropertyValue('--' + k).trim(); C.mono = v.getPropertyValue('--mono'); draw() }
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => recolour())
window.onState = (m, w) => { if (w !== frame?.contentWindow) return; S = m; stamps.push(m[0]); if (stamps.length > 400) stamps.splice(0, 200); if (phase === 'wait') { phase = 'run'; t = from; from = 0 } if (phase === 'run') hist.push([t, Math.max(m[1], P(R[st.run], t)), m[2]]) }
function begin() {
  frame?.remove(); frame = document.createElement('iframe'); frame.title = T.reel; frame.src = `scene.html?lang=${zh ? 'zh' : 'en'}&own=${st.own ? 1 : 0}&then=${/gap|open/.test(st.run) ? 'title' : 'sea'}${Q.get('sky') ? '&sky=' + Q.get('sky') : ''}${bare ? '&bare=1' : ''}`
  t = 0; last = 0; hist = []; S = null; phase = 'wait'; robot = 0; note = T[st.run === 'open' ? 'opened' : st.run]; $('again').hidden = true; pack(); $('scene').prepend(frame); words()
}
function words() {
  const seg = (id, label, list, now, set) => { const e = $(id); e.replaceChildren(Object.assign(document.createElement('span'), { textContent: label })); for (const [k, n] of list) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', String(k === now)); b.onclick = () => { set(k); words() }; e.append(b) } }
  const runs = (l) => l.map((k) => [k, LAB[k] + T.s]), pick = (k) => { st.run = k; begin() }
  seg('open', narrow() ? T.openS : T.open, runs(['gap', 'open']), st.run, pick); seg('go', narrow() ? T.goS : T.go, runs(['all', 'first', 'drip']), st.run, pick); seg('reel', T.reel, [[false, T.hand], [true, T.self]], st.self, (k) => (st.self = k)); seg('own', T.own, [[true, T.worker], [false, T.page]], st.own, (k) => { if (k !== st.own) { st.own = k; begin() } }); seg('rate', T.rate, [[1, '1×'], [4, '4×']], st.rate, (k) => (st.rate = k))
  $('busy').textContent = narrow() ? T.busyS : T.busy; $('again').textContent = T.again; $('say').textContent = note; c.setAttribute('aria-label', T.alt)
}
const tap = () => frame?.contentWindow?.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { code: 'Space', cancelable: true }))
function tick(now) {
  requestAnimationFrame(tick); const d = last ? Math.min(.25, (now - last) / 1000) : 0; last = now; const run = R[st.run], W = frame?.contentWindow
  if (phase === 'run' && W?.Play) {
    t = Math.min(run.end, t + d * st.rate); W.Play.progress(P(run, t))
    if (st.self && (robot -= d) <= 0) { const h = W.document.querySelector('#play p+p')?.className ?? ''; if (h !== 'run' && h !== 'cut') tap(); robot = h === 'turn' ? .12 : .42 }
    if (t >= run.end) { phase = 'land'; W.Play.finish(() => { phase = 'done'; $('again').hidden = false }) }
  }
  mb = bytes(run, t); draw()
}
function draw() {
  const k = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (!w || !C.ink) return; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k) }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); const run = R[st.run], small = w < 700, m = parseFloat(getComputedStyle(document.body).getPropertyValue('--x')) || (small ? 12 : 28), x0 = Math.max(12, Math.min(28, w * .024)) + 34, x1 = w - Math.max(12, Math.min(28, w * .024)), X = (s) => x0 + (s / run.end) * (x1 - x0), y0 = 14, yc = Math.round(y0 + (h - 40) * .42), yl = yc + 12, yb = h - 20, Y = (p) => yc - p * (yc - y0), lh = (yb - yl) / N
  g.font = `10.5px ${C.mono}`; g.textBaseline = 'middle'; g.lineWidth = 1
  // times
  const step = run.end > 60 ? (small ? 30 : 10) : run.end > 30 ? (small ? 20 : 10) : (small ? 10 : 5); g.strokeStyle = C.rule; g.fillStyle = C['ink-2']; g.textAlign = 'center'
  for (let s = 0; s <= run.end; s += step) { const x = Math.round(X(s)) + .5; g.beginPath(); g.moveTo(x, y0 - 6); g.lineTo(x, yb); g.stroke(); if (x < x1 - 58 || s === 0) g.fillText(s, x, yb + 10) } g.textAlign = 'right'; g.fillText((run.end < 60 ? run.end.toFixed(1) : run.end) + (bare ? '' : T.s), x1, yb + 10)
  g.fillText('100', x0 - 8, Y(1)); g.fillText('0 %', x0 - 8, Y(0)); g.strokeStyle = C['rule-strong']; for (const p of [0, 1]) { g.beginPath(); g.moveTo(x0, Math.round(Y(p)) + .5); g.lineTo(x1, Math.round(Y(p)) + .5); g.stroke() }
  // files
  const bh = Math.max(1.5, lh - (lh > 6 ? 2 : 1)); run.rows.forEach((r, i) => { const y = yl + lanes[i] * lh, a = Math.max(x0, X(r[0])), b = Math.min(x1, Math.max(X(r[1]), a + 1.2)), p = Math.min(b, X(t)); g.fillStyle = C['rule-strong']; g.globalAlpha = .55; g.fillRect(a, y, b - a, bh); g.globalAlpha = 1; if (p > a) { g.fillStyle = C['ink-2']; g.fillRect(a, y, p - a, bh) }
    if (!bare && bh > 9 && r[2] >= .15) { const n = T.kinds[r[3]]; if (g.measureText(n).width + 10 < b - a) { g.fillStyle = p - a > g.measureText(n).width + 6 ? C['paper-2'] : C.ink; g.textAlign = 'left'; g.font = `9.5px ${C.mono}`; g.fillText(n, a + 5, y + bh / 2 + .5); g.font = `10.5px ${C.mono}` } } })
  // nothing on the wire
  for (const [a, b] of run.idle) { const xa = X(a), xb = X(b), past = t > a; g.save(); g.beginPath(); g.rect(xa + 1, yl, xb - xa - 2, yb - yl - 1); g.clip(); g.strokeStyle = C.mark; g.globalAlpha = past ? .9 : .35; g.beginPath(); for (let x = xa - (yb - yl); x < xb; x += 7) { g.moveTo(x, yb); g.lineTo(x + yb - yl, yl) } g.stroke(); g.restore(); if (!bare && xb - xa > 90) { const n = `${T.idle} ${(b - a).toFixed(0)}${T.s}`, q = g.measureText(n).width; g.fillStyle = C['paper-2']; g.fillRect((xa + xb - q) / 2 - 7, (yl + yb) / 2 - 10, q + 14, 20); g.fillStyle = C['mark-ink']; g.textAlign = 'center'; g.fillText(n, (xa + xb) / 2, (yl + yb) / 2) } }
  // real and shown
  if (hist.length > 1) { g.beginPath(); hist.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[2]))); for (let i = hist.length - 1; i >= 0; i--) g.lineTo(X(hist[i][0]), Y(Math.min(hist[i][1], hist[i][2]))); g.closePath(); g.fillStyle = C.mark; g.globalAlpha = .22; g.fill(); g.globalAlpha = 1
    g.lineWidth = 1.2; g.strokeStyle = C.ink; g.beginPath(); hist.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.stroke(); g.lineWidth = 1.8; g.strokeStyle = C.mark; g.beginPath(); hist.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[2]))); g.stroke(); g.lineWidth = 1 }
  const x = Math.round(X(t)) + .5; g.strokeStyle = C.mark; g.beginPath(); g.moveTo(x, y0 - 6); g.lineTo(x, yb); g.stroke()
  // the two names, on the side where there is room
  if (hist.length > 1) { const q = hist.at(-1), right = X(t) < (x0 + x1) / 2, xx = X(t) + (right ? 8 : -8); g.textAlign = right ? 'left' : 'right'; let a = Y(q[2]) - 9, b = Y(q[1]) + 9; if (b - a < 14) b = a + 14; a = Math.max(y0 + 6, a); b = Math.min(yc - 7, Math.max(b, a + 13)); const put = (n, y, col) => { if (bare) n = n.replace(/^\D+/, ''); const m = g.measureText(n).width; g.fillStyle = C['paper-2']; g.globalAlpha = .82; g.fillRect(right ? xx - 3 : xx - m - 3, y - 6.5, m + 6, 13); g.globalAlpha = 1; g.fillStyle = col; g.fillText(n, xx, y) }; put(`${T.shown} ${Math.round(q[2] * 100)} %`, a, C['mark-ink']); put(`${T.real} ${Math.round(q[1] * 100)} %`, b, C.ink) }
  const b = S ? Math.max(0, S[2] - (hist.at(-1)?.[1] ?? 0)) : 0; $('num').innerHTML = `<b>${t.toFixed(1)}</b>${T.s} · <b>${mb.toFixed(1)}</b> ${T.mb} · ${T.borrowed} <i>${phase === 'run' ? Math.round(b * 100) : 0} %</i>`
}
$('again').onclick = begin; $('busy').onclick = () => { if (!S) return; $('say').textContent = T.wait; requestAnimationFrame(() => setTimeout(() => { const a = performance.now(); while (performance.now() - a < 2000); const e = performance.now(), o = performance.timeOrigin; setTimeout(() => { note = T.stood(((e - a) / 1000).toFixed(1), stamps.filter((x) => x > o + a && x < o + e).length); $('say').textContent = note }, 200) }, 30)) }
c.addEventListener('click', (e) => { const r = c.getBoundingClientRect(), m = Math.max(12, Math.min(28, r.width * .024)), s = ((e.clientX - r.left - m - 34) / (r.width - 2 * m - 34)) * R[st.run].end; if (phase !== 'run' || s < t) begin(); const q = Math.max(0, Math.min(R[st.run].end - .5, s)); if (phase === 'wait') from = q; else t = q })
let nar = narrow(); addEventListener('resize', () => { if (nar !== narrow()) { nar = narrow(); words() } })
addEventListener('keydown', (e) => { if (/^(Space|KeyE)$/.test(e.code) && !/BUTTON/.test(document.activeElement?.tagName)) { e.preventDefault(); e.repeat || tap() } })
begin(); recolour(); document.fonts?.ready.then(() => draw()); requestAnimationFrame(tick)
