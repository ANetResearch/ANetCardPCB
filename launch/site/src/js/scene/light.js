// The studio light of the four colour stills (launch/studio/blender/colour_stills.py, light()), rebuilt for the page, so
// that the live card and the stills stand in the same room:
//
//   key       the soft box of 15 x 15 cm at the upper right in front (0.36, 0.34, 0.30 m from the foot of the card): a spot
//             light with a shadow map; its shadows are softened by the size of the box
//   room      everything else (fill, top light, the lit sweep behind and under the card, all bounces): a panorama of
//             48 x 24 cells rendered with Cycles from the place of the card (tools/studio_light.py), without the key.
//             Reflections read it from a prefiltered cube map, diffuse light from nine numbers computed out of it
//   curve     the tone curve of the stills, AgX with the look "High Contrast", as a closed formula: fitted to Blender's own
//             colour configuration, mean error 0.14 of 255 on the colours of the card (tools/studio_light.py -- curve)
//
// Units: metres; x to the right, y up, z to the camera. Radiance is the scene's own; exposure 1.
import * as THREE from 'three';

// ---- the room -----------------------------------------------------------------------------------------------------------
// Rows from the zenith down, columns once around, the middle one straight behind the card. Byte = 255 sqrt(radiance / 2.56).
const TW = 48, TH = 24, TMAX = 2.56;
const TABLE = 'WVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXcnFwm5qatLSzxMPDzs3N1NPT19bW19bW1dTUz8/OxsXFuLe3oaCgenl5WllYWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVdWhIOC09LS8fDv9PPy8/Ly8/Lx8/Lx8/Ly8/Ly9PPy9PPz9fT09vX19vX19vX19PTz3t3dmJeXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVdWVVNRjYuK8O7t9PLy9PPy9fPy9fTz9fPy8/Lx7+3s6+no6ujn7ezr8fDv8/Lx9fTz9vX19vX19vX19fX0rKurWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVdWU1BOUU1LYl5clpOSzszL9PLx7evqxsPCnpuZfHh1Z2JfXllWW1ZTXlpXb2xqj42MuLa14+Li9fT02NfXoaGgbm1sWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXVVJRUU5LVFBNVlJPWlZSXllVhIB9b2pnZmBcaGJeaGJeZ2FdZF5aYFtXW1ZTVlFOU09MUk5LV1NRf318W1lZWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXU1BOUk5MVVFOWlVSX1pWaGNfeXNuiYN9lo+JnpaRoJmTnpaRlY6IhX96cGplXllVVlFOUk5LUU1LUk9NWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXZWRjbm1scXBvcnFwcnBvb25tamloWVhXWVhXWVhXWVhXWVhXU1BOVFBNWFNQXllVdG5plo+Jr6ehvrWvxr23y8K7zsW+z8a/zsW+x7+4s6ulhH55XFdTVE9MUU1KUk9NWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXbWxreXd3eXd3eXd3eXd3eXd3dXRzWVhXWVhXWVhXWVhXWVhXU1BOVVBNWlVSaWRgjIaBq6OdvbWux764zcS90Ma/0sjB0snC0snCzsW+wrmzoZqUbGdiVVFNUk1LUk9NWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXaGdmeXd3eXd3eXd3eXd3eXd3cW9vWVhXWVhXWVhXWVhXWVhXU1BOVVBNXVhUdG5pk4yHrKSeu7Otxby1ysG6zcS9zsW+zcS9ysG6xLu0uK+pnpaRdnBsWVRRUUxJUU5MWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXZGNieXd3eXd3eXd3eXd3eXd3bWtrWVhXWVhXWVhXWVhXWVhXU1BNVVBNYVxYenRwmJGMr6ehvrWvx764zMO8zsW/z8a/zsW+y8K7w7q0tq6nnpeRe3VwXFdUUExJUU5LWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXX15deHZ2eHZ1eHZ1eHZ1eHZ2aGZmWVhXWVhXWVhXWVhXWVdWUk9MWFRRbGZjh4B8oJiTsamjvLOtwrmzxr22x764yL+4x764xLu0vravtKympJyWiYJ9aGNfU09MUExKWFdWWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXWVhXgHp1fHdyeXRvd3JudXBsdG5qcWxocGtnbmlmbWhkbGdjbGdjbGdjbGdjbmlkdnBsgnx3j4iCmpKNo5uWqqGcrqWfsKiis6qks6qksqmjr6egrKSdp5+Yn5eRlY6IjIR/hH13g313h4B7jYaAk4yFmZKLoZmSqKCYraWdrqaeqqKbo5yUnJSOk4yGjIWAhX96n5eQm5ONmJCKlY2HkouFkImDjYeBjIWAioN+iYJ9iIF8iIF8iIF8h4F7iIF8iYJ8ioN9i4R+joeBkIiDkouFlY2Hlo6Il5CKmJCKmZGLmpKMmpKMm5ONnJSOnZWOnpaQoJiRo5uUp56XqqGarqWesqqit6+nvLSrwLevwLivvrWsuLCosqqiraWdqKCYo5uUnpeQnZWOm5ONmZGLmJCKlo+IlI2Hk4yGkouFkYqEkImDkIiDj4iCj4iCj4iCkImDkImDkYqEkouFk4yGlY2Hlo+Jl4+JmZGLmZKLmpKMm5ONnJSNnZWOnZWPnpeQoJiRoJmSopqTpJyVpp6XqKCZq6Obrqaesamhs6ujs6ujsamhrqaeqqKbp5+YpJyVoZmSn5eQnZWPm5SNmpOMmZKLmJGKl5CJlo+Ilo6IlI2HlI2Gk4yGk4yGk4yGk4yGk4yGlIyGlI2HlY6Hlo+Il4+JmJCKmZGLmZKLm5ONm5ONnJSOnZWOnZWPnZaPnpaQn5eQoZmSoZmTopqTpJyVpZ2Wp5+YqaGaq6OcraWdrKSdq6OcqaGapp6XpJyVopqToJiRnpaQnZWPnJSOm5ONmpOMmZKLmZGLmJCKl4+Jl4+Jlo+Jlo+IlY6IlY6Ilo6Ilo6Ilo6Ilo6Il4+Jl5CJmJGLmZGLmZGLmpOMmpOMm5ONnJSOnZWOnZWPnZWPn5eQn5eQoJiRoJiRopqTopqUo5uUpJyVpp6XqKCZqaGaqKCZqKCZpp6XpJyVo5uUoZmToJiRnZaPnZWPnZWOnJSNm5ONmpOMmZGLmZGLmZGLmJGKmJCKl5CJl4+JmJCKl5CJl5CJl5CKmJGKmJGKmJGKmZGLmpKMmpKMmpKMm5ONm5SNnJSOnJSOnJSOnpaPnpaPnpaPn5eQn5iRoZmSoZmTopqTo5uUpJyVpZ2WpZ2WpZ2WpJyWo5uUo5uUoZqToJmSn5eQnZaPnZWPnJSOnJSOm5SNmpOMmpOMmpKMmZKLmZGLmJGKmJGKmJCKmJGKmJCKmZGLmZGLmJGLmZGLmZGLmpKMmpKMmpOMm5ONm5ONm5SNnJSOnZWPnZWOnZaPnpaPnpaPn5eQn5eRoJiSoZmSoZmSopqTo5uUo5uUo5uUo5uUo5uUopqToZmToJiRn5eQn5eQnpaPnZWPnZWOnJSOm5SNm5ONm5OMmpKMmpKMmpOMmpKMmZKLmZKLmZKLmZKLmZGLmZKLmpKMmZKLmpKMmpOMmpOMm5ONm5ONnJSOnJSNnJWOnJWOnZWPnZWPnZaPnpaPn5eQn5eRn5iRoJiRoJiRoJmSoZmSoZmToZmToZqToZmSoZmSoJiRn5iRn5eQnpeQnpaPnZWPnJWOnJSOnJSNm5SNm5ONmpOMmpOMmpOMm5OMmpOMm5ONmpKMmpOMmpKMmpOMmpOMmpOMmpOMm5ONm5ONnJSNm5SNnJSOnJSNnZWOnJWOnZWPnZaPnpaPnpaPnpaPnpeQn5eQn5eRn5eRoJiRoJiRoJiRoJiRoJiRn5iRoJiRn5eRn5eQnpaQnpaPnZaPnpaPnZWPnZWOnZWOnJSOnJSOnJSNm5SNnJSNm5SNm5OMm5ONm5ONm5ONm5ONm5ONm5ONm5OMm5SNm5ONm5SNnJSOnJSNnJSOnJSOnJSOnZWOnZWOnZWPnpaPnpaPnpaPnpaQn5eQnpeQn5eQn5eQnpeQn5eQn5eRn5eQnpaQn5eQnpeQnpaQnpaPnpaPnZWPnZWPnZWOnJSOnZWOnJWOnJSOnJSOnJSNnJSOnJSNnJSNnJSNm5SNm5SNnJSNnJSNnJSNm5SNm5SNnJSOnJSOnJWOnJSOnJSNnJSOnJWOnJWOnZWOnZWPnZWOnZaPnZaPnZWPnpaPnpaPnpaPnpaPnZaPn5eQnpaPnpaPnpaPnpaPnpaPnpaPnpaPnZaPnZWOnZWPnZWPnZWOnZWOnZWOnZWOnZWOnZWOnJWOnZWOnZWOnJWOnZWOnJSOnJSOnJSOnJWOnJSOnJWOnZWPnZWOnJWOnJWOnJSOnZWPnZWOnZWOnZWOnZWOnZWOnZWOnZWOnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWPnZWOnZWO';
const cells = Uint8Array.from(atob(TABLE), (c) => c.charCodeAt(0));
const radiance = (i, k) => (cells[i * 3 + k] / 255) ** 2 * TMAX;

