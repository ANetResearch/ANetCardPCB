// Independent check of the enclosure with Sculta (https://github.com/wrong-nebula/sculta, GPL-3.0,
// used as an external tool): closed solids, clearances and straight assembly paths.
// usage: node tools/case/sculta_check.mjs <sculta checkout> <folder with stl/> <out.json>
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
const exec = promisify(execFile);
const [repo, dir, out] = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), 'sculta-'));
const parts = ['front@classic-sp', 'front@classic-agb', 'front@cockpit-sp', 'rear@cross', 'rear@frame', 'lens@cockpit-cut', 'dpad@sp', 'dpad@agb', 'cap-a@sp', 'cap-a@agb', 'slider', 'filament@cross', 'filament@frame', 'battery', 'speaker', 'usb'];
const id = p => p.replace(/[-@]/g, '_');
parts.forEach(p => copyFileSync(join(dir, 'stl', p + '.stl'), join(tmp, p + '.stl')));
let n = 0;
const run = async body => {
  const used = parts.filter(p => new RegExp(`\\b${id(p)}\\b`).test(body));
  const file = `t${n++}.sculta`;
  writeFileSync(join(tmp, file), 'units("mm")\n' + used.map(p => `${id(p)} = load("${p}.stl")`).join('\n') + '\n' + body + '\n');
  try {
    return { ok: true, text: (await exec('node', [join(repo, 'bin/sculta.mjs'), 'eval', '--unit', 'mm', file], { cwd: tmp, timeout: 90000, maxBuffer: 1e8 })).stdout };
  } catch (e) { return { ok: false, text: String(e.stdout || '') + String(e.stderr || e.message) }; }
};
const res = { solids: {}, clearance: {}, paths: {} };
const jobs = [];
for (const p of parts) jobs.push(async () => {
  const r = await run(`features(${id(p)})`);
  const m = r.text.match(/F=(\d+) WT=(\w+) NM=(\d+) B=(\d+).*?vol=([\d.]+)/) || [];
  res.solids[p] = { faces: +m[1], watertight: m[2], nonManifold: +m[3], boundary: +m[4], volume: +m[5] };
});
const F = 'front@classic-sp', A = 'front@classic-agb';
// parts that rest on each other are moved apart by 0.03 mm first
for (const [a, b, off] of [['dpad@sp', F], ['cap-a@sp', F], ['dpad@agb', A], ['cap-a@agb', A], ['slider', F], ['rear@cross', F, '(0,0,-0.03)'], ['usb', F], ['usb', 'rear@cross'], ['battery', 'rear@cross'], ['filament@cross', 'battery']]) jobs.push(async () => {
  const r = await run(`c = clearance(${off ? `translate(${id(a)}, ${off})` : id(a)}, ${id(b)})\nassert c > 0.02, "contact"\nc`);
  const m = r.text.match(/(?:c|clearance[^\n]*?)\s*[=:]\s*(-?[\d.]+)/);
  res.clearance[`${a} / ${b}`] = { ok: r.ok, value: m ? +m[1] : null };
});
const down = '(0,0,-1)', up = '(0,0,1)';
for (const [a, b, d, off] of [['dpad@sp', F, down], ['cap-a@sp', F, down], ['dpad@agb', A, down], ['cap-a@agb', A, down], ['slider', F, '(1,0,0)'], ['lens@cockpit-cut', 'front@cockpit-sp', up], ['rear@cross', F, down, '(0,0,-0.03)'], ['rear@cross', 'battery', down], ['rear@frame', 'usb', down], ['filament@cross', 'rear@cross', up, '(0,0,0.03)']]) jobs.push(async () => {
  const r = await run(`assert slide_clear(${off ? `translate(${id(a)}, ${off})` : id(a)}, ${id(b)}, dir=${d}, dist=${/filament/.test(a) ? 6 : 20}, steps=${/filament/.test(a) ? 16 : 40}), "blocked"`);
  res.paths[`${a} -> ${b}`] = r.ok ? 'clear' : r.text.split('\n').filter(l => /blocked|assert|error/i.test(l)).slice(0, 2).join(' | ');
});
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
rmSync(tmp, { recursive: true });
writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
