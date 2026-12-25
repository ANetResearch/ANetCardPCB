#!/usr/bin/env node
// Where the card of the first screen stands in its 4:3 frame. The page is laid out by these shares of the frame (hero.css): the
// case from 0.14 to 0.86 of its width, the middle of the case at 0.485 of its height. For another turn of the card the tool finds
// size, tx and ty of the pose (src/js/scene/studio.js, POSES.hero) so that this stays true, and says how far the card reaches while
// it leans, floats and is turned round.
//   node tools/frame.mjs [--yaw=3 --pitch=-3 --roll=-1.2 --el=8]
import * as THREE from 'three';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? +a.split('=')[1] : d; };
const D2R = Math.PI / 180, FOV = 22, CARD_W = 0.0892, HOVER = 0.005;
const WANT = { left: 0.14, right: 0.86, middle: 0.485 };

// the case with its rounded edges (rings), the switch at the left side, the wheel at the right one; card space, m
const ring = (z, inset) => Array.from({ length: 72 }, (_, k) => { const a = k / 36 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * 0.0386 + (0.006 - inset) * c, Math.sign(s) * 0.0228 + (0.006 - inset) * s, z]; });
const CASE = [[-0.0055, 0.0016], [-0.0039, 0], [0.0033, 0], [0.0055, 0.0022]].flatMap(([z, i]) => ring(z, i));
const SWITCH = [-0.0034, 0.0058].flatMap((y) => [-0.00335, 0.00215].map((z) => [-0.04565, y, z]));
const WHEEL = Array.from({ length: 64 }, (_, k) => k / 32 * Math.PI).flatMap((a) => [-0.004, -0.002].map((z) => [0.038947 + 0.0072 * Math.cos(a), 0.00147 + 0.0072 * Math.sin(a), z]));

// left, top, right, bottom of some points in the frame (0..1)
function reach(p, pts) {
  const d = CARD_W / (2 * Math.tan(FOV * D2R / 2) * 4 / 3 * p.size), e = p.el * D2R, look = new THREE.Vector3(p.tx, p.ty, 0);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.pitch * D2R, p.yaw * D2R, p.roll * D2R, 'YXZ')).setPosition(0, p.y, 0), cam = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.02, 3);
  cam.position.set(0, Math.sin(e), Math.cos(e)).multiplyScalar(d).add(look); cam.lookAt(look); cam.updateMatrixWorld();
  const o = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of pts) { const v = new THREE.Vector3(...q).applyMatrix4(m).project(cam), x = v.x / 2 + 0.5, y = 0.5 - v.y / 2; o[0] = Math.min(o[0], x); o[1] = Math.min(o[1], y); o[2] = Math.max(o[2], x); o[3] = Math.max(o[3], y); }
  return o;
}
const p = { yaw: arg('yaw', 3), pitch: arg('pitch', -3), roll: arg('roll', -1.2), el: arg('el', 8), y: HOVER, size: 0.7, tx: 0, ty: HOVER };
for (let i = 0; i < 60; i++) {
  const c = reach(p, CASE), unit = CARD_W / p.size;               // m in the width of the frame
  p.size *= (WANT.right - WANT.left) / (c[2] - c[0]);
  p.tx += ((c[0] + c[2] - WANT.left - WANT.right) / 2) * unit; p.ty -= ((c[1] + c[3]) / 2 - WANT.middle) * unit * 0.75;
}
const say = (name, list) => { const o = list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]); console.log(name.padEnd(46), o.map((v) => v.toFixed(3)).join('  ')); };
const at = (d) => ({ ...p, yaw: p.yaw + (d.yaw || 0), pitch: p.pitch + (d.pitch || 0), roll: p.roll + (d.roll || 0), y: p.y + (d.y || 0) });
console.log(`yaw ${p.yaw}, pitch ${p.pitch}, roll ${p.roll}, el ${p.el}: size ${p.size.toFixed(4)}, tx ${p.tx.toFixed(5)}, ty HOVER ${p.ty - HOVER < 0 ? '-' : '+'} ${Math.abs(p.ty - HOVER).toFixed(5)}`);
console.log('shares of the frame'.padEnd(46), 'left   top    right  bottom');
say('the case at rest, floating', [reach(p, CASE)]);
say('with switch and wheel', [reach(p, [...CASE, ...SWITCH, ...WHEEL])]);
const small = []; for (const yaw of [-1.5, 1.5]) for (const roll of [-0.5, 0.5]) for (const y of [-0.0012, 0.0012]) small.push({ yaw, roll, y });
say('while it floats', small.map((d) => reach(at(d), [...CASE, ...SWITCH, ...WHEEL])));
say('floating and leaning toward the pointer', small.flatMap((d) => [[6, 0], [-6, 0], [0, 2.4], [0, -2.4]].map(([yaw, pitch]) => reach(at({ ...d, yaw: d.yaw + yaw, pitch }), [...CASE, ...SWITCH, ...WHEEL]))));
say('turned round by hand, tipped, held a little higher', Array.from({ length: 73 }, (_, k) => k * 5 - 180).flatMap((yaw) => [-9, 0, 9].flatMap((pitch) => [0, 0.0025].map((y) => reach(at({ yaw, pitch, y }), CASE)))));
say('settled on the floor', [reach({ ...p, pitch: 0, roll: 0, y: 0 }, CASE)]);
say('the floor under it', [reach({ ...p, yaw: 0, pitch: 0, roll: 0, y: 0 }, [[0, -0.0288, 0]])]);