// Diffuse light of the room for a normal n: the first nine spherical harmonics of the table, folded into a polynomial
// (Ramamoorthi and Hanrahan 2001). Exact for light as soft as this, and cheaper than a texture.
const SH = (() => {
  const L = Array.from({ length: 9 }, () => [0, 0, 0]);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const v = (0.5 - (y + 0.5) / TH) * Math.PI, u = ((x + 0.5) / TW - 0.5) * 2 * Math.PI;
    const n = [Math.cos(v) * Math.sin(u), Math.sin(v), -Math.cos(v) * Math.cos(u)];
    const w = Math.cos(v) * (Math.PI / TH) * (2 * Math.PI / TW);
    const b = [0.282095, 0.488603 * n[1], 0.488603 * n[2], 0.488603 * n[0], 1.092548 * n[0] * n[1], 1.092548 * n[1] * n[2],
      0.315392 * (3 * n[2] * n[2] - 1), 1.092548 * n[0] * n[2], 0.546274 * (n[0] * n[0] - n[1] * n[1])];
    for (let j = 0; j < 9; j++) for (let k = 0; k < 3; k++) L[j][k] += radiance(y * TW + x, k) * b[j] * w;
  }
  // convolution with the cosine lobe: pi, 2 pi / 3, pi / 4
  const A = [Math.PI, 2.094395, 2.094395, 2.094395, 0.785398, 0.785398, 0.785398, 0.785398, 0.785398];
  const c = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274];
  return L.map((v, j) => v.map((x) => x * A[j] * c[j]));
})();
// Directions of the room's light on the floor, all of the same weight: n of them, taken from the table by how much light
// comes from where (upper half, times the cosine to the floor). For the soft part of the shadow on the floor.
export function roomSamples(n) {
  const w = [], half = TH / 2;
  let sum = 0;
  for (let x = 0; x < TW; x++) for (let y = 0; y < half; y++) {
    const i = (x % 2 ? half - 1 - y : y) * TW + x, v = (0.5 - (Math.floor(i / TW) + 0.5) / TH) * Math.PI;
    sum += (0.2126 * radiance(i, 0) + 0.7152 * radiance(i, 1) + 0.0722 * radiance(i, 2)) * Math.sin(v) * Math.cos(v);
    w.push([i, sum]);
  }
  const out = [];
  for (let j = 0, k = 0; j < n; j++) {
    while (w[k][1] < sum * (j + 0.5) / n) k++;
    const i = w[k][0], v = (0.5 - (Math.floor(i / TW) + 0.5) / TH) * Math.PI, u = (((i % TW) + 0.5) / TW - 0.5) * 2 * Math.PI;
    out.push([Math.cos(v) * Math.sin(u), Math.max(0.06, Math.sin(v)), -Math.cos(v) * Math.cos(u), 0]);
  }
  return out;
}
const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;
// the same nine numbers as a GLSL expression for the normal n (world)
const irradiance = `max( ${vec3(SH[0])} + ${vec3(SH[1])} * n.y + ${vec3(SH[2])} * n.z + ${vec3(SH[3])} * n.x
		+ ${vec3(SH[4])} * ( n.x * n.y ) + ${vec3(SH[5])} * ( n.y * n.z ) + ${vec3(SH[6])} * ( 3.0 * n.z * n.z - 1.0 )
		+ ${vec3(SH[7])} * ( n.x * n.z ) + ${vec3(SH[8])} * ( n.x * n.x - n.y * n.y ), vec3( 0.0 ) )`;

