// Materials of the card: its looks as parameters, matte moulded plastic with a fine grain, the UV print
// (lettering and the light cross) laid on in the shader, milky light pipes, a black window. Every value is the one of the
// four colour stills (launch/studio/blender/colour_stills.py, LOOKS and dress()); with the light and the tone curve of
// light.js the live card differs from them by a few levels of 255 (README.md, "Light and material").
import * as THREE from 'three';
import { KEY } from './light.js';

const KEY_DIR = `vec3(${KEY.at.map((v) => (v / Math.hypot(...KEY.at)).toFixed(4)).join(', ')})`;

// ---- colourways ------------------------------------------------------------------------------------------------------
// front: the face, walls: side walls and chamfers of the front shell, rear: B plate, ink/accent: UV print on the front,
// *Rear: on the rear. smoke: 1, the shell is clear. art: the print of the look (assets/models/look-*.webp, tools/prints.mjs) in the inks
// ink, accent and inlay; Lilac gray has grooves in its place, and these are the light of their edges and the shade in them (edge, inlay).
const KEYS = { dpad: '#27262f', ab: '#702743', ss: '#716e74' };
export const COLOURWAYS = {
  cream: { ...KEYS, front: '#e3d6c4', walls: '#e3d6c4', rear: '#e3d6c4', bezel: '#6f696f', ink: '#4b484e', accent: '#a92b5c', inkRear: '#4b484e', accentRear: '#8e2643', cross: '#f3efe6', smoke: 0 },
  lilac: { ...KEYS, front: '#b0a6ab', walls: '#b0a6ab', rear: '#aaa0a5', bezel: '#6a666c', ink: '#4b484e', accent: '#97285a', inkRear: '#4b484e', accentRear: '#97285a', cross: '#ece9e6', smoke: 0, art: 'lilac', edge: '#c9bfc4', inlay: '#6b6268' },
  smoke: { ...KEYS, front: '#a3a3a9', walls: '#a3a3a9', rear: '#97969c', bezel: '#645f65', ink: '#f1efec', accent: '#e76a94', inkRear: '#f1efec', accentRear: '#e76a94', cross: '#d9d6d2', smoke: 1 },
};
// The other looks of the film "Nine looks" (launch/studio/art/make_art.py, SCHEMES), in the light of this room: the shell, the keys, the print
const look = (shell, bezel, ink, accent, keys, art = null, inlay = ink) => ({ ...KEYS, ...keys, front: shell, walls: shell, rear: shell, bezel, ink, accent, inkRear: ink, accentRear: accent, cross: '#f3efe6', smoke: 0, art, inlay });
Object.assign(COLOURWAYS, {
  obsidian: look('#1f2023', '#33343a', '#c9cbd0', '#ee3a2d', { dpad: '#2a2b2f', ab: '#c22c26', ss: '#4c4d53' }, 'obsidian'),
  gauge: look('#e3d6c4', '#6f696f', '#4b484e', '#cf4a30', { ab: '#be4a30' }, 'gauge'),
  indigo: look('#54418d', '#2b2844', '#d5d2ea', '#ffffff', { dpad: '#9d9ab2', ab: '#9d9ab2', ss: '#9d9ab2' }, 'indigo', '#6f60a7'),
  panel: look('#e3d6c4', '#6f696f', '#4b484e', '#a92b5c', {}, 'panel', '#b9b1aa'),
  sage: look('#9faa96', '#536051', '#3c4439', '#cf552f', { dpad: '#2d322a', ab: '#bc5030', ss: '#7f8a75' }, 'sage', '#6a7966'),
  sand: look('#cfb998', '#5f5042', '#51443a', '#cc4b31', { dpad: '#352e28', ab: '#be4a30', ss: '#7d6d5b' }, 'sand', '#a8825c'),
  lemon: look('#e6ad08', '#d79f05', '#352e1c', '#352e1c', { dpad: '#242426', ab: '#242426', ss: '#d79f05' }),
});
COLOURWAYS.shut = { ...COLOURWAYS.smoke, smoke: 0 };          // Smoke as long as there is no board behind it: the same grey, not clear
const COLOUR_KEYS = ['front', 'walls', 'rear', 'bezel', 'dpad', 'ab', 'ss', 'ink', 'accent', 'inkRear', 'accentRear', 'cross'];

