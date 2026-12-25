// Days counted from the premiere, turned into dates and moments.
import { zh, t } from './base.js?v=fc948f8b';

const WD = t('c.wd').split(' '), MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const FIRST = '2027-01-18', PHOTOS = '2026-12-28';                 // the premiere, and the day of the photographs
export const parse = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return null; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCDate() === +m[3] ? d : null; };
export const add = (d, n) => new Date(d.getTime() + n * 864e5);
export const iso = d => d.toISOString().slice(0, 10);
export const wd = d => WD[d.getUTCDay()];
/** 1 月 18 日 / 18 Jan; with the year when asked for */
export const say = (d, year) => zh ? `${year ? d.getUTCFullYear() + ' 年 ' : ''}${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日` : `${d.getUTCDate()} ${MON[d.getUTCMonth()]}${year ? ' ' + d.getUTCFullYear() : ''}`;
export const month = d => zh ? `${d.getUTCMonth() + 1} 月` : MON[d.getUTCMonth()];
/** D+2, D−21; counted from another day: O−30, L */
export const sign = (n, from = 'D') => n === 0 ? from : n > 0 ? `${from}+${n}` : `${from}−${-n}`;

const parts = {};
function wall(ms, zone) {
  parts[zone] ??= new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(parts[zone].formatToParts(ms).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute);
}
/** The moment at which it is hh:mm on a day in a zone, summer time included. */
export function moment(day, time, zone) {
  const [h, m] = time.split(':').map(Number), want = day.getTime() + (h * 60 + m) * 6e4;
  let ms = want;
  for (let i = 0; i < 2; i++) ms += want - wall(ms, zone);
  return new Date(ms);
}
/** Time of day in Beijing for a moment, and whether it is another day there. */
export function beijing(ms, day) {
  const w = new Date(wall(ms, 'Asia/Shanghai'));
  return { time: w.toISOString().slice(11, 16), shift: Math.round((Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()) - day.getTime()) / 864e5), date: w };
}
export const today = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