// ---- the curve ----------------------------------------------------------------------------------------------------------
// Inset of the primaries, contrast 1.4 in stops about middle grey, one sigmoid per channel, outset. Linear in, linear out
// (the renderer encodes to sRGB afterwards).
const M1 = [[0.5219, 0.3668, 0.1113], [0.1525, 0.7996, 0.0479], [0.0812, 0.2257, 0.6931]];
const M2 = [[1.9722, -0.6832, -0.2890], [-0.3212, 1.1650, 0.1562], [-0.1272, -0.2813, 1.4085]];
const Q = { mid: 0.4585, slope: 0.1473, up: 1.6025, upk: 0.6022, dn: 1.5235, dnk: 0.8143 };
const mat3 = (m) => `mat3(${[0, 1, 2].flatMap((c) => m.map((r) => r[c].toFixed(4))).join(', ')})`;     // GLSL: by columns
const mul = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const encode = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

// the same curve for numbers: scene radiance -> sRGB 0..1
export function curve(rgb) {
  const y = mul(M1, rgb).map((c) => {
    const x = Math.log2(Math.max(c, 1e-6) / 0.18) * 1.4;
    const s = x > 0 ? Q.slope * x / (1 - Q.mid) : Q.slope * -x / Q.mid;
    const r = x > 0 ? Q.mid + (1 - Q.mid) * s / (1 + Q.upk * s ** Q.up) ** (1 / Q.up) : Q.mid - Q.mid * s / (1 + Q.dnk * s ** Q.dn) ** (1 / Q.dn);
    return Math.max(r, 0) ** 2.2;
  });
  return mul(M2, y).map((c) => encode(Math.min(1, Math.max(0, c))));
}

