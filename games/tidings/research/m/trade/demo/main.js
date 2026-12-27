// Prices that do not inflate: 01 a month of selling, run live by the engine of the game; 02 one fish, what makes its price and who pays what.
import { month, species, T as E, WHO } from './sim.js'
const $ = (s) => document.getElementById(s), zh = document.documentElement.lang.startsWith('zh'), still = matchMedia('(prefers-reduced-motion:reduce)').matches
const L = zh ? {
  title: '不涨的鱼价', tabs: ['一个月', '一条鱼'], who: { careless: '粗心', average: '普通', careful: '仔细' }, again: '换一个月', hint: '点一处，只去那里；点一家，不卖给它；点一天，看细账。底色深的日子有大风或风暴。', short: { granite: '花岗岩', auction: '早市', ahai: '收活鱼', yulan: '晒干鱼' }, sw: ['天天有行情', '卖多了跌价', '挣钱换船', '每天涨 3 %（游戏里没有）'],
  places: { rafts: '渔排', stumps: '树桩', mouth: '河口', flat: '沙地', reef: '礁边', granite: '花岗岩岸', open: '外海', deep: '深水' }, ways: { scale: '过秤', auction: '早市喊价', ahai: '收活鱼的', yacai: '面摊', yulan: '晒干鱼的', stall: '自己摆摊', order: '告示板' },
  price: '一公斤', day: '第 {0} 天', perday: '一天卖得', only: '只去这里', off: '不走这一条', gear: { quiet: '静音马达', motor2: '二缸', boat: '船' }, wx: { fair: '晴', rough: '大风', storm: '风暴' },
  head: ['{0} 个月平均', '第 1–10 天', '第 21–30 天', '变成'], rows: ['一天，元', '一天，公斤', '一公斤，元'], sum: (n, kg) => `卖出 ${n} 条，${kg} 公斤`, none: '没有卖出', at: '去了', home: '没有出海', got: '其中', yuan: (v) => v + ' 元', kg: ' 公斤', sep: '，', list: '、', stop: '。',
  fish: '哪种鱼', weight: '重量', ago: '离水', hours: ' 小时', keep: '怎么放', keeps: { net: '网兜养着', ice: '放血压冰', shade: '阴凉', sun: '太阳下' }, on: '第几天', sold: '已卖同种', wxl: '天气',
  f: { base: '底价', band: '大小', state: '新鲜', day: '这一天', glut: '自己卖的' }, band: { small: '偏小', short: '小一点', plate: '一盘', table: '一桌', big: '大', huge: '特大', right: '正好', fine: '上好' }, state: { alive: '活的', iced: '放血冰鲜', plain: '平常', soft: '软了', gone: '坏了' }, why: { sought: '抢手', plenty: '货多', rough: '大风', storm: '风暴', feast: '过节' },
  makes: '一公斤的价怎样来', pays: '同一条鱼，各家给多少', no: { live: '不收活的', closed: '没开门', dead: '只要活的', state: '不够新鲜', kind: '不收这种', size: '大小不合', yesterday: '不是当天的', enough: '收够了', soft: '太软', undersized: '不够尺寸', protected: '保护鱼类', eggs: '带卵', gone: '坏了', worthless: '不收', order: '没有合适的单子' }, about: '约 ', perkg: ' 元/公斤',
} : {
  title: 'Prices that do not inflate', tabs: ['A month', 'One fish'], who: { careless: 'Careless', average: 'Average', careful: 'Careful' }, again: 'New month', hint: 'Press a place to go only there, a buyer to leave it out, a day for its account. Shaded days: rough sea, storm.', short: { mouth: 'river', granite: 'granite', reef: 'reef', open: 'open sea', deep: 'deep', flat: 'sand', auction: 'auction', ahai: 'live fish', yacai: 'noodles', yulan: 'dryer', stall: 'stall', order: 'notices', scale: 'scale' }, sw: ['Days differ', 'Selling lowers the price', 'Money buys boats', '+3 % a day (not in the game)'],
  places: { rafts: 'rafts', stumps: 'stumps', mouth: 'river mouth', flat: 'sand flat', reef: 'reef edge', granite: 'granite shore', open: 'open sea', deep: 'deep water' }, ways: { scale: 'the scale', auction: 'dawn auction', ahai: 'live-fish buyer', yacai: 'noodle stand', yulan: 'fish dryer', stall: 'own stall', order: 'notice board' },
  price: '¥ per kg', day: 'Day {0}', perday: '¥ a day', only: 'go only here', off: 'do not use this way', gear: { quiet: 'quiet motor', motor2: 'twin', boat: 'boat' }, wx: { fair: 'fair', rough: 'rough', storm: 'storm' },
  head: ['{0} months', 'days 1–10', 'days 21–30', 'change'], rows: ['¥ a day', 'kg a day', '¥ per kg'], sum: (n, kg) => `${n} fish sold, ${kg} kg`, none: 'nothing sold', at: 'went to', home: 'stayed ashore', got: '', yuan: (v) => '¥' + v, kg: ' kg', sep: ', ', list: ', ', stop: '. ',
  fish: 'fish', weight: 'weight', ago: 'out of the water', hours: ' h', keep: 'how it is kept', keeps: { net: 'Net bag, alive', ice: 'Bled, on ice', shade: 'Shade', sun: 'Sun' }, on: 'day', sold: 'sold before', wxl: 'weather',
  f: { base: 'base price', band: 'size', state: 'freshness', day: 'the day', glut: 'own sales' }, band: { small: 'small', short: 'a bit small', plate: 'fits a plate', table: 'fills a table', big: 'big', huge: 'very big', right: 'right size', fine: 'fine size' }, state: { alive: 'alive', iced: 'bled and iced', plain: 'plain', soft: 'gone soft', gone: 'spoiled' }, why: { sought: 'sought', plenty: 'plenty about', rough: 'rough sea', storm: 'storm', feast: 'feast day' },
  makes: 'what makes the price of a kilogram', pays: 'the same fish, who pays what', no: { live: 'no live fish', closed: 'closed', dead: 'live fish only', state: 'not fresh enough', kind: 'does not take it', size: 'wrong size', yesterday: 'not from today', enough: 'has enough', soft: 'too soft', undersized: 'undersized', protected: 'protected', eggs: 'with roe', gone: 'spoiled', worthless: 'not taken', order: 'no notice fits' }, about: 'about ', perkg: '/kg',
}
document.title = L.title
const per = (v) => (zh ? Math.round(v) + L.perkg : L.yuan(Math.round(v)) + L.perkg)
const F = (s, ...v) => s.replace(/\{(\d)\}/g, (_, i) => v[i]), S = new Map(species.map((e) => [e.id, e])), D = E.data, nm = (id) => (zh ? S.get(id).cn : S.get(id).en), baseOf = (id) => D.price[id] ?? S.get(id).price
const c = $('c'), g = c.getContext('2d'), st = c.parentElement, labs = $('labs'); let W = 1, H = 1, css = {}, tab = 0, dirty = 1
const theme = () => { const s = getComputedStyle(document.documentElement); for (const k of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong']) css[k] = s.getPropertyValue('--' + k).trim(); dirty = 1 }
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme)
const el = (tag, o = {}, ...k) => { const { at, style, ...r } = o, e = Object.assign(document.createElement(tag), r); for (const [a, v] of Object.entries(at ?? {})) e.setAttribute(a, v); if (style) e.style.cssText = style; e.append(...k); return e }
const small = () => W < 560, sh = (g, k) => (small() && L.short[k]) || L[g][k], fs = () => (small() ? 9.5 : 11), mono = (n) => `400 ${n}px "Geist Mono","PingFang SC","Noto Sans SC","Microsoft YaHei",monospace`
const txt = (s, x, y, col = 'ink-2', al = 'left', n = fs()) => { g.fillStyle = css[col]; g.font = mono(n); g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y) }
const line = (x0, y0, x1, y1, col, w = 1, dash = []) => { g.strokeStyle = css[col]; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]) }
const seg = (list, now, on, label) => el('div', { className: 'set', at: { role: 'group', 'aria-label': label } }, ...Object.entries(list).map(([k, n]) => el('button', { type: 'button', textContent: n, at: { 'aria-pressed': k === now }, onclick: () => on(k) })))
const sw = (n, on, f, cl = '') => el('button', { type: 'button', className: 'sw ' + cl, textContent: n, at: { role: 'switch', 'aria-checked': !!on }, onclick: f })
const slider = (n, o, f, show) => { const out = el('output', { textContent: show(o.value) }), i = el('input', { type: 'range', ...o, at: { 'aria-label': n } }); i.oninput = () => { out.textContent = show(+i.value); f(+i.value) }; return el('label', { className: 'sl' }, el('span', { textContent: n }), out, i) }

