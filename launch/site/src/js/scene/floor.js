// The shadow on the floor: what the card takes away from the light that falls on it, for the lamps of light.js. The key is a
// box of 15 cm, the room is light from everywhere; so the shadow has a sharp dark foot at the card and dissolves with the
// distance, to the left and backwards, as in the stills.
//
// How: the card is a convex slab (its outline, with the rounded edges). For each of KEY_N points of the soft box and each
// of ROOM_N directions of the room the slab is laid flat on the floor along the light, all in one draw with additive
// blending: the sum is the share of the light that is missing. This is exact for one convex body, and good for two that
// lie side by side. Where the card stands in the way of the room, the floor sees the card instead: its lit face gives most
// of that light back, in its own colour, so a cream card darkens the floor before it much less than a grey one.
// Drawn again only when a card has moved; while it moves with a quarter of the texels. A card that only floats has two shadows
// (pair), one for a little lower and one for a little higher, drawn once; the floor blends them by its height and turns them
// with it (blend). That is one rectangle and four texture reads for every picture, which a phone can pay.
//
// The floor itself is the page's ground under the transparent canvas: here it is darkened only (black with alpha, a trace
// of the card's colour), by the same curve as the card, so no edge is seen.
import * as THREE from 'three';
import { KEY, roomSamples, curveGLSL, lightGLSL } from './light.js';

const KEY_N = 81, ROOM_N = 96;
const RES = 512;

// ---- the slab: outline of the case with its cut corner, rounded edges at front and back -----------------------------------
// w, h: half width and half height (m); r: corner radius; cut: length of the cut along the upper edge; z0, z1: back and
// front; e0, e1: the rounding there. Triangles with the normal of their face.
export function slab({ w = 0.0446, h = 0.02879, r = 0.006, cut = 0.0111, z0 = -0.0055, z1 = 0.0055, e0 = 0.0016, e1 = 0.0022 } = {}) {
  const outline = (inset) => {
    const W = w - inset, H = h - inset, R = Math.max(0.0004, r - inset), p = [];
    const arc = (cx, cy, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
    arc(W - R, -H + R, -90, 0, 3); arc(W - R, H - R, 0, 90, 3);
    const c = cut + 0.4 * R; arc(-W + c, H - R, 90, 135, 1); arc(-W + R, H - c, 135, 180, 1);
    arc(-W + R, -H + R, 180, 270, 3);
    return p;
  };
  const k = 0.29;                      // two facets for each quarter round
  const rings = [[z0, e0], [z0 + k * e0, k * e0], [z0 + e0, 0], [z1 - e1, 0], [z1 - k * e1, k * e1], [z1, e1]].map(([z, i]) => outline(i).map(([x, y]) => [x, y, z]));
  const pos = [], nor = [], n = rings[0].length;
  const tri = (a, b, c) => {
    const u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => c[i] - a[i]);
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1;
    for (const q of [a, b, c]) { pos.push(...q); nor.push(m[0] / l, m[1] / l, m[2] / l); }
  };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = rings[j][i], b = rings[j][(i + 1) % n], c = rings[j + 1][i], d = rings[j + 1][(i + 1) % n];
    tri(a, b, c); tri(b, d, c);
  }
  const back = rings[0], front = rings[rings.length - 1];
  for (let i = 1; i < n - 1; i++) { tri(back[0], back[i + 1], back[i]); tri(front[0], front[i], front[i + 1]); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor) };
}