// and back, for greys and what is near them: the radiance that the curve turns into this colour (0..1, sRGB)
export function uncurve(srgb) {
  return srgb.map((v) => {
    let a = 0, b = 16;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (curve([m, m, m])[0] < v) a = m; else b = m; }
    return (a + b) / 2;
  });
}

export const curveGLSL = (name, exposure = '') => `vec3 ${name}( vec3 color ) {
	color = ${mat3(M1)} * ( color${exposure} );
	vec3 x = log2( max( color, vec3( 1e-6 ) ) / 0.18 ) * 1.4;
	vec3 u = max( x, vec3( 0.0 ) ) * ${(Q.slope / (1 - Q.mid)).toFixed(5)}, d = max( - x, vec3( 0.0 ) ) * ${(Q.slope / Q.mid).toFixed(5)};
	u *= pow( 1.0 + ${Q.upk} * pow( u, vec3( ${Q.up} ) ), vec3( ${(-1 / Q.up).toFixed(5)} ) );
	d *= pow( 1.0 + ${Q.dnk} * pow( d, vec3( ${Q.dn} ) ), vec3( ${(-1 / Q.dn).toFixed(5)} ) );
	vec3 y = ${Q.mid} + ${(1 - Q.mid).toFixed(4)} * u - ${Q.mid} * d;
	return clamp( ${mat3(M2)} * pow( max( y, vec3( 0.0 ) ), vec3( 2.2 ) ), 0.0, 1.0 );
}`;

// ---- the shader chunks of three.js that carry it ------------------------------------------------------------------------
// The chunks are resolved when a program is made, so replacing them here reaches every material of the scene.
const chunk = (name, from, to) => {
  const s = THREE.ShaderChunk[name], r = s.replace(from, () => to);
  if (r === s) throw new Error(`three.js has changed: ${name}`);
  THREE.ShaderChunk[name] = r;
};
chunk('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', curveGLSL('CustomToneMapping', ' * toneMappingExposure'));
chunk('envmap_physical_pars_fragment', /vec4 envMapColor = textureLod\( envMap, envMapRotation \* worldNormal, ENVMAP_MAX_LOD \);\s*return PI \* envMapColor\.rgb \* envMapIntensity;/, `vec3 n = worldNormal;
	return ${irradiance} * envMapIntensity;`);