/* 01 a month. Switches change the numbers of the engine, never its code. */
const DAYS = 30, PL = Object.keys(L.places), WY = Object.keys(L.ways), REACH = { granite: 'quiet', open: 'motor2', deep: 'boat' }
const was = JSON.parse(JSON.stringify({ d: D.demand, w: D.weather, s: D.season, f: D.feasts })), OUT = Object.fromEntries(Object.entries(WHO).map(([k, v]) => [k, v.out]))
const M = { who: 'average', seed: 7, days: 1, glut: 1, buy: 1, climb: 0, off: new Set(), spot: null, sp: 'rabbitfish', at: 0, N: 0, mean: null }
let sales = null
const note = (o, m, how, i) => { const f = o[m]; o[m] = function (...a) { const r = f.apply(this, a), pay = typeof r === 'number' ? r : r.pay; if (sales && !r.no) sales.push({ day: a[0].day, how: how ?? a[1], sp: a[i].species, kg: a[i].kg, where: a[i].where, pay }); return r } }
note(E.scale, 'sell', 'scale', 1); note(E.auction, 'take', 'auction', 1); note(E.stall, 'sell', 'stall', 1); note(E.order, 'give', 'order', 2); note(E.regular, 'sell', null, 2)
const rise = (day) => (M.climb ? 1.03 ** (day - 1) : 1), newDay = E.newDay
const setDay = (day) => { for (const q in was.s) for (const k in was.s[q]) D.season[q][k] = (M.days ? was.s[q][k] : 1) * rise(day) }
E.newDay = (b, d) => { setDay(d); return newDay(b, d) }
function rules(o = M) { D.demand.drift = o.days ? was.d.drift : 0; D.demand.floor = o.glut ? was.d.floor : 1; for (const k in was.w) for (const q in was.w[k]) D.weather[k][q] = o.days ? was.w[k][q] : 1; D.feasts.splice(0, 9, ...(o.days ? was.f : [])); for (const k in OUT) WHO[k].out = OUT[k].filter((x) => !M.off.has(x)) }
const one = (seed) => { sales = []; const m = month(M.who, seed, { buy: !!M.buy, spot: M.spot }), r = sales; sales = null; return { ...m, sales: r } }
let cur = null, goal = null, disp = null, job = 0
const shape = (m) => { const v = { P: PL.map(() => Array(DAYS).fill(0)), W: WY.map(() => Array(DAYS).fill(0)), I: Array(DAYS).fill(0), B: Array(DAYS).fill(0), max: 500 }; for (const s of m.sales) { const p = PL.indexOf(s.where), w = WY.indexOf(s.how); if (p >= 0) v.P[p][s.day - 1] += s.pay; if (w >= 0) v.W[w][s.day - 1] += s.pay; v.I[s.day - 1] += s.pay } for (let d = 1; d <= DAYS; d++) { setDay(d); v.B[d - 1] = baseOf(M.sp) * E.mood(M.sp, { day: d, hour: 9, weather: m.log[d - 1].weather, place: 'rafts' }).k } v.max = Math.max(500, ...v.P.flat(), ...v.W.flat()); return v }
function runMonth() {
  rules(); cur = one(M.seed); goal = shape(cur); if (!disp || still) disp = structuredClone(goal); if (!disp.seen && !still) { for (const k of ['P', 'W']) disp[k].forEach((r) => r.fill(0)); disp.I.fill(0); disp.B.fill(baseOf(M.sp)); disp.seen = 1 } M.N = 0; M.mean = null; const id = ++job, a = { y: [0, 0], kg: [0, 0] }; read(); label(); dirty = 1
  const more = () => { if (id !== job) return; for (let i = 0; i < 4; i++) { M.N++; for (const s of one(1000 + M.N).sales) { const k = s.day <= 10 ? 0 : s.day > 20 ? 1 : -1; if (k >= 0) { a.y[k] += s.pay; a.kg[k] += s.kg } } } M.mean = { y: a.y.map((v) => v / M.N / 10), kg: a.kg.map((v) => v / M.N / 10) }; read(); if (M.N < 60) setTimeout(more, 12) }; setTimeout(more, 60)
}
let G = {}
function layout() { const s = small(), n = PL.length + WY.length, gl = s ? (zh ? 52 : 64) : zh ? 96 : 122, gr = s ? 6 : 64, foot = s ? 13 : 18, h = H - foot - 4, pr = Math.round(h * (s ? .24 : .25)), inc = Math.round(h * .13), rh = (h - pr - inc - (s ? 8 : 16)) / n; G = { gl, gr, foot, cw: (W - gl - gr) / DAYS, pr, inc, rh, p0: pr + (s ? 4 : 8), w0: pr + (s ? 4 : 8) + PL.length * rh + (s ? 2 : 6), base: H - foot }; G.x = (d) => gl + (d - .5) * G.cw }
const sorts = ['rabbitfish', 'mangrove_snapper', 'mullet', 'golden_pompano', 'yellowfin_seabream', 'orange_spotted_grouper', 'blacktip_grouper', 'silver_sillago', 'round_scad', 'barramundi', 'coral_grouper']
function label() {
  if (tab) return; layout(); const f = document.activeElement?.dataset?.k, put = (e, y, h) => { e.style.cssText = `top:${y}px;height:${h}px;width:${G.gl}px`; return e }, l = []
  const sel = el('select', { at: { 'aria-label': L.fish }, onchange: (e) => { M.sp = e.target.value; goal = shape(cur); dirty = 1 } }, ...sorts.map((id) => el('option', { value: id, textContent: nm(id), selected: id === M.sp }))); sel.className = 'pick'; l.push(sel, el('div', { className: 'lab', style: `top:${G.pr - (small() ? 20 : 30)}px;height:${small() ? 14 : 20}px;width:${G.gl}px` }, el('i', { textContent: L.price })))
  PL.forEach((p, i) => { const y = G.p0 + i * G.rh, can = !REACH[p]; l.push(put(el(can ? 'button' : 'div', { className: 'lab' + (M.spot === p ? ' only' : ''), textContent: sh('places', p), ...(can && { type: 'button', title: L.only, onclick: () => { M.spot = M.spot === p ? null : p; runMonth() }, at: { 'aria-pressed': M.spot === p, 'data-k': p } }) }), y, G.rh)) })
  WY.forEach((w, i) => { const has = OUT[M.who].includes(w), off = M.off.has(w) || !has; l.push(put(el(has ? 'button' : 'div', { className: 'lab' + (off ? ' off' : ''), textContent: sh('ways', w), ...(has && { type: 'button', title: L.off, onclick: () => { M.off.has(w) ? M.off.delete(w) : M.off.add(w); runMonth() }, at: { 'aria-pressed': !off, 'data-k': w } }) }), G.w0 + i * G.rh, G.rh)) })
  l.push(put(el('div', { className: 'lab' }, el('i', { textContent: L.perday })), G.base - G.inc, G.inc)); labs.replaceChildren(...l); f && labs.querySelector(`[data-k="${f}"]`)?.focus()
}
const nf = (v, d = 0) => v.toFixed(d)
function read() {
  if (tab) return; const e = $('read'); if (!e) return
  if (M.at) { const d = M.at, l = cur.log[d - 1], s = cur.sales.filter((x) => x.day === d), by = {}; for (const x of s) by[x.how] = (by[x.how] ?? 0) + x.pay; const kinds = [...new Set(s.map((x) => x.sp))]; e.className = 'day'; e.replaceChildren(el('b', { textContent: F(L.day, d) + ' ' + L.wx[l.weather] + L.sep }), (l.where ? L.at + (zh ? '' : ' ') + L.places[l.where] : L.home) + L.stop, s.length ? L.sum(s.length, nf(s.reduce((a, x) => a + x.kg, 0), 1)) + L.sep + L.yuan(Math.round(l.income)) + (zh ? '：' : ': ') : L.none + L.stop, el('i', { textContent: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => L.ways[k] + ' ' + L.yuan(Math.round(v))).join(L.list) + (kinds.length ? L.stop + kinds.slice(0, 5).map(nm).join(L.list) + L.stop : '') })); return }
  e.className = 'read'; const m = M.mean, H0 = [F(L.head[0], M.N), ...L.rows], q = m ? [m.y, m.kg, m.y.map((v, i) => v / (m.kg[i] || 1))] : null, dg = [0, 1, 0], cell = (t, k = '') => el('span', { className: k, textContent: t })
  const line = (h, i) => [cell(h), ...[0, 1, 2].map((k) => cell(!q ? '·' : i === 2 ? (q[k][0] ? '× ' + nf(q[k][1] / q[k][0], 2) : '·') : nf(q[k][i], dg[k]), 'n' + (i === 2 && k === 2 ? ' hi' : '')))]
  e.replaceChildren(...H0.map((h, i) => cell(h, i ? 'n' : '')), ...line(L.head[1], 0), ...line(L.head[2], 1), ...line(L.head[3], 2), el('p', { className: 'hint wide', textContent: L.hint }))
}
const PMAX = () => Math.max(baseOf(M.sp) * 2.6 * (M.climb ? 1.9 : 1), 1)
function drawMonth() {
  const { gl, cw, x, pr, rh, p0, w0, base, inc, gr } = G, s = small(), right = W - gr, py = (v) => pr - 3 - Math.min(1.04, v / PMAX()) * (pr - (s ? 8 : 14))
  for (let d = 1; d <= DAYS; d++) { const w = cur.log[d - 1].weather; if (w === 'fair') continue; g.fillStyle = css.rule; g.globalAlpha = w === 'storm' ? .95 : .45; g.fillRect(gl + (d - 1) * cw, 0, cw, base); g.globalAlpha = 1 }
  if (M.at) { g.strokeStyle = css.mark; g.lineWidth = 1; g.strokeRect(Math.round(gl + (M.at - 1) * cw) + .5, .5, cw, base) }
  // price
  line(gl, pr - 3 + .5, right, pr - 3 + .5, 'rule-strong'); const B = baseOf(M.sp); line(gl, py(B), right, py(B), 'rule-strong', 1, [3, 4])
  for (const q of cur.sales) if (q.sp === M.sp) { g.fillStyle = css.ink; g.globalAlpha = .55; g.beginPath(); g.arc(x(q.day), py(q.pay / q.kg), s ? 1.6 : 2.3, 0, 7); g.fill(); g.globalAlpha = 1 }
  g.strokeStyle = css.mark; g.lineWidth = s ? 1.4 : 1.8; g.beginPath(); disp.B.forEach((v, i) => { const a = gl + i * cw, y = py(v); i ? g.lineTo(a, y) : g.moveTo(a, y); g.lineTo(a + cw, y) }); g.stroke()
  if (!s) { txt(L.yuan(B), right + 8, py(B), 'mark-ink'); for (const f of M.days ? was.f : []) for (const y of [0, 20]) if (f.want.includes(M.sp) && f.day + y <= DAYS) txt(L.why.feast, x(f.day + y), py(disp.B[f.day + y - 1]) - 9, 'ink-2', 'center', 9.5) }
  // where and how
  const rows = (v, y0, lines) => v.forEach((r, i) => { const y = y0 + (i + .5) * rh, a = lines(i); line(gl, y, right, y, 'rule-strong', 1, [1, 5]); if (a <= DAYS) { line(gl + (a - 1) * cw, y, right, y, 'rule-strong') } let sum = 0; r.forEach((p, k) => { sum += p; const q = Math.sqrt(Math.max(0, p) / goal.max) * Math.min(rh * .8, cw * .75); if (q > .4) { g.fillStyle = css.ink; g.beginPath(); g.arc(x(k + 1), y, q, 0, 7); g.fill(); g.strokeStyle = css['paper-2']; g.lineWidth = 1; g.stroke() } }); if (!s && sum > 1) txt(L.yuan(Math.round(sum)), W - 8, y, 'ink-2', 'right', 10) })
  const born = (i) => { const k = REACH[PL[i]]; return !k ? 1 : cur.g[k] ?? 99 }
  rows(disp.P, p0, born); rows(disp.W, w0, (i) => (WHO[M.who].out.includes(WY[i]) ? 1 : 99))
  for (const [p, k] of Object.entries(REACH)) { const d = cur.g[k]; if (!d) continue; const y = p0 + (PL.indexOf(p) + .5) * rh, X = gl + (d - 1) * cw; line(X, y - rh * .5, X, y + rh * .5, 'mark', 1.6); g.font = mono(s ? 8.5 : 10); const w = g.measureText(L.gear[k]).width; if (X - gl <= w + 6) { if (!s) { g.fillStyle = css['paper-2']; g.fillRect(X + 3, y - 6, w + 6, 12); txt(L.gear[k], X + 6, y, 'mark-ink', 'left', 10) } } else { g.fillStyle = css['paper-2']; g.fillRect(X - w - 6, y - 6, w + 4, 12); txt(L.gear[k], X - 4, y, 'mark-ink', 'right', s ? 8.5 : 10) } }
  // the day's money
  const top = Math.max(600, ...goal.I); disp.I.forEach((v, i) => { const h = (v / top) * (inc - (s ? 5 : 9)); g.fillStyle = css[M.at === i + 1 ? 'mark' : 'ink-2']; g.fillRect(gl + i * cw + cw * .18, base - h, cw * .64, h) }); line(gl, base + .5, right, base + .5, 'ink')
  if (!s) { txt(L.yuan(Math.round(cur.total)), W - 8, base - 8, 'ink', 'right', 10) }
  for (const d of [1, 5, 10, 15, 20, 25, 30]) txt(d, x(d), base + (s ? 8 : 10), 'ink-2', 'center', s ? 9 : 10)
}