export class FloorShadow {
  constructor() {
    const rt = (n) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.maps = () => ({ key: rt(RES), room: rt(RES / 2) });          // the room's part is soft everywhere
    this.now = this.maps();
    this.high = null;                                      // the second shadow of a card that floats, made when one does
    this.rect = new THREE.Vector4(0, 0, 0.1, 0.1);        // centre x, z and half size on the floor (m)
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    // a light per instance: a point of the soft box (w = 1, relative to the foot of the card) or a direction (w = 0)
    const lights = (list) => new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4);
    this.keyLights = lights(boxSamples(KEY_N));
    this.roomLights = lights(roomSamples(ROOM_N));
    this.material = new THREE.ShaderMaterial({
      uniforms: { uRect: { value: this.rect }, uFloor: { value: 0 }, uShare: { value: 1 }, uStretch: { value: new THREE.Vector2() }, uFront: { value: new THREE.Color() }, uRear: { value: new THREE.Color() } },
      // the faces turned away from the light are the ones the floor sees
      vertexShader: `attribute vec4 aLight; uniform vec4 uRect; uniform vec2 uStretch; uniform float uFloor, uShare; uniform vec3 uFront, uRear; varying vec3 vMissing;
        ${lightGLSL('lightOn')}
        void main() {
          vec3 p = (modelMatrix * vec4(position + vec3(0.0, 0.0, position.z > 0.0 ? uStretch.y : uStretch.x), 1.0)).xyz;
          p.y = max(p.y - uFloor, 0.0);
          vec3 l = aLight.w > 0.5 ? aLight.xyz - p : aLight.xyz, n = normalize(mat3(modelMatrix) * normal);
          vMissing = vec3(uShare);
          if (aLight.w < 0.5) vMissing *= clamp(1.0 - (normal.z > 0.3 ? uFront : uRear) * lightOn(n) * 0.30, 0.0, 1.0);
          gl_Position = dot(n, l) < 0.0 ? vec4((p.xz - l.xz * (p.y / l.y) - uRect.xy) / uRect.zw, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: 'varying vec3 vMissing; void main() { gl_FragColor = vec4(vMissing, 1.0); }',
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, transparent: true,
    });
    this.bodies = [];
    // the floor: a rectangle at the height of the floor, below everything
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uKey: { value: this.now.key.texture }, uRoom: { value: this.now.room.texture }, uKeyB: { value: this.now.key.texture }, uRoomB: { value: this.now.room.texture }, uMix: { value: 0 },
        uSpin: { value: new THREE.Vector4(0, 0, 0, 1) }, uShift: { value: 0 }, uRect: { value: this.rect }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uPart: { value: 1 },
        uBody: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uFoot: { value: new THREE.Vector3() } },
      // the farthest thing in the picture, wherever it is: what lies inside the case is drawn some way behind the card (materials.js),
      // in a card that lies down that is below the floor
      vertexShader: 'varying vec2 vQ; void main() { vQ = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
      // ROOM: radiance of the bare floor by the room alone; the key adds as much at the foot, less farther from the lamp
      // uSpin: the middle of the floating card on the floor, sine and cosine of the turn since its shadow was drawn; uShift: its way
      fragmentShader: `varying vec2 vQ; uniform sampler2D uKey, uRoom, uKeyB, uRoomB; uniform vec4 uRect, uSpin; uniform vec3 uTint, uFoot; uniform float uPart, uMix, uShift; uniform mat4 uBody[2];
        vec3 missing(sampler2D a, sampler2D b, vec2 uv) {
          vec3 m = texture2D(a, uv * uPart).rgb;
          if (uMix > 0.0) m = mix(m, texture2D(b, uv * uPart).rgb, uMix);
          return min(m, 1.0);
        }
        ${curveGLSL('floorCurve')}
        vec3 enc(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
        // the line where a card stands: under its rounded edge the floor sees less and less of the room, down to nothing. d: gap
        // between the floor and the case; what is left of the light is 2 d / (d + 0.75 mm), all of it from 0.75 mm on, and what
        // is left is a little warm from the case above
        vec3 foot(vec3 p) {
          vec2 q = abs(p.xy) - vec2(0.0386, 0.02279), w;
          w.x = max(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.006, dot(p.xy - vec2(-0.03351, 0.02879), vec2(-0.70711, 0.70711)));
          w.y = abs(p.z) - 0.0055;
          w += 0.002;
          float d = max(length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - 0.002, 0.0);
          return min(vec3(1.0), 2.0 * d / (d + vec3(0.00067, 0.00075, 0.00083)));
        }
        void main() {
          vec2 uv = vQ * 0.5 + 0.5, q = uRect.xy + vQ * uRect.zw - vec2(${KEY.at[0]}, ${KEY.at[2]});
          vec3 room = vec3(0.464, 0.448, 0.433), key = vec3(0.436, 0.422, 0.407) * pow(${(KEY.at[0] ** 2 + KEY.at[1] ** 2 + KEY.at[2] ** 2).toFixed(4)} / (dot(q, q) + ${(KEY.at[1] ** 2).toFixed(4)}), 1.5);
          vec2 e = smoothstep(vec2(1.0), vec2(0.82), abs(vQ));                 // nothing is left at the rim of the rectangle
          if (uSpin.z != 0.0 || uShift != 0.0) {
            vec2 r = uRect.xy + vQ * uRect.zw - uSpin.xy - vec2(uShift, 0.0);
            uv = (vec2(r.x * uSpin.w - r.y * uSpin.z, r.x * uSpin.z + r.y * uSpin.w) + uSpin.xy - uRect.xy) / uRect.zw * 0.5 + 0.5;
          }
          vec3 lost = (room * missing(uRoom, uRoomB, uv) + key * 0.87 * missing(uKey, uKeyB, uv)) * (e.x * e.y);
          vec3 g = enc(floorCurve(room + key)), s, k;
          vec4 at = vec4(uRect.x + vQ.x * uRect.z, uFoot.z, uRect.y + vQ.y * uRect.w, 1.0);
          vec3 dark = vec3(1.0);
          if (uFoot.x > 0.0) dark = mix(vec3(1.0), foot((uBody[0] * at).xyz), uFoot.x);
          if (uFoot.y > 0.0) dark = min(dark, mix(vec3(1.0), foot((uBody[1] * at).xyz), uFoot.y));
          s = enc(floorCurve((room + key - lost) * dark)); k = s / g;
          float a = 1.0 - min(k.x, min(k.y, k.z));
          gl_FragColor = vec4(max(s - g * (1.0 - a), vec3(0.0)) * uTint, a);   // premultiplied
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      depthWrite: false, toneMapped: false, transparent: true,
    }));
    this.floor.renderOrder = -10;
    this.floor.frustumCulled = false;
    this.object = this.floor;
  }