// shadows of the key: 16 filtered samples on a disc instead of 5
chunk('shadowmap_pars_fragment', /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = 0.0;
	for ( int i = 0; i < 16; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 16, phi ) * radius, shadowCoord.z ) );
	shadow *= 0.0625;`);

// ---- the lamps ----------------------------------------------------------------------------------------------------------
// key.at: from the foot of the card; key.e: the irradiance it gives a face at the middle of the standing card that looks at it
export const KEY = { at: [0.36, 0.34, 0.30], size: 0.15, e: [3.37, 3.22, 2.99], d: 0.5627 };
// light on a face near the foot of the card, room and key together, for the normal n (world)
export const lightGLSL = (name) => `vec3 ${name}( vec3 n ) {
	return ${irradiance} + ${vec3(KEY.e)} * max( dot( n, ${vec3(KEY.at.map((v) => v / Math.hypot(...KEY.at)))} ), 0.0 );
}`;

export class StudioLight {
  constructor(renderer, scene) {
    this.scene = scene;
    // reflections: the table on a sphere, filtered once
    const g = new THREE.SphereGeometry(1, TW * 2, TH * 2), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = (Math.atan2(p.getX(i), -p.getZ(i)) / (2 * Math.PI) + 0.5) * TW - 0.5, v = (0.5 - Math.asin(THREE.MathUtils.clamp(p.getY(i), -1, 1)) / Math.PI) * TH - 0.5;
      const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const at = (x, y, k) => radiance(Math.min(TH - 1, Math.max(0, y)) * TW + ((x % TW) + TW) % TW, k);
      for (let k = 0; k < 3; k++) col[i * 3 + k] = (at(x0, y0, k) * (1 - fx) + at(x0 + 1, y0, k) * fx) * (1 - fy) + (at(x0, y0 + 1, k) * (1 - fx) + at(x0 + 1, y0 + 1, k) * fx) * fy;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false });
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(g, m));
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.target = pmrem.fromScene(room, 0, 0.1, 10);
    pmrem.dispose(); g.dispose(); m.dispose();
    scene.environment = this.target.texture;

    const e = Math.max(...KEY.e);
    this.key = new THREE.SpotLight(new THREE.Color(...KEY.e.map((v) => v / e)), 1, 0, 0.2, 0, 2);
    this.power = e * KEY.d ** 2;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    // as three.js makes it (WebGLShadowMap, PCF), but with one channel of colour that nobody reads instead of four: 3 MB less
    const map = this.key.shadow.map = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RedFormat, generateMipmaps: false });
    const depth = map.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.key.shadow.bias = -0.0002;
    this.key.shadow.normalBias = 0.00012;
    scene.add(this.key, this.key.target);
    this.strength(1, 1);
  }

  strength(room, key) {
    this.scene.environmentIntensity = room;
    this.key.intensity = this.power * key;
  }

  // floor: height of the floor (m); box: what stands on it. The cone and the shadow map take in just that.
  aim(floor, box, soft = 0.0019) {
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    this.key.position.set(KEY.at[0], floor + KEY.at[1], KEY.at[2]);
    this.key.target.position.copy(c);
    this.key.target.updateMatrixWorld();
    this.key.updateMatrixWorld();
    const d = this.key.position.distanceTo(c);
    this.key.angle = Math.min(0.6, Math.asin(Math.min(0.9, r / d)) * 1.03);
    const cam = this.key.shadow.camera;
    cam.near = Math.max(0.02, d - r * 1.05); cam.far = d + r * 1.05;
    // the soft edge in texels: a lip of `soft` metres above the face it falls on, lit by a box of KEY.size at distance d
    const texel = 2 * d * Math.tan(this.key.angle) / this.key.shadow.mapSize.x;
    this.key.shadow.radius = Math.max(1, KEY.size * soft / d / 2 / texel);
    cam.updateProjectionMatrix();
  }

  // A card that only floats keeps its own shadows: the map stays as it was drawn (keep) and goes along with the card (carry): a
  // point of the card is looked up where it was at that time. The lamp is far enough away for a degree and a millimetre.
  keep(world) { (this.base ??= new THREE.Matrix4()).copy(this.key.shadow.matrix); (this.at ??= new THREE.Matrix4()).copy(world); }
  carry(world) { if (this.base) this.key.shadow.matrix.copy(world).invert().premultiply(this.at).premultiply(this.base); }

  dispose() { this.target.dispose(); this.key.shadow.map?.depthTexture?.dispose(); this.key.shadow.map?.dispose(); this.key.dispose(); }
}