/* 02 one fish */
const Q = { sp: 'golden_pompano', kg: .9, ago: 2, keep: 'net', day: 3, wx: 'fair', sold: 0 }, FISH = {}
const cmOf = (e, kg) => (kg * 1e3 / e.w.a) ** (1 / e.w.b), kgOf = (e, cm) => e.w.a * cm ** e.w.b / 1e3
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
function made(hour) { const e = S.get(Q.sp), f = E.fish(Q.sp, Q.kg, cmOf(e, Q.kg), Q.day * 24 + hour - Q.ago, { store: Q.keep }); if (Q.keep === 'ice') E.bleed(f); return E.keep(f, Q.ago) }
const bookOf = () => { const b = newDay(E.newBook(), Q.day); if (Q.sold) { b.sold[Q.sp] = Q.sold; b.all = Q.sold } return b }
function reckon() {
  M.climb = 0; rules({ ...M, days: 1, glut: 1 }); setDay(Q.day); for (const k in OUT) WHO[k].out = OUT[k]
  const f = made(8), c8 = { day: Q.day, hour: 8, weather: Q.wx, place: 'rafts' }, b = bookOf(), w = E.worth(f, c8, b), m = E.mood(Q.sp, c8), B = baseOf(Q.sp), band = E.band(f), live = w.state === 'gone' ? 0 : w.each / (B * band.k * m.k * w.glut), no = E.refuse(f)
  const why = m.why.map((x) => L.why[x.split(':')[0]]).filter(Boolean).slice(0, 2).join(L.list), chain = [['base', B, ''], ['band', band.k, L.band[band.id]], ['state', live, L.state[w.state]], ['day', m.k, why], ['glut', w.glut, Q.sold ? Q.sold + L.kg : '']]
  const pay = {}; pay.scale = E.scale.quote(b, f, c8); for (const k of ['ahai', 'yacai', 'yulan']) pay[k] = E.regular.quote(b, k, f, c8)
  const fa = made(5.4); let s = 0, q = null; for (let i = 1; i <= 80; i++) { q = E.auction.run(b, fa, { ...c8, hour: 5.4 }, rng(i * 977)); s += q.pay } pay.auction = q.no ? q : { pay: s / 80, about: 1 }
  pay.stall = no ? { no } : { pay: w.pay * D.stall.mean, about: 1 }; const ord = [[.4, 4], [1, 8], [5, 20]].some((k) => E.order.fits({ kg: k }, f)); pay.order = no ? { no } : ord ? { pay: E.order.pay({}, f, c8) } : { no: 'order' }
  return { f, chain, each: w.each, pay, no, w }
}
let R2 = null, D2 = null
function buildFish() {
  labs.replaceChildren(); $('set').replaceChildren(); const e = S.get(Q.sp), lo = kgOf(e, e.len[0]) * .7, hi = Math.min(kgOf(e, e.len[2]) * 1.1, 14), k = 200, up = (v) => lo * (hi / lo) ** (v / k), dn = (kg) => Math.round(k * Math.log(kg / lo) / Math.log(hi / lo)), redo = () => { R2 = reckon(); dirty = 1 }
  Q.kg = Math.min(hi, Math.max(lo, Q.kg)); const kgs = (v) => (v < 1 ? v.toFixed(2) : v.toFixed(1)) + L.kg
  $('ctl').replaceChildren(el('select', { at: { 'aria-label': L.fish }, onchange: (x) => { Q.sp = x.target.value; const n = S.get(Q.sp); Q.kg = kgOf(n, (n.near ?? n.len)[1]); Q.sold = 0; buildFish() } }, ...sorts.map((id) => el('option', { value: id, textContent: nm(id), selected: id === Q.sp }))),
    slider(L.weight, { min: 0, max: k, step: 1, value: dn(Q.kg) }, (v) => { Q.kg = up(v); redo() }, (v) => kgs(up(v))), slider(L.ago, { min: 0, max: 24, step: 1, value: Q.ago }, (v) => { Q.ago = v; redo() }, (v) => v + L.hours), slider(L.sold, { min: 0, max: 10, step: .5, value: Q.sold }, (v) => { Q.sold = v; redo() }, (v) => v + L.kg), slider(L.on, { min: 1, max: 30, step: 1, value: Q.day }, (v) => { Q.day = v; redo() }, (v) => F(L.day, v)),
    seg(L.keeps, Q.keep, (x) => { Q.keep = x; buildFish() }, L.keep), seg(L.wx, Q.wx, (x) => { Q.wx = x; buildFish() }, L.wxl)); redo()
}
const img = (id) => { let o = FISH[id]; if (!o) { o = FISH[id] = new Image(); o.onload = () => (dirty = 1); o.src = `fish/${id}.webp` } return o.complete && o.naturalWidth ? o : null }
function drawFish() {
  const s = small(), LW = s ? Math.min(118, W * .33) : Math.min(300, W * .31), r = s ? 34 : Math.min(64, H * .15), cx = LW / 2 + (s ? 2 : 8), cy = r + (s ? 12 : 22), { chain, pay, each, f, no } = R2, d = D2
  // the scale: 20 kg to a turn, 1 kg and 200 g marks, as on the dial in the game
  line(cx, 0, cx, cy - r, 'ink', 1.5); g.fillStyle = css.paper; g.strokeStyle = css.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke()
  for (let i = 0; i < 100; i++) { const a = i / 100 * Math.PI * 2, k = i % 25 === 0 ? .74 : i % 5 === 0 ? .82 : .9; if (s && i % 5) continue; line(cx + Math.sin(a) * r * k, cy - Math.cos(a) * r * k, cx + Math.sin(a) * r * .95, cy - Math.cos(a) * r * .95, i % 5 ? 'rule-strong' : 'ink', 1) }
  for (const i of [0, 5, 10, 15]) { const a = i / 20 * Math.PI * 2; txt(i, cx + Math.sin(a) * r * .56, cy - Math.cos(a) * r * .56, 'ink-2', 'center', s ? 8 : 10) }
  const a = d.kg / 20 * Math.PI * 2; line(cx - Math.sin(a) * r * .2, cy + Math.cos(a) * r * .2, cx + Math.sin(a) * r * .86, cy - Math.cos(a) * r * .86, 'mark', 2); g.fillStyle = css.mark; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill()
  const y0 = cy + r, hook = y0 + (s ? 14 : 24); line(cx, y0, cx, hook - 8, 'ink', 1.5); g.strokeStyle = css.ink; g.beginPath(); g.arc(cx + 4, hook - 7, 4, Math.PI, -.4, true); g.stroke()
  const im = img(Q.sp); if (im) { const room = H - hook - (s ? 30 : 44), cm = cmOf(S.get(Q.sp), d.kg), len = Math.min(room, (LW - (s ? 6 : 20)) * im.naturalWidth / im.naturalHeight, Math.max(s ? 34 : 60, room * Math.sqrt(cm / 95))), wd = len * im.naturalHeight / im.naturalWidth; g.save(); g.translate(cx + 2, hook - 3 + len / 2); g.rotate(-Math.PI / 2 + (still ? 0 : Math.sin(performance.now() / 900) * .02 * d.sway)); g.imageSmoothingQuality = 'high'; g.drawImage(im, -len / 2, -wd / 2, len, wd); g.restore() }
  txt((Q.kg < 1 ? Q.kg.toFixed(2) : Q.kg.toFixed(1)) + L.kg + '  ' + Math.round(f.cm) + (zh ? ' 厘米' : ' cm'), cx, H - (s ? 12 : 18), 'ink', 'center')
  // the chain
  const X = LW + (s ? 8 : 24), n = chain.length + 1 + WY.length, head = s ? 14 : 26, rh = Math.min(44, (H - head * 2 - (s ? 4 : 12)) / n), lw = s ? (zh ? 50 : 68) : zh ? 78 : 122, bx = X + lw, bw = W - bx - (s ? 56 : zh ? 150 : 190), top = Math.max(...d.v, ...d.v2, 1); let y = head
  txt(L.makes, X, head / 2 + 1, 'ink-2'); let v0 = 0
  chain.forEach(([k, m, w], i) => { const yy = y + (i + .5) * rh, v1 = d.v[i], a0 = bx + Math.min(v0, v1) / top * bw, a1 = bx + Math.max(v0, v1) / top * bw; txt(L.f[k], X, yy, 'ink'); line(bx, y + i * rh, bx, y + (i + 1) * rh, 'rule-strong'); g.fillStyle = css[!i ? 'ink' : v1 >= v0 ? 'ink-2' : 'mark']; g.fillRect(a0, yy - rh * .28, Math.max(i ? 1.5 : 1, a1 - a0), rh * .56); if (i < chain.length - 1 || 1) line(bx + v1 / top * bw, yy, bx + v1 / top * bw, yy + rh, 'rule-strong'); const t = i ? '× ' + m.toFixed(2) : s ? Math.round(m) : per(m); txt(t, W - (s ? 6 : zh ? 142 : 182), yy, 'ink', s ? 'right' : 'left'); if (!s && w) txt(w, W - (zh ? 84 : 122), yy, 'ink-2'); v0 = v1 })
  { const yy = y + (chain.length + .5) * rh; txt('=', X, yy, 'mark-ink'); g.strokeStyle = css.mark; g.lineWidth = 1.5; g.strokeRect(bx, yy - rh * .28, Math.max(1, d.v[4] / top * bw), rh * .56); txt(s ? Math.round(each) : per(each), W - (s ? 6 : zh ? 142 : 182), yy, 'mark-ink', s ? 'right' : 'left') }
  y += n * rh - WY.length * rh + head; txt(L.pays, X, y - head / 2 + 1, 'ink-2'); const t2 = Math.max(...d.p, 1), best = Math.max(...WY.map((k) => (pay[k].no ? 0 : pay[k].pay)))
  WY.forEach((k, i) => { const yy = y + (i + .5) * rh, q = pay[k]; txt(sh('ways', k), X, yy, q.no ? 'ink-2' : 'ink'); line(bx, y + i * rh, bx, y + (i + 1) * rh, 'rule-strong'); if (q.no) { txt(k === 'yulan' && q.no === 'state' ? L.no.live : (L.no[q.no] ?? q.no), bx + 8, yy, 'ink-2'); return } g.fillStyle = css[q.pay === best ? 'mark' : 'ink']; g.fillRect(bx, yy - rh * .28, d.p[i] / t2 * bw, rh * .56); txt((q.about ? L.about : '') + L.yuan(Math.round(q.pay)), W - (s ? 6 : zh ? 142 : 182), yy, 'ink', s ? 'right' : 'left') })
}
function goal2() { const { chain, pay } = R2; let v = 1; return { v: chain.map(([, m]) => (v *= m)), v2: [0], p: WY.map((k) => (pay[k].no ? 0 : pay[k].pay)), kg: Q.kg, sway: 1 } }