  // a body that throws a shadow: geometry of slab(), and the object whose matrix places it
  add(geo, follow) {
    const make = (attr) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(geo.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(geo.nor, 3));
      g.setAttribute('aLight', attr);
      g.instanceCount = attr.count;
      const m = new THREE.Mesh(g, this.material.clone());
      m.material.uniforms.uRect.value = this.rect;
      m.material.uniforms.uShare.value = 1 / attr.count;
      m.frustumCulled = false; m.matrixAutoUpdate = false;
      return m;
    };
    const b = { follow, key: make(this.keyLights), room: make(this.roomLights), visible: true, density: 1, clear: 0, stretch: new THREE.Vector2(), front: new THREE.Color(0.5, 0.5, 0.5), rear: new THREE.Color(0.5, 0.5, 0.5), box: new THREE.Box3().setFromArray(geo.pos) };
    this.scene.add(b.key, b.room);
    this.bodies.push(b);
    return b;
  }

  // floor: its height (m); moving: a quick one, drawn into a quarter of the maps
  update(renderer, floor, moving = false) {
    this.place(floor);
    this.frame(floor, 0);
    this.draw(renderer, this.now, moving);
    const u = this.floor.material.uniforms;
    u.uPart.value = moving ? 0.5 : 1; u.uMix.value = 0; u.uShift.value = 0; u.uSpin.value.set(0, 0, 0, 1);
  }

  // two shadows of a floating card, `swell` (m) below and above its place
  pair(renderer, floor, swell) {
    this.high ??= this.maps();
    this.place(floor);
    this.frame(floor, swell);
    for (const [maps, dy] of [[this.now, -swell], [this.high, swell]]) {
      for (const b of this.bodies) for (const m of [b.key, b.room]) m.matrix.elements[13] = m.matrixWorld.elements[13] = b.follow.matrixWorld.elements[13] + dy;
      this.draw(renderer, maps, false);
    }
    const u = this.floor.material.uniforms;
    u.uKeyB.value = this.high.key.texture; u.uRoomB.value = this.high.room.texture;
    u.uPart.value = 1; this.swell = swell;
    this.middle = this.bodies[0].follow.matrixWorld.elements.slice(12, 15);
  }
  // where the card is now: dy above and dx beside the place of its two shadows, turned by `turn` (radians)
  blend(dy, dx, turn) {
    const u = this.floor.material.uniforms;
    u.uMix.value = THREE.MathUtils.clamp(0.5 + dy / (2 * this.swell), 1e-4, 1);
    u.uShift.value = dx; u.uSpin.value.set(this.middle[0], this.middle[2], Math.sin(turn), Math.cos(turn));
    this.bodies.slice(0, 2).forEach((b, i) => u.uBody.value[i].copy(b.follow.matrixWorld).invert());
  }

  // what the bodies look like and where they are
  place(floor) {
    for (const b of this.bodies) {
      if (!b.visible) continue;
      b.follow.updateWorldMatrix(true, false);
      for (const m of [b.key, b.room]) {
        const u = m.material.uniforms;
        m.matrix.copy(b.follow.matrixWorld); m.matrixWorld.copy(m.matrix);
        u.uFloor.value = floor; u.uShare.value = b.density / m.geometry.instanceCount; u.uStretch.value.copy(b.stretch); u.uFront.value.copy(b.front); u.uRear.value.copy(b.rear);
      }
    }
  }
  // the rectangle on the floor: the bodies and their shadow from the middle of the key, with room for the soft end
  frame(floor, swell) {
    const lo = new THREE.Vector2(Infinity, Infinity), hi = new THREE.Vector2(-Infinity, -Infinity), v = new THREE.Vector3();
    for (const b of this.bodies) {
      if (!b.visible) continue;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.box.min.x : b.box.max.x, i & 2 ? b.box.min.y : b.box.max.y, i & 4 ? b.box.min.z + b.stretch.x : b.box.max.z + b.stretch.y).applyMatrix4(b.follow.matrixWorld);
        const y = Math.max(0, v.y + swell - floor), t = y / (KEY.at[1] - y);
        for (const [x, z] of [[v.x, v.z], [v.x - (KEY.at[0] - v.x) * t, v.z - (KEY.at[2] - v.z) * t]]) {
          const s = 0.02 + 0.9 * y;
          lo.x = Math.min(lo.x, x - s); hi.x = Math.max(hi.x, x + s); lo.y = Math.min(lo.y, z - s); hi.y = Math.max(hi.y, z + s);
        }
      }
    }
    if (!isFinite(lo.x)) return;
    this.rect.set((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (hi.x - lo.x) / 2, (hi.y - lo.y) / 2);
    const u = this.floor.material.uniforms, foot = this.bodies.map((b) => (b.visible && !b.stretch.x && !b.stretch.y ? 1 - b.clear : 0));
    this.bodies.slice(0, 2).forEach((b, i) => u.uBody.value[i].copy(b.follow.matrixWorld).invert());
    u.uFoot.value.set(foot[0] ?? 0, foot[1] ?? 0, floor);
    this.floor.position.set(this.rect.x, floor, this.rect.y);
    this.floor.scale.set(this.rect.z, 1, this.rect.w);
    this.floor.updateMatrixWorld();
  }
  draw(renderer, maps, moving) {
    const rt = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
    renderer.setClearColor(0x000000, 0); renderer.autoClear = true;
    for (const [target, on, off] of [[maps.key, 'key', 'room'], [maps.room, 'room', 'key']]) {
      for (const b of this.bodies) { b[on].visible = b.visible; b[off].visible = false; }
      const n = moving ? target.width / 2 : target.width;
      target.viewport.set(0, 0, n, n);
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
    }
    renderer.setRenderTarget(rt); renderer.setClearColor(clear, alpha); renderer.autoClear = auto;
  }

  // the colour of the page's ground (sRGB, 0..1): the light the card throws back is only as bright as the ground makes it
  tint(srgb) { this.floor.material.uniforms.uTint.value.set(...srgb.map((v, i) => Math.min(1, v / [0.835, 0.82, 0.808][i]))); }

  dispose() {
    for (const m of [this.now, this.high]) { m?.key.dispose(); m?.room.dispose(); }
    this.floor.geometry.dispose(); this.floor.material.dispose(); this.material.dispose();
    for (const b of this.bodies) for (const m of [b.key, b.room]) { m.geometry.dispose(); m.material.dispose(); }
    this.floor.removeFromParent();
  }
}

// points of the soft box, relative to the foot of the card: the box looks at the foot
function boxSamples(n) {
  const at = new THREE.Vector3(...KEY.at), dir = at.clone().normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), y = dir.clone().cross(x);
  const k = Math.round(Math.sqrt(n)), out = [];
  for (let i = 0; i < n; i++) {
    // a grid, each row and column shifted: no two points stand in one line with an edge of the card
    const r = Math.floor(i / k), u = ((i % k) + (r * 0.618034) % 1) / k, w = (r + ((i % k) * 0.754878) % 1) / k;
    const p = at.clone().addScaledVector(x, (u - 0.5) * KEY.size).addScaledVector(y, (w - 0.5) * KEY.size);
    out.push([p.x, p.y, p.z, 1]);
  }
  return out;
}