// ---- grain: a tileable normal map, sampled triplanar in the space of the card -----------------------------------------
let grainTexture = null;
export function grain() {
  if (grainTexture) return grainTexture;
  const N = 256, cells = 40, rnd = mulberry(7);
  const g = new Float32Array(cells * cells).map(() => rnd());
  const fine = new Float32Array(cells * 2 * cells * 2).map(() => rnd());
  const smooth = (t) => t * t * (3 - 2 * t);
  const sample = (arr, n, x, y) => {             // wrapped value noise
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0);
    const at = (i, j) => arr[((j % n + n) % n) * n + ((i % n + n) % n)];
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * cells, v = y / N * cells;
    h[y * N + x] = 0.7 * sample(g, cells, u, v) + 0.3 * sample(fine, cells * 2, u * 2, v * 2);
  }
  const d = new Uint8Array(N * N * 4), k = 2.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N];
    const hy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const n = new THREE.Vector3(-hx * k, -hy * k, 1).normalize();
    d.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, h[y * N + x] * 255, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  grainTexture = t;
  return t;
}
function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// With several samples per pixel a triangle that touches a pixel only at its rim is still shaded for the middle of the
// pixel, outside of itself: on the narrow strips of a rounded edge that gave dark dashes. centroid keeps it inside.
const inside = (sh) => {
  sh.vertexShader = `#undef varying\n#define varying centroid out\n${sh.vertexShader}`;
  sh.fragmentShader = `#undef varying\n#define varying centroid in\n${sh.fragmentShader}`;
};

// Walls inside the case that are seen along their length change their depth by millimetres from one pixel to the next. Where
// depth is not measured at the very sample (software renderers) they came through the face above them as dark dots and dashes.
// So all that lies inside the closed case (aDeep, card.js: x for a camera before the card, y behind it, uPixel.z) is drawn as a thin
// layer a few centimetres behind it (uPixel.y; uPixel.w: where the card is, view space): the parts in there keep their order, and
// none of them comes near the face again. In an open case, or a clear one, the parts have to stay where they are: what lies half a
// millimetre or more below the face is set back by the depth of one pixel (uPixel.x: its size at the card, m).
const DEPTH = 'gl_Position.z = (projectionMatrix[2][2] * zv + projectionMatrix[3][2]) / -zv * gl_Position.w;';
const inner = (share) => `if (uPixel.y > 0.0) zv = mix(zv, uPixel.w - uPixel.y + (mvPosition.z - uPixel.w) * 0.02, ${share});`;
const INNER = inner('mix(aDeep.x, aDeep.y, uPixel.z)');
const SET_BACK = `#include <project_vertex>
        {
          float c = abs(dot(normalize(transformedNormal), normalize(mvPosition.xyz)));
          float zv = mvPosition.z - smoothstep(0.0004, 0.0008, 0.0055 - vCardPos.z) * min(uPixel.x * sqrt(1.0 - c * c) / max(c, 0.001), 0.009);
          ${INNER}
          ${DEPTH}
        }`;