/* frame */
const near = (a, b, k) => { let m = 0; for (let i = 0; i < a.length; i++) { if (Array.isArray(a[i])) m = Math.max(m, near(a[i], b[i], k)); else { const d = b[i] - a[i]; a[i] += d * k; m = Math.max(m, Math.abs(d)) } } return m }
let last = 0
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1e3); last = t; const k = still ? 1 : 1 - Math.exp(-dt * 9); if (!tab && disp && goal) { if (Math.max(near(disp.P, goal.P, k), near(disp.W, goal.W, k), near(disp.I, goal.I, k), near(disp.B, goal.B, k)) > .3) dirty = 1 }
  if (tab && R2) { const q = goal2(); if (!D2) D2 = q; else { near(D2.v, q.v, k); near(D2.p, q.p, k); const dk = q.kg - D2.kg; D2.kg += dk * k } if (!still) dirty = 1 }
  if (!dirty) return; dirty = 0; g.clearRect(0, 0, W, H); tab ? R2 && drawFish() : cur && drawMonth()
}
function build() {
  $('tabs').replaceChildren(...L.tabs.map((n, i) => el('button', { type: 'button', at: { role: 'tab', 'aria-selected': tab === i }, onclick: () => { tab = i; build() } }, el('i', { textContent: '0' + (i + 1) }), n)))
  if (tab) { buildFish(); c.setAttribute('aria-label', L.tabs[1]); return }
  const flip = (k) => () => { M[k] ^= 1; build() }
  $('set').replaceChildren(...seg(L.who, M.who, (k) => { M.who = k; M.off.clear(); build() }, 'who').childNodes)
  $('ctl').replaceChildren(sw(L.sw[0], M.days, flip('days')), sw(L.sw[1], M.glut, flip('glut')), sw(L.sw[2], M.buy, flip('buy')), sw(L.sw[3], M.climb, flip('climb'), 'foil'), el('button', { type: 'button', className: 'box gap', textContent: L.again, onclick: () => { M.seed = 1 + Math.floor(Math.random() * 900); M.at = 0; build() } }), el('div', { id: 'read', className: 'read', at: { 'aria-live': 'polite' } })); c.setAttribute('aria-label', L.tabs[0]); runMonth()
}
const pick = (e) => { if (tab) return; const b = c.getBoundingClientRect(), d = Math.ceil((e.clientX - b.left - G.gl) / G.cw), v = d >= 1 && d <= DAYS ? d : 0; if (v !== M.at) { M.at = v; read(); dirty = 1 } }
c.addEventListener('pointermove', pick); c.addEventListener('pointerdown', pick); c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && M.at) { M.at = 0; read(); dirty = 1 } })
c.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (tab || !k) return; e.preventDefault(); M.at = Math.min(DAYS, Math.max(1, M.at + k)); read(); dirty = 1 })
new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); W = st.clientWidth; H = st.clientHeight; c.width = Math.round(W * d); c.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); layout(); label(); dirty = 1 }).observe(st)
globalThis.demo = { M, Q, go: (i) => { tab = i; build() }, build, buildFish }; build(); requestAnimationFrame(frame); document.fonts?.ready.then(() => (dirty = 1))
