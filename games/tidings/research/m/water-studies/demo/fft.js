// The spectral sea: JONSWAP wind sea and swell, four tiles of 256 x 256 waves, inverse transform in fragment shaders (radix 4). From our water prototype; tile sizes are those of the game.
export const N = 256, LL = [733, 127, 23, 4.3]
const TAU = Math.PI * 2, G9 = 9.81, ST = 7.3e-5, CUT = [1e-4, (TAU * 5.3) / LL[1], (TAU * 5.3) / LL[2], (TAU * 5.3) / LL[3], 1e4], NW = N * 4
export const omega = (k) => Math.sqrt(G9 * k + ST * k ** 3)
export const jonswap = (w, Hs, Tp, gam) => { const wp = TAU / Tp, s = w <= wp ? .07 : .09, r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp)), q = (wp / w) ** 4; return ((.3125 * Hs * Hs * q) / w) * Math.exp(-1.25 * q) * (1 - .287 * Math.log(gam)) * gam ** r }
const sn = new Map(), spread = (th, s) => { let n = sn.get(s); if (n === undefined) { let a = 0; for (let i = 0; i < 720; i++) a += Math.abs(Math.cos(((i / 720) * TAU - Math.PI) / 2)) ** (2 * s); sn.set(s, (n = 720 / (a * TAU))) } return n * Math.abs(Math.cos(th / 2)) ** (2 * s) }
const sech2 = (th, r) => { const b = r < .95 ? 2.61 * Math.max(r, .56) ** 1.3 : r < 1.6 ? 2.28 * r ** -1.3 : 10 ** (-.4 + .8393 * Math.exp(-.567 * Math.log(r * r))), x = Math.cosh(Math.min(20, b * Math.abs(Math.atan2(Math.sin(th), Math.cos(th))))); return b / (2 * Math.tanh(b * Math.PI)) / (x * x) }
const spectrum = (sea) => (kx, kz) => {
  const k = Math.hypot(kx, kz), w = omega(k), th = Math.atan2(kz, kx), dw = (G9 + 3 * ST * k * k) / (2 * w); let s = 0
  for (const q of sea.seas) s += jonswap(w, q.Hs, q.Tp, q.gam) * (q.s ? spread(th - q.dir, q.s) : sech2(th - q.dir, (w * q.Tp) / TAU))
  const c = k / 330 - 1, cap = k > 25 ? (sea.cap * Math.exp(-.3 * c * c) * .5 * (1 + .75 * Math.cos(th - sea.seas[0].dir))) / k ** 4 / TAU : 0
  return ((s * dw) / k + cap) * Math.exp(-k * k * 1.2e-5)
}
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
function bake(sea, seed) {
  const S = spectrum(sea), h = new Float32Array(NW * N * 4), R = rng(seed), amp = new Float32Array(N * N), g = new Float32Array(N * N * 2)
  for (let c = 0; c < 4; c++) { const dk = TAU / LL[c]
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const nx = x < N / 2 ? x : x - N, nz = y < N / 2 ? y : y - N, kx = nx * dk, kz = nz * dk, k = Math.hypot(kx, kz), i = y * N + x, a = Math.sqrt(-2 * Math.log(Math.max(R(), 1e-9))), b = TAU * R(); g[i * 2] = a * Math.cos(b); g[i * 2 + 1] = a * Math.sin(b); amp[i] = k > CUT[c] && k <= CUT[c + 1] && nx !== -N / 2 && nz !== -N / 2 ? Math.sqrt(S(kx, kz) / 2) * dk : 0 }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, m = ((N - y) % N) * N + ((N - x) % N), o = (y * NW + c * N + x) * 4, q = Math.SQRT1_2; h[o] = g[i * 2] * amp[i] * q; h[o + 1] = g[i * 2 + 1] * amp[i] * q; h[o + 2] = g[m * 2] * amp[m] * q; h[o + 3] = -g[m * 2 + 1] * amp[m] * q } }
  return h
}
const CX = 'vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 I(vec2 a){ return vec2(-a.y,a.x); }'
export const LG = `const float LL[4]=float[4](${LL.map((x) => x.toFixed(4)).join(',')});\n`
export const STOCKHAM = CX + `uniform sampler2D t0,t1; uniform int uNs,uDir; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy),b=ivec2(px.x/${N}*${N},0),p=px-b; int i=uDir==0?p.x:p.y,sp=uNs*4,k=i%sp,j=(i/sp)*uNs+k%uNs; float a=6.283185307*float(k)/float(sp); vec2 w=vec2(cos(a),sin(a)),u=vec2(1.,0.); o0=o1=vec4(0.);
  for(int m=0;m<4;m++){ ivec2 q=b+(uDir==0?ivec2(j+m*${N / 4},p.y):ivec2(p.x,j+m*${N / 4})); vec4 x=texelFetch(t0,q,0),y=texelFetch(t1,q,0); o0+=vec4(cm(x.xy,u),cm(x.zw,u)); o1+=vec4(cm(y.xy,u),cm(y.zw,u)); u=cm(u,w); } }`