// the same for a plain material; whole: the part has no corner outside
function setBack(m, whole = false) {
  const u = m.userData.u = { uPixel: { value: new THREE.Vector4() }, uRest: { value: new THREE.Matrix4() } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPixel = u.uPixel;
    sh.vertexShader = `uniform vec4 uPixel; attribute vec2 aDeep;\n${sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { float zv = mvPosition.z; ${whole ? inner('1.0') : INNER} ${DEPTH} }`)}`;
  };
  m.customProgramCacheKey = () => `inside-${+whole}`;
  return m;
}

// ---- shader patch shared by the plastic parts --------------------------------------------------------------------------
// uRest: matrix from the mesh to the card at rest (also undoes the quantisation of the GLB), so the grain and the print
// stay fixed to the part. Grain: tile uGrainTile metres, normal strength uGrainBump, roughness and albedo variation.
// The grain lies on the flat faces and the side walls only: on a chamfer of half a millimetre it looks like dirt.
// Print: up to four decals; s, t are affine in card space, rect is the place in the atlas, axis the facing.
const MAX_DECALS = 4;
function patch(mat, opt) {
  const u = {
    uRest: { value: new THREE.Matrix4() },
    uGrain: { value: grain() }, uGrainTile: { value: opt.tile ?? 0.005 }, uGrainBump: { value: opt.bump ?? 0.35 },
    uWalls: { value: new THREE.Color() }, uMark: { value: new THREE.Vector2() },
    uPrint: { value: null }, uDecalN: { value: 0 },
    uDecalS: { value: Array.from({ length: MAX_DECALS }, () => new THREE.Vector4()) },
    uDecalT: { value: Array.from({ length: MAX_DECALS }, () => new THREE.Vector4()) },
    uDecalR: { value: Array.from({ length: MAX_DECALS }, () => new THREE.Vector4()) },
    uDecalA: { value: Array.from({ length: MAX_DECALS }, () => new THREE.Vector3()) },
    uInk: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() }, uCross: { value: new THREE.Color() },
    uArt: { value: null }, uArtOn: { value: 0 }, uArtInk: { value: Array.from({ length: 3 }, () => new THREE.Color()) },
    uGlow: { value: 0 }, uGlowColor: { value: new THREE.Color('#ffe3b8') },
    uLed: { value: new Array(6).fill(0) }, uLedPos: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) },
    uLedColor: { value: new THREE.Color('#fff0da') },
    uCavity: { value: new THREE.Vector4(0, 0, 0, 0) },
    uGap: { value: opt.gap ?? 0.00035 }, uOutline: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRing: { value: new THREE.Vector4(0, 0, 0.0123, 0.0003) }, uField: { value: new THREE.Vector4(0, 0, 0, 1) }, uKeyDir: { value: new THREE.Vector3(0, 0, 1) }, uFloorY: { value: -1 }, uSee: { value: 0 }, uOpen: { value: 0 }, uBlur: { value: 0.2 }, uPixel: { value: new THREE.Vector4() }, uSink: { value: new THREE.Vector3() },
  };
  mat.userData.u = u;
  const defs = { GRAIN: opt.bump > 0 ? 1 : 0, DECALS: opt.decals ? 1 : 0, LEDS: opt.leds ? 1 : 0, HALO: opt.halo ? 1 : 0, RISE: opt.rise ? 1 : 0, MARK: opt.mark ? 1 : 0 };
  const dim = (opt.dim ?? 0).toFixed(2);
  mat.customProgramCacheKey = () => `card-${defs.GRAIN}${defs.DECALS}${defs.LEDS}${defs.HALO}${defs.RISE}${defs.MARK}${dim}`;
  mat.onBeforeCompile = (sh) => {
    inside(sh);
    Object.assign(sh.uniforms, u);
    sh.defines = { ...sh.defines, CARD_GRAIN: defs.GRAIN, CARD_DECALS: defs.DECALS, CARD_LEDS: defs.LEDS, CARD_HALO: defs.HALO, CARD_RISE: defs.RISE, CARD_MARK: defs.MARK, CARD_DIM: dim };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat4 uRest; uniform vec4 uPixel; attribute vec2 aDeep; varying vec3 vCardPos; varying vec3 vObjN; varying float vWorldY;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCardPos = (uRest * vec4(transformed, 1.0)).xyz; vObjN = objectNormal; vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;`)
      .replace('#include <project_vertex>', opt.decals || opt.rise || opt.leds || opt.mark ? SET_BACK : '#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCardPos; varying vec3 vObjN; varying float vWorldY;
        uniform mat3 normalMatrix; uniform float uFloorY;
        uniform sampler2D uGrain; uniform float uGrainTile, uGrainBump;
        #if CARD_LEDS || CARD_HALO
          uniform float uLed[6]; uniform vec2 uLedPos[6]; uniform vec3 uLedColor;
        #endif
        // Occlusion that is worked out here instead of read from the map: what is narrower than a few texels there would
        // break into dashes. FACE: height of the shell's face (m, card space).
        #define CARD_FACE 0.0055
        uniform vec3 uSink;                           // a key that is down stands deeper: at its middle, more across, more along (card.js)
        uniform float uGap, uSee, uOpen, uBlur;       // light comes in: uSee through the Smoke shell or an open one, uOpen when it is open
        uniform vec4 uOutline;
        // distance to the outline of the case (minus: inside): corners of 6 mm, one corner cut
        float cardOut(vec2 p) {
          vec2 o = p - uOutline.xy, q = abs(o) - (uOutline.zw - 0.006);
          float a = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.006, b = dot(o - vec2(0.01109 - uOutline.z, uOutline.w), vec2(-0.70710678, 0.70710678));
          float h = max(0.0015 - abs(a - b), 0.0);
          return max(a, b) + h * h / 0.006;
        }
        float cardSlot(float depth, float width) { return 0.5 - 0.5 * depth / sqrt(depth * depth + width * width); }
        // what lies below the face gets light when the shell is open, and through the Smoke shell, less down the walls of a gap
        float cardIn(vec3 n) { return max(uOpen, uSee * mix(0.3, 1.0, smoothstep(0.3, 0.7, n.z))); }
        float cardSink(vec3 p) { return uSink.x + dot(uSink.yz, p.xy); }
        // a key (or the bezel) that rises out of the shell: the wall sees half of the room, less near the face, and next to
        // nothing down in the gap round it
        float cardRise(vec3 p, vec3 n) {
          float h = p.z - cardSink(p) - CARD_FACE;
          return h > 0.0 ? mix(mix(0.5, 0.86, smoothstep(0.0, 0.0012, h)), 1.0, smoothstep(0.1, 0.85, n.z)) : mix(cardSlot(-h, uGap), 0.8, cardIn(n));
        }
        #if CARD_HALO
          // The grooves in the face: a ring round the cross key, a long loop round A and B; 0.6 mm wide, 0.32 mm deep.
          uniform vec4 uRing, uField; uniform vec3 uKeyDir;
          vec2 cardGrooveAO;                 // x: 1 in a groove or on the wall of a hole, y: the occlusion there
          float cardGrooveLit;               // how much of the key reaches it
          void cardGroove(vec3 p, vec3 n) {
            cardGrooveAO = vec2(0.0, 1.0); cardGrooveLit = 1.0;
            float depth = CARD_FACE - p.z;
            if (depth < 0.00001 || depth > 0.0035) return;
            vec2 a = p.xy - uRing.xy, b = p.xy - uField.xy, ab = uField.zw - uField.xy;
            b -= ab * clamp(dot(b, ab) / dot(ab, ab), 0.0, 1.0);
            float la = length(a), lb = length(b), ta = la - uRing.z, tb = lb - 0.0066;
            bool ring = abs(ta) < abs(tb);
            float t = ring ? ta : tb, w = uRing.w;
            if (abs(t) < w + (n.z > 0.5 ? 0.00002 : 0.0001)) {
              vec2 g = ring ? a / la : b / lb;
              float s = dot(uKeyDir.xy, g), reach = abs(s) / max(uKeyDir.z, 0.05), soft = 0.00008;
              if (n.z > 0.5) {
                float l = w - t, r = w + t;
                cardGrooveAO = vec2(1.0, 0.5 * (l / sqrt(l * l + depth * depth) + r / sqrt(r * r + depth * depth)));
                cardGrooveLit = smoothstep(-soft, soft, (s > 0.0 ? l : r) - depth * reach);
              } else {
                cardGrooveAO = vec2(1.0, cardSlot(depth, 2.0 * w));
                cardGrooveLit = smoothstep(-soft, soft, 2.0 * w - depth * reach);
              }
            } else if (n.z < 0.6 && all(lessThan(abs(p.xy - uOutline.xy), uOutline.zw - 0.004))
              && dot(p.xy - uOutline.xy, vec2(-0.70711, 0.70711)) < dot(uOutline.zw, vec2(0.70711)) - 0.012) {      // not the port in the cut corner
              cardGrooveAO = vec2(1.0, mix(cardSlot(depth, uGap), 0.8, cardIn(n)));        // the wall of a hole: light falls in only at its rim
              cardGrooveLit = max(cardIn(n), 1.0 - smoothstep(0.0, 0.00015, depth));
              for (int i = 0; i < 6; i++) if (distance(p.xy, uLedPos[i]) < 0.0018) { cardGrooveAO.y = 0.55; cardGrooveLit = 0.3; }      // filled by a light pipe
            }
          }
        #endif
        #if CARD_DECALS
          uniform sampler2D uPrint; uniform int uDecalN;
          uniform vec4 uDecalS[${MAX_DECALS}], uDecalT[${MAX_DECALS}], uDecalR[${MAX_DECALS}]; uniform vec3 uDecalA[${MAX_DECALS}];
          uniform vec3 uInk, uAccent, uCross, uGlowColor; uniform float uGlow;
          // the gradients come from the continuous affine map, so the mip level does not jump at the edge of a decal
          vec3 cardPrint(vec3 p, vec3 n, vec3 dpx, vec3 dpy) {
            vec3 m = vec3(0.0);
            for (int i = 0; i < ${MAX_DECALS}; i++) {
              if (i >= uDecalN) break;
              vec2 st = vec2(dot(vec4(p, 1.0), uDecalS[i]), dot(vec4(p, 1.0), uDecalT[i]));
              vec2 size = uDecalR[i].zw - uDecalR[i].xy;
              vec2 gx = vec2(dot(dpx, uDecalS[i].xyz), dot(dpx, uDecalT[i].xyz)) * size;
              vec2 gy = vec2(dot(dpy, uDecalS[i].xyz), dot(dpy, uDecalT[i].xyz)) * size;
              if (dot(n, uDecalA[i]) < 0.55 || any(lessThan(st, vec2(0.0))) || any(greaterThan(st, vec2(1.0)))) continue;
              m = max(m, textureGrad(uPrint, uDecalR[i].xy + st * size, gx, gy).rgb);
            }
            return m;
          }
        #endif
        #if CARD_LEDS || CARD_HALO
          uniform vec3 uWalls;
        #endif
        #if CARD_HALO
          uniform vec4 uCavity;
          uniform sampler2D uArt; uniform float uArtOn; uniform vec3 uArtInk[3];
        #endif
        #if CARD_MARK
          uniform vec2 uMark;
        #endif
        vec3 cardTri(vec3 p, vec3 n) {                     // triplanar grain: perturbation of the normal (object axes)
          vec3 w = pow(abs(n), vec3(4.0)); w /= dot(w, vec3(1.0));
          vec4 a = texture2D(uGrain, p.zy), b = texture2D(uGrain, p.xz), c = texture2D(uGrain, p.xy);
          vec2 ta = a.xy * 2.0 - 1.0, tb = b.xy * 2.0 - 1.0, tc = c.xy * 2.0 - 1.0;
          return vec3(0.0, ta.y, ta.x) * w.x + vec3(tb.x, 0.0, tb.y) * w.y + vec3(tc.x, tc.y, 0.0) * w.z;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 cardN = normalize(vObjN);
        vec3 cardD = vec3(0.0);
        #if CARD_GRAIN
          float cardNz = abs(cardN.z);
          cardD = cardTri(vCardPos / uGrainTile, cardN) * (smoothstep(0.965, 0.985, cardNz) + 1.0 - smoothstep(0.2, 0.3, cardNz));
        #endif
        #if CARD_HALO
          // Two-tone: the face and its rounded edge in one colour, side walls and chamfers of the openings in the other
          diffuseColor.rgb = mix(uWalls, diffuseColor.rgb, smoothstep(0.40, 0.50, cardN.z) * smoothstep(0.00412, 0.00422, vCardPos.z));
        #endif
        #if CARD_LEDS
          // the windows are let into the shell: corners of 0.3 mm (outside of them the shell goes on), and round them the joint
          float ledE = 0.0, ledH = 0.0, ledD = 1.0;            // the light of this pipe, what the shell round it catches, distance to the edge
          for (int i = 0; i < 6; i++) {
            vec2 o = vCardPos.xy - uLedPos[i], q = abs(o) - (0.00126 - 0.0003);
            float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.0003;
            if (d < ledD) { ledD = d; ledE = uLed[i]; ledH = uLed[i] * exp(-dot(o, o) / 4.41e-6); }
          }
          float ledPx = max(length(vec2(dFdx(ledD), dFdy(ledD))), 1e-6), ledOut = smoothstep(-0.5, 0.5, ledD / ledPx);
          diffuseColor.rgb *= 1.0 - 0.38 * (1.0 - ledE) * smoothstep(0.00009 + ledPx, 0.0, abs(ledD + 0.00004)) * min(1.0, 0.00012 / ledPx + 0.25);
          diffuseColor.rgb = mix(diffuseColor.rgb, uWalls, ledOut);
        #endif
        #if CARD_RISE
          // A key that goes down gets less light, the arm of the cross that comes up gets more. Seen from the front the travel itself is
          // hardly to be seen, so this is stronger than in the room
          diffuseColor.rgb *= 1.0 - CARD_DIM * clamp(cardSink(vCardPos) * 1000.0, -0.4, 1.0) * smoothstep(0.2, 0.7, cardN.z);
        #endif
        #if CARD_MARK
          {                                            // the arrow on the microSD card: this way in
            vec2 p = (vCardPos.xy - uMark) * 1000.0;
            float d = max(abs(p.x) * 0.866 - p.y * 0.5, p.y) - 0.62;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.59), smoothstep(0.5, -0.5, d / max(fwidth(d), 1e-5)) * step(0.9, cardN.z));
          }
        #endif
        #if CARD_HALO
          // the print of the look, over the whole face (card.js, paint): inlay, ink, accent
          vec3 cardA = uArtOn * smoothstep(0.55, 0.75, cardN.z) * texture2D(uArt, 0.5 + (vCardPos.xy - uOutline.xy) * vec2(0.5, -0.5) / uOutline.zw).rgb;
          diffuseColor.rgb = mix(mix(mix(diffuseColor.rgb, uArtInk[2], cardA.b), uArtInk[0], cardA.r), uArtInk[1], cardA.g);
        #endif
        #if CARD_DECALS
          vec3 cardM = cardPrint(vCardPos, cardN, dFdx(vCardPos), dFdy(vCardPos));
          diffuseColor.rgb = mix(diffuseColor.rgb, uCross, cardM.b);
          diffuseColor.rgb = mix(diffuseColor.rgb, uInk, cardM.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, cardM.g);
        #endif`)
      // the key: its shadow map cannot show what is narrower than its texels (0.1 mm); grooves and gaps are worked out
      .replace('#include <lights_fragment_begin>', opt.halo || opt.rise ? THREE.ShaderChunk.lights_fragment_begin.replace(
        /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( spotShadowMap\[ i \][^;]*;/,
        (m) => `${opt.halo ? 'cardGroove(vCardPos, cardN);' : 'float cardGrooveLit = max(cardIn(cardN), smoothstep(-0.00015, 0.00003, vCardPos.z - cardSink(vCardPos) - CARD_FACE));'}
\t\t${m.replace('directLight.color *=', 'float cardLit =')}
\t\tdirectLight.color *= min(cardLit, cardGrooveLit);`) : '#include <lights_fragment_begin>')
      .replace('#include <aomap_fragment>', opt.rise ? THREE.ShaderChunk.aomap_fragment.replace('#ifdef USE_AOMAP', '#if 1')
        .replace(/float ambientOcclusion = [^;]*;/, 'float ambientOcclusion = cardRise(vCardPos, cardN);')
        : opt.decals ? THREE.ShaderChunk.aomap_fragment.replace(/(float ambientOcclusion = [^;]*;)/, `$1
          {
            // d: distance to the outline; less how far the rounded edges step in at this height, that is how deep this point
            // lies below the outer surface. The outer surface is open to the room, whatever the map says
            // there; the walls of an opening (ports, slots) get dark quickly
            float d = cardOut(vCardPos.xy), z = vCardPos.z, b = max(0.0, -0.0039 - z), f = max(0.0, z - 0.0033);
            float deep = - d - (0.0038 - sqrt(max(0.0, 0.0016 * 0.0016 - b * b)) - sqrt(max(0.0, 0.0022 * 0.0022 - f * f)));
            float outer = z > 0.00545 ? smoothstep(-0.0028, -0.0012, d) : 1.0 - smoothstep(0.00015, 0.00035, deep);
            ambientOcclusion = mix(ambientOcclusion, 1.0, 0.95 * outer);
            if (z < 0.004) ambientOcclusion *= mix(1.0, 0.24, smoothstep(0.0001, 0.0018, deep) * (1.0 - uOpen));
            ambientOcclusion = mix(ambientOcclusion, 1.0, 0.85 * uOpen);          // the map was made with the case closed
          }
          ${opt.halo ? 'if (cardGrooveAO.x > 0.5) ambientOcclusion = cardGrooveAO.y;' : ''}
          // close to the floor the card takes the light from the floor away, and most from what looks down: nothing is left at
          // the line where it stands. And what is turned away from the lamp looks at a floor that lies in the shadow
          vec3 cardW = transformNormalByInverseViewMatrix(normal, viewMatrix);
          float cardH = max(0.0, vWorldY - uFloorY);
          float cardShut = 1.0 - 0.9 * max(0.0, uSee - uOpen);          // through the Smoke shell light reaches the foot all the same
          ambientOcclusion *= (1.0 - 0.42 * cardShut * exp(-cardH / 0.0035) * (0.5 - 0.5 * cardW.y)) * (1.0 - 0.7 * cardShut * exp(-cardH / 0.0001) * smoothstep(-0.2, -0.75, cardW.y))
            * (1.0 + 0.3 * min(0.0, dot(cardW, ${KEY_DIR})));`) : '#include <aomap_fragment>')
      // behind the Smoke shell: a fine blur, because the sheet lies close to the board; what is inside gets its light through
      // the sheet too, so it is dimmer than the open board; and the side walls are thick plastic, seen along their depth
      .replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment.replace('n, v, material.roughness,', 'n, v, uBlur,')
        .replace('material.transmissionAlpha = mix(', `{
          float rim = smoothstep(-0.0012, -0.0004, cardOut(vCardPos.xy));
          transmitted.rgb *= mix(0.44 / (1.0 + 1.6 * dot(transmitted.rgb, vec3(0.2126, 0.7152, 0.0722))), 0.6, rim);
          // the rounded edge outside of the board: a little darker than the sheet, but light from the floor comes up into it
          vec3 edge = mix(vec3(1.0), mix(vec3(0.85, 0.83, 0.815) , vec3(1.45, 1.4, 1.38), smoothstep(-0.1, -0.65, cardW.y)),
            smoothstep(-0.0030, -0.0014, cardOut(vCardPos.xy)) * smoothstep(0.1, 0.4, cardN.z) * min(1.0, material.transmission / 0.79));
          totalDiffuse *= edge; transmitted.rgb *= edge;
          material.transmission *= 1.0 - mix(0.65, 0.22, smoothstep(0.2, 0.7, cardN.z)) * rim;
        }
        material.transmissionAlpha = mix(`))
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #if CARD_DECALS
          roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.8, max(cardM.r, cardM.g));
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if CARD_GRAIN
          normal = normalize(normalMatrix * normalize(cardN + cardD * uGrainBump));
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #if CARD_DECALS
          totalEmissiveRadiance += uGlowColor * (uGlow * cardM.b * 3.0);
        #endif
        #if CARD_LEDS
          totalEmissiveRadiance += uLedColor * mix(pow(ledE, 0.7) * mix(0.6, 1.0, smoothstep(0.6, 0.95, cardN.z)) * 2.6, ledH * 0.55, ledOut);
          diffuseColor.rgb *= 1.0 - 0.6 * ledE * (1.0 - ledOut);          // a lit pipe shows its light, not its plastic
        #endif
        #if CARD_HALO
          {                                            // light that leaks around a lit pipe into the shell
            float h = 0.0;
            for (int i = 0; i < 6; i++) { vec2 d = (vCardPos.xy - uLedPos[i]) / 0.0021; h += uLed[i] * exp(-dot(d, d)); }
            totalEmissiveRadiance += uLedColor * (h * 0.55 * smoothstep(0.5, 0.9, cardN.z));
          }
        #endif`)
      // the shell under the cover glass (inside the bezel's opening) lies in the dark of the cavity, as in the Cycles
      // render; seen past the edge of the glass at an angle it was a bright cream line inside the window
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        #if CARD_HALO
          {
            vec2 cq = abs(vCardPos.xy - uCavity.xy) - uCavity.zw;
            float cav = (uCavity.z > 0.0 && max(cq.x, cq.y) < 0.0) ? 1.0 : 0.0;
            gl_FragColor.rgb *= 1.0 - 0.93 * cav;
          }
        #endif`);
  };
  return mat;
}

