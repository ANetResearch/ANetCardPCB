// The numbers of movement, read from the one place where they stand (styles/motion.css). Whoever asked for less motion gets zeros there; still()
// says it for everything that moves by script, also in the middle of a visit.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const read = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const still = () => calm.matches;
export const ms = (name) => { const v = read(name); return (parseFloat(v) || 0) * (/[\d.]s$/.test(v) ? 1000 : 1); };
export const px = (name) => parseFloat(read(name)) || 0;
export const curve = (name) => read(name) || 'ease-out';
export const wait = (t) => new Promise((ok) => setTimeout(ok, t));
export const LATE = 5000;                    // what takes longer than this comes by the link instead: then the browser shows what it is waiting for
