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
const parts = ['front@classic-slim', 'front@classic-agb', 'front@cockpit-slim', 'rear', 'lens@cockpit-cut', 'dpad@slim', 'dpad@agb', 'cap-a@slim', 'cap-a@agb', 'slider', 'badge@smile', 'filament@smile', 'battery', 'speaker', 'mic2-boot', 'usb'];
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
const F = 'front@classic-slim', A = 'front@classic-agb';
for (const [a, b] of [['dpad@slim', F], ['cap-a@slim', F], ['dpad@agb', A], ['cap-a@agb', A], ['slider', F], ['slider', 'rear'], ['usb', F], ['usb', 'rear'], ['battery', 'badge@smile'], ['filament@smile', 'battery']]) jobs.push(async () => {
  const r = await run(`c = clearance(${id(a)}, ${id(b)})\nassert c > 0.03, "contact"\nc`);
  const m = r.text.match(/(?:c|clearance[^\n]*?)\s*[=:]\s*(-?[\d.]+)/);
  res.clearance[`${a} / ${b}`] = { ok: r.ok, value: m ? +m[1] : null };
});
const down = '(0,0,-1)', up = '(0,0,1)';
for (const [a, b, d] of [['dpad@slim', F, down], ['cap-a@slim', F, down], ['dpad@agb', A, down], ['cap-a@agb', A, down], ['slider', F, down], ['lens@cockpit-cut', 'front@cockpit-slim', up], ['usb', F, down], ['rear', 'battery', down], ['rear', 'usb', down], ['badge@smile', 'rear', down]]) jobs.push(async () => {
  const r = await run(`assert slide_clear(${id(a)}, ${id(b)}, dir=${d}, dist=20, steps=40), "blocked"`);
  res.paths[`${a} -> ${b}`] = r.ok ? 'clear' : r.text.split('\n').filter(l => /blocked|assert|error/i.test(l)).slice(0, 2).join(' | ');
});
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
rmSync(tmp, { recursive: true });
writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