export const transform = (G, P, a, b) => { for (let d = 0; d < 2; d++) for (let s = 1; s < N; s *= 4) { G.pass(P, { t0: a.texs[0], t1: a.texs[1], uNs: s, uDir: d }, b); [a, b] = [b, a] } return a }
export class Fft {
  constructor(G) {
    this.G = G; const o = { linear: false, count: 2, format: 'rgba32f' }; this.h0 = G.texture(NW, N, { format: 'rgba32f', linear: false }); this.a = G.rt(NW, N, o); this.b = G.rt(NW, N, o)
    const arr = { layers: 4, wrap: 'repeat', mips: true }; this.disp = G.texture(N, N, arr); this.deriv = G.texture(N, N, arr); this.out = [0, 1, 2, 3].map((l) => G.target(N, N, [this.disp, this.deriv], l))
    this.pTurn = G.program(null, CX + LG + `uniform sampler2D tH; uniform float uT,uChop; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int c=p.x/${N}; ivec2 q=ivec2(p.x%${N},p.y),n=ivec2(q.x<${N / 2}?q.x:q.x-${N},q.y<${N / 2}?q.y:q.y-${N}); vec2 k=vec2(n)*6.283185307/LL[c]; float kl=length(k); if(kl<1e-6){ a=b=vec4(0.); return; }
  float w=sqrt(9.81*kl+7.3e-5*kl*kl*kl); vec4 H=texelFetch(tH,p,0); vec2 e=vec2(cos(w*uT),sin(w*uT)),h=cm(H.xy,vec2(e.x,-e.y))+cm(H.zw,e),ih=I(h),u=k/kl;
  vec2 Dx=ih*u.x*uChop,Dz=ih*u.y*uChop,Sx=ih*k.x,Sz=ih*k.y,xx=-h*k.x*u.x*uChop,zz=-h*k.y*u.y*uChop,xz=-h*k.x*u.y*uChop; a=vec4(Dx+I(Dz),h+I(xz)); b=vec4(Sx+I(Sz),xx+I(zz)); }`, 'turn')
    this.pFft = G.program(null, STOCKHAM, 'fft')
    this.pOut = G.program(null, `uniform sampler2D t0,t1; uniform int uC; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(uC*${N},0); vec4 x=texelFetch(t0,p,0); a=vec4(x.x,x.z,x.y,x.w); b=texelFetch(t1,p,0); }`, 'out')
  }
  sea(s) { this.chop = s.chop; this.h0.put(bake(s, 11)) }
  update(t) { const { G } = this; G.pass(this.pTurn, { tH: this.h0, uT: t, uChop: this.chop }, this.a); const a = transform(G, this.pFft, this.a, this.b); for (let c = 0; c < 4; c++) G.pass(this.pOut, { t0: a.texs[0], t1: a.texs[1], uC: c }, this.out[c]); this.disp.mip(); this.deriv.mip() }
}