// Cover glass: black print on its back around the window (rounded rectangle uWin: centre, half size, radius, in card
// space), clear in the window. Blending One / OneMinusSrcAlpha: the reflection is added everywhere, the print covers
// what lies below it. The window itself is coated, as in the stills: it stays black in the lit studio (index 1.12
// instead of 1.52, a thirteenth of the reflection). The cut edges stay dark instead of catching the room.
function glass(mat) {
  const u = { uRest: { value: new THREE.Matrix4() }, uWin: { value: new THREE.Vector4(0, 0, 1, 1) }, uWinR: { value: 0.002 }, uWinC: { value: 0.002 } };
  mat.userData.u = u;
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.onBeforeCompile = (sh) => {
    inside(sh);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRest; varying float vFaceZ; varying vec2 vLensP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaceZ = abs(objectNormal.z); vLensP = (uRest * vec4(transformed, 1.0)).xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vFaceZ; varying vec2 vLensP; uniform vec4 uWin; uniform float uWinR, uWinC;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        vec2 q = abs(vLensP - uWin.xy) - (uWin.zw - uWinR);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uWinR;
        d = max(d, dot(vLensP - uWin.xy - vec2(uWinC - uWin.z, uWin.w), vec2(-0.70710678, 0.70710678)));      // the cut corner
        float print = smoothstep(-0.5, 0.5, d / max(fwidth(d), 1e-7)), face = smoothstep(0.75, 0.97, vFaceZ);
        gl_FragColor.rgb *= face * mix(0.075, 1.0, print);
        gl_FragColor.a = max(print, 1.0 - face);`);
  };
  mat.customProgramCacheKey = () => 'card-glass';
  return mat;
}

// ---- material factory ------------------------------------------------------------------------------------------------
// Every mesh gets its own instance (same program), so per-mesh uniforms such as uRest stay with the mesh.
// White on the display is 241 of 255: a lit panel in a lit room, not paper. The display does not go through the tone curve:
// its red stays red, and the drawing of the same canvas over a poster matches with a plain brightness of 0.945.
export const DISPLAY_WHITE = 0.88;
export function makeMaterial(slot) {
  const m = material(slot);
  if (!m.userData.u && slot !== 'display' && slot !== 'module') { m.polygonOffset = true; m.polygonOffsetFactor = 1; }       // the parts of the open view: a little behind the walls
  return m;
}
function material(slot) {
  const P = THREE.MeshPhysicalMaterial, S = THREE.MeshStandardMaterial;
  switch (slot) {
    case 'front': case 'rear': return patch(new P({ roughness: 0.56, ior: 1.5 }), { bump: 0.26, decals: true, halo: slot === 'front' });
    case 'bezel': return patch(new P({ roughness: 0.40, ior: 1.5 }), { bump: 0.04, tile: 0.0046, rise: true, gap: 0.0002 });
    case 'dpad': return patch(new P({ roughness: 0.52, ior: 1.52 }), { bump: 0.05, tile: 0.004, rise: true, dim: 0.55 });
    case 'slider': return patch(new P({ roughness: 0.45, ior: 1.5 }), { bump: 0.05 });
    case 'ab': return patch(new P({ roughness: 0.42, ior: 1.48 }), { bump: 0, rise: true, dim: 0.2 });
    case 'ss': return patch(new P({ roughness: 0.62, ior: 1.5 }), { bump: 0, rise: true, dim: 0.2 });
    // light pipes at rest: milky acrylic, darker than the shell round them because light goes on into them
    case 'clear': return patch(new S({ color: '#949390', roughness: 0.34 }), { bump: 0, leds: true });
    case 'lens': return glass(new P({ color: '#08080a', roughness: 0.06, ior: 1.52, transparent: true, depthWrite: false }));
    case 'display': return new THREE.MeshBasicMaterial({ color: new THREE.Color(DISPLAY_WHITE, DISPLAY_WHITE, DISPLAY_WHITE), toneMapped: false });
    case 'module': return new THREE.MeshBasicMaterial({ color: '#050607' });
    case 'core': return setBack(new THREE.MeshBasicMaterial({ color: '#070605' }), true);            // the dark inside of the closed case
    case 'metal': return setBack(new S({ color: '#c9ccd1', metalness: 1, roughness: 0.28 }));
    case 'screw': return setBack(new S({ color: '#26272a', metalness: 0.85, roughness: 0.34 }));
    case 'black': return setBack(new S({ color: '#1a1b1d', roughness: 0.5 }));
    case 'battery': return new S({ color: '#b9bec5', metalness: 0.9, roughness: 0.36 });
    case 'brass': return new S({ color: '#c9a04e', metalness: 1, roughness: 0.3 });
    case 'speaker': return new S({ color: '#26282b', roughness: 0.5 });
    case 'rubber': return new S({ color: '#77757c', roughness: 0.62 });
    case 'sd': return patch(new S({ color: '#434449', roughness: 0.42 }), { bump: 0.03, mark: true });          // lighter than the keys: it must read at night
    case 'roller': return setBack(new S({ color: '#3b3d41', roughness: 0.5 }));
    default: return new S({ color: '#808080', roughness: 0.5 });
  }
}

// Colour of a slot in a colourway, in the linear working space.
export function slotColour(cw, slot, out = new THREE.Color()) {
  return out.set(cw[slot]);
}

// A tween between two colourways: the values of every key, lerped in linear space.
export class Palette {
  constructor(name) {
    this.from = {}; this.to = {}; this.now = {};
    for (const k of COLOUR_KEYS) { this.from[k] = new THREE.Color(); this.to[k] = new THREE.Color(); this.now[k] = new THREE.Color(); }
    this.set(name, true);
  }
  set(name, instant = false) {
    const cw = COLOURWAYS[name];
    if (!cw) throw new Error('unknown colourway ' + name);
    this.name = name;
    for (const k of COLOUR_KEYS) { this.from[k].copy(this.now[k]); slotColour(cw, k, this.to[k]); }
    this.smokeFrom = this.smoke ?? cw.smoke; this.smokeTo = cw.smoke;
    this.t = instant ? 1 : 0;
    this.apply();
  }
  step(dt, seconds = 0.6) {
    if (this.t >= 1) return false;
    this.t = Math.min(1, this.t + dt / seconds);
    this.apply();
    return true;
  }
  apply() {
    const e = this.t < 0.5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2;
    for (const k of COLOUR_KEYS) this.now[k].copy(this.from[k]).lerp(this.to[k], e);
    this.smoke = this.smokeFrom + (this.smokeTo - this.smokeFrom) * e;
  }
}

// Shell parameters for a smoke amount 0..1 (0 opaque matte, 1 the frosted sheet of the stills: a sixth of the light is
// scattered in it, the rest goes through and is blurred). inner: the ribs and walls inside, seen through the outer face.
export function applySmoke(mat, s, colour, { rear = false, inner = false } = {}) {
  mat.color.copy(colour);
  if (inner) mat.color.multiplyScalar(1 - 0.45 * s);
  const clear = rear || inner ? 0 : s;
  mat.transmission = 0.79 * clear;
  mat.thickness = 0.0011 * clear;
  mat.ior = 1.5 - 0.22 * clear;
  mat.roughness = 0.56 - (rear || inner ? 0.1 : 0.25) * s;
  mat.specularIntensity = 1 - 0.4 * clear;
}
