// 斤两、磅盎司、公斤：同一条鱼，同一个数，各处各说各的。
export const jin = (kg) => { const l = Math.round(kg * 20); return { jin: Math.floor(l / 10), liang: l % 10, text: (l / 10).toFixed(1) } }
export const pound = (kg) => { const o = Math.round(kg * 35.27396); return { lb: Math.floor(o / 16), oz: o % 16 } }
export const inch = (cm) => { const q = Math.round((cm / 2.54) * 4) / 4; return q >= 10 ? String(Math.round(q * 2) / 2) : String(q) }
/** 水上那一行字：先是大的数，后面跟当地的说法 */
export const spoken = (kg, kind, en) => {
  const k = kilo(kg) + (en ? ' kg' : ' 公斤')
  if (kind === 'us') { const { lb, oz } = pound(kg); return [`${lb} lb ${oz} oz`, k] }
  if (kind !== 'cn') return [k, '']
  const { jin: j, liang: l } = jin(kg)
  return [k, en ? `${(kg * 2).toFixed(1)} jin` : (j ? j + ' 斤' : '') + (l ? `${j ? ' ' : ''}${l} 两` : '')]
}
const CAP = '零壹贰叁肆伍陆柒捌玖'
/** 大写金额：单子上印好“万 仟 佰 拾 元整”，手写的只有数字 */
export const capital = (yuan) => [10000, 1000, 100, 10, 1].map((k) => CAP[Math.floor(Math.round(yuan) / k) % 10])
export const comma = (s, on) => (on ? String(s).replace('.', ',') : String(s))
export const kilo = (kg) => (kg < 1 ? kg.toFixed(2) : kg < 100 ? kg.toFixed(1) : String(Math.round(kg)))
/** 科尔的一拃、一只靴子（米） */
export const SPAN = 0.16, FOOT = 0.23
/** 几拃、几脚：整数与零头 */
export function times(cm, unit, en, [one, less]) {
  const q = cm / unit, n = Math.floor(q), f = q - n
  if (q < 0.94) return less
  if (en) { const W = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], w = (k) => (k === 1 ? `a ${one}` : `${W[k] ?? k} ${one}s`); return f < 0.12 ? w(n) : f < 0.4 ? `just over ${w(n)}` : f < 0.65 ? (n === 1 ? `a ${one} and a half` : `${w(n)} and a half`) : `just under ${w(n + 1)}` }
  const C = '零一两三四五六七八九', w = (k) => (C[k] ?? k) + one; return f < 0.12 ? w(n) : f < 0.4 ? w(n) + '多' : f < 0.65 ? w(n) + '半' : '不到' + w(n + 1)
}
/** 量完以后的一行字 */
export function sizeLine({ kind, cm, old, notch, long, inches }, en) {
  const n = inches ? `${inch(cm)} in` : `${Math.round(cm)} ${en ? 'cm' : '厘米'}`, by = kind === 'span' ? times(cm, SPAN * 100, en, en ? ['span', 'less than a span'] : ['拃', '不到一拃']) : kind === 'foot' ? times(cm, FOOT * 100, en, en ? ['boot', 'shorter than a boot'] : ['脚', '不到一脚']) : long ? (en ? 'longer than the paddle' : '比桨还长') : ''
  const up = old ? Math.max(1, Math.round(cm - old)) : 0, more = notch ? (en ? 'a new notch on the paddle' : '桨上添了一道') : up ? (en ? `${inches ? inch(up) + ' in' : up + ' cm'} over the last one` : `比上回长 ${up} 厘米`) : ''
  return [n, by, more].filter(Boolean).join(en ? ', ' : '，')
}
