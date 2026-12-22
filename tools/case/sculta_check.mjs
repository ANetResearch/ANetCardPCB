// Independent check of the enclosure with Sculta (https://github.com/wrong-nebula/sculta, GPL-3.0,
// used as an external tool): closed solids, clearances and straight assembly paths.
// usage: node tools/case/sculta_check.mjs <sculta checkout> <folder with stl/> <out.json>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [repo, dir, out] = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), 'sculta-'));
const parts = ['front', 'rear', 'bezel', 'lens', 'dpad', 'cap-a', 'cap-b', 'slider', 'usb', 'battery', 'speaker', 'coil-ferrite', 'jack'];
const id = p => p.replace(/-/g, '_');
parts.forEach(p => copyFileSync(join(dir, 'stl', p + '.stl'), join(tmp, p + '.stl')));
const run = body => {
  const used = parts.filter(p => new RegExp(`\\b${id(p)}\\b`).test(body));
  const src = 'units("mm")\n' + used.map(p => `${id(p)} = load("${p}.stl")`).join('\n') + '\n' + body + '\n';
  writeFileSync(join(tmp, 't.sculta'), src);
  try {
    return { ok: true, text: execFileSync('node', [join(repo, 'bin/sculta.mjs'), 'eval', '--unit', 'mm', 't.sculta'], { cwd: tmp, encoding: 'utf8', timeout: 50000 }) };
  } catch (e) { return { ok: false, text: String(e.stdout || '') + String(e.stderr || e.message) }; }
};
const res = { solids: {}, clearance: {}, paths: {} };
for (const p of parts) {
  const r = run(`features(${id(p)})`);
  const m = r.text.match(/F=(\d+) WT=(\w+) NM=(\d+) B=(\d+).*?vol=([\d.]+)/) || [];
  res.solids[p] = { faces: +m[1], watertight: m[2], nonManifold: +m[3], boundary: +m[4], volume: +m[5], wallMedian: +(r.text.match(/wall_med=([\d.]+)/) || [])[1] };
}
for (const [a, b] of [['dpad', 'front'], ['cap-a', 'front'], ['cap-b', 'front'], ['lens', 'bezel'], ['usb', 'front'], ['usb', 'rear'], ['jack', 'front'], ['battery', 'rear'], ['speaker', 'rear'], ['coil-ferrite', 'rear']]) {
  const r = run(`c = clearance(${id(a)}, ${id(b)})\nassert c > 0.05, "contact"\nc`);
  const m = r.text.match(/(?:c|clearance[^\n]*?)\s*[=:]\s*(-?[\d.]+)/);
  res.clearance[`${a} / ${b}`] = { ok: r.ok, value: m ? +m[1] : null };
}
for (const [a, b, d, n] of [['dpad', 'front', '(0,0,-1)', 20], ['cap-a', 'front', '(0,0,-1)', 20], ['cap-b', 'front', '(0,0,-1)', 20], ['lens', 'front', '(0,0,1)', 20], ['bezel', 'front', '(0,0,1)', 20], ['usb', 'front', '(0,0,-1)', 20], ['jack', 'front', '(0,0,-1)', 20], ['rear', 'battery', '(0,0,-1)', 20], ['rear', 'usb', '(0,0,-1)', 20], ['rear', 'speaker', '(0,0,-1)', 20]]) {
  const r = run(`assert slide_clear(${id(a)}, ${id(b)}, dir=${d}, dist=${n}, steps=40), "blocked"`);
  res.paths[`${a} -> ${b}`] = r.ok ? 'clear' : r.text.split('\n').filter(l => /blocked|assert|error/i.test(l)).slice(0, 2).join(' | ');
}
rmSync(tmp, { recursive: true });
writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
