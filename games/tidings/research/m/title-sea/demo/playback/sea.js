// The sea of Tidings, seen from above. A nonlinear wave field, the turbulence under its breaking crests and tens of millions of
// foam and bubble particles were computed beforehand (b_sim/); this file plays them back and computes all light live.
// Own code. Positions in metres, x to the right, y up the screen.
const TAU = Math.PI * 2, HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n'
const VS = HEAD + 'out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;gl_Position=vec4(p*2.-1.,0.,1.);}'
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/* ---------- a very small WebGL2 layer ---------- */
class GL {
  constructor(canvas) {
    const g = (this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })); if (!g) throw Error('WebGL2 is not available')
    if (!g.getExtension('EXT_color_buffer_float')) g.getExtension('EXT_color_buffer_half_float'); g.getExtension('OES_texture_float_linear'); this.ani = g.getExtension('EXT_texture_filter_anisotropic'); this.q = g.getExtension('EXT_disjoint_timer_query_webgl2'); this.vao = g.createVertexArray(); g.bindVertexArray(this.vao); this.bin = []
  }
  tex(w, h, { f = 'rgba16f', data = null, mips = false, linear = true, wrap = true, ani = 0, src = null } = {}) {
    const g = this.g, F = { rgba16f: [g.RGBA16F, g.RGBA, g.HALF_FLOAT], rgba32f: [g.RGBA32F, g.RGBA, g.FLOAT], r8: [g.R8, g.RED, g.UNSIGNED_BYTE], rg8: [g.RG8, g.RG, g.UNSIGNED_BYTE], rgba8: [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], srgb8: [g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE] }[f], t = g.createTexture(), W = wrap ? g.REPEAT : g.CLAMP_TO_EDGE
    g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, F[0], w, h); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, W); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, W); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, linear ? g.LINEAR : g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : linear ? g.LINEAR : g.NEAREST); if (ani && this.ani) g.texParameterf(g.TEXTURE_2D, this.ani.TEXTURE_MAX_ANISOTROPY_EXT, ani)
    const o = { t, w, h, F, put: (d) => { g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, w, h, F[1], d instanceof Float32Array ? g.FLOAT : F[2], d) }, mip: () => { g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D) } }
    if (src) { g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, F[1], F[2], src) } else if (data) o.put(data); if (mips && (src || data)) o.mip(); this.bin.push(() => g.deleteTexture(t)); return o
  }
  rt(...tx) { const g = this.g, f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); tx.forEach((t, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t.t, 0)); g.drawBuffers(tx.map((_, i) => g.COLOR_ATTACHMENT0 + i)); this.bin.push(() => g.deleteFramebuffer(f)); return { f, tx, w: tx[0].w, h: tx[0].h } }
  prog(fs) {
    const g = this.g, p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, HEAD + fs]]) { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); p['s' + k] = x }
    g.linkProgram(p); let U = null
    const init = () => { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error((g.getShaderInfoLog(p['s' + g.FRAGMENT_SHADER]) || g.getProgramInfoLog(p)) + ''); U = {}; let unit = 0; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(p, i), k = a.name.replace('[0]', ''); U[k] = { l: g.getUniformLocation(p, a.name), y: a.type, u: a.type === g.SAMPLER_2D ? unit++ : 0 } } }
    this.bin.push(() => g.deleteProgram(p))
    return (u, to, w, h) => { if (!U) init(); g.useProgram(p); for (const k in U) { const { l, y, u: n } = U[k], x = u[k]; if (x === undefined) continue; if (y === g.SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, x.t); g.uniform1i(l, n) } else if (y === g.FLOAT) typeof x === 'number' ? g.uniform1f(l, x) : g.uniform1fv(l, x); else if (y === g.INT) g.uniform1i(l, x); else if (y === g.FLOAT_VEC2) g.uniform2fv(l, x); else if (y === g.FLOAT_VEC3) g.uniform3fv(l, x); else if (y === g.FLOAT_VEC4) g.uniform4fv(l, x) } g.bindFramebuffer(g.FRAMEBUFFER, to ? to.f : null); g.viewport(0, 0, w ?? to.w, h ?? to.h); g.drawArrays(g.TRIANGLES, 0, 3) }
  }
  points(vs, fs) { // additive points into a target
    const g = this.g, p = g.createProgram(), sh = (k, x) => { const o = g.createShader(k); g.shaderSource(o, HEAD + x); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); g.attachShader(p, o) }; sh(g.VERTEX_SHADER, vs); sh(g.FRAGMENT_SHADER, fs); g.linkProgram(p); const U = {}; this.bin.push(() => g.deleteProgram(p)); const L = (k) => (U[k] ??= g.getUniformLocation(p, k))
    return (tex, u, to, n) => { g.useProgram(p); tex.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t.t); g.uniform1i(L('t' + i), i) }); for (const k in u) { const x = u[k]; typeof x === 'number' ? g.uniform1f(L(k), x) : x.length === 2 ? g.uniform2fv(L(k), x) : g.uniform4fv(L(k), x) } g.bindFramebuffer(g.FRAMEBUFFER, to.f); g.viewport(0, 0, to.w, to.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.drawArrays(g.POINTS, 0, n); g.disable(g.BLEND) }
  }
  dispose() { this.bin.forEach((f) => f()) }
}
const FFT = (maxR) => `vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
uniform sampler2D t0,t1;uniform int uN,uR,uS,uDir;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
void main(){ivec2 px=ivec2(gl_FragCoord.xy),b=ivec2(px.x/uN*uN,0),p=px-b;int i=uDir==0?p.x:p.y,sp=uS*uR,k=i%sp,j=(i/sp)*uS+k%uS,st=uN/uR;float a=6.28318530718*float(k)/float(sp);vec2 w=vec2(cos(a),sin(a)),u=vec2(1.,0.);o0=o1=vec4(0.);
for(int m=0;m<${maxR};m++){if(m>=uR)break;ivec2 q=b+(uDir==0?ivec2(j+m*st,p.y):ivec2(p.x,j+m*st));vec4 x=texelFetch(t0,q,0),y=texelFetch(t1,q,0);o0+=vec4(cm(x.xy,u),cm(x.zw,u));o1+=vec4(cm(y.xy,u),cm(y.zw,u));u=cm(u,w);}}`
const radices = (n) => { const r = []; while (n > 1) { const q = n % 8 === 0 && n !== 16 ? 8 : 4; r.push(n < q ? n : q); n /= r[r.length - 1] } return r }

/* ---------- waves: a sum over wave vectors, each a few whole multiples of 2 pi / T, so it repeats without a seam ---------- */
async function inflate(buf) { return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()) }
class Waves {
  constructor(raw) {
    const d = new DataView(raw.buffer, raw.byteOffset), n = d.getUint32(4, true), B = d.getUint32(8, true), q = d.getFloat32(20, true); this.L = d.getFloat32(16, true); this.T = d.getFloat32(24, true); this.n = n
    const at = 28, W = 2 * B + 1, lo = at + n * 6, hi = lo + W * 2 * n, dk = TAU / this.L; this.x = new Int16Array(n); this.y = new Int16Array(n); this.k = new Float32Array(n); const I = [], F = [], A = []
    this.start = new Uint32Array(n + 1)
    for (let m = 0; m < n; m++) { this.x[m] = d.getInt16(at + m * 6, true); this.y[m] = d.getInt16(at + m * 6 + 2, true); const n0 = d.getInt16(at + m * 6 + 4, true), k = Math.hypot(this.x[m], this.y[m]) * dk, st = q / k; this.k[m] = k; this.start[m] = F.length; for (let b = 0; b < W; b++) { const g = (c) => { const o = (b * 2 + c) * n + m, u = raw[lo + o] | (raw[hi + o] << 8); return u & 1 ? -((u + 1) >> 1) : u >> 1 }, r = g(0), i = g(1); if (r || i) { F.push(n0 - B + b); A.push(r * st, i * st) } } }
    this.start[n] = F.length; this.f = Int16Array.from(F); this.a = Float32Array.from(A); this.hr = new Float32Array(n); this.hi = new Float32Array(n); this.max = this.f.reduce((a, b) => Math.max(a, Math.abs(b)), 0); this.c = new Float32Array(2 * this.max + 1); this.s = new Float32Array(2 * this.max + 1)
  }
  at(t) { // spectrum of the height at time t
    const { max, c, s, f, a, start, hr, hi, n } = this, w = (TAU / this.T) * (t % this.T); for (let i = -max; i <= max; i++) { c[i + max] = Math.cos(w * i); s[i + max] = Math.sin(w * i) }
    for (let m = 0; m < n; m++) { let x = 0, y = 0; for (let j = start[m], e = start[m + 1]; j < e; j++) { const p = c[f[j] + max], q = s[f[j] + max], r = a[j * 2], i = a[j * 2 + 1]; x += r * p - i * q; y += r * q + i * p } hr[m] = x; hi[m] = y }
  }
  probe(x, y) { // height, slopes and drift at a point of the world, on the processor
    const dk = TAU / this.L; let h = 0, sx = 0, sy = 0, dx = 0, dy = 0; for (let m = 0; m < this.n; m++) { const X = this.x[m], Y = this.y[m], r2 = X * X + Y * Y; if (r2 > 900) continue; const p = (X * x + Y * y) * dk, c = Math.cos(p), s = Math.sin(p), g = X === 0 ? 1 : 2, a = (this.hr[m] * c - this.hi[m] * s) * g, b = (this.hr[m] * s + this.hi[m] * c) * g, r = Math.sqrt(r2), l = Math.exp(-((r / 26) ** 4)); h += a; sx -= b * X * dk; sy -= b * Y * dk; dx -= (b * X * l) / r; dy -= (b * Y * l) / r } return { h, sx, sy, dx, dy }
  }
}

/* ---------- light of the day ---------- */
const rgb = (...a) => a, sun = (az, el) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)] }
// S direction to the sun or moon, E its light on a plane facing it (white = pi), Z zenith, H horizon, G glow around the sun, W colour out of deep water per unit of light, C colour of thin water and bubbles, X exposure, gust, foam
export const MOODS = {
  noon: { L: 0, P: .02, R: 1, S: sun(47, 53), E: rgb(2.9, 2.75, 2.5), Z: rgb(.13, .22, .40), H: rgb(.62, .74, .90), G: rgb(1.2, 1.15, 1.05), W: rgb(.0009, .0125, .0265), C: rgb(.040, .40, .43), X: 1, K: [1, .78, .35, 1.15] },
  dawn: { L: 0, S: sun(52, 43), P: .08, R: 2, E: rgb(2.5, 1.55, .92), Z: rgb(.13, .20, .34), H: rgb(.95, .66, .52), G: rgb(1.9, 1.0, .55), W: rgb(.0018, .0170, .0330), C: rgb(.05, .38, .41), X: 1.2, K: [.8, 1, .4, 1] },
  dusk: { L: .5, S: sun(36, 34), P: .13, R: 3, E: rgb(3.4, 1.35, .42), Z: rgb(.075, .125, .22), H: rgb(1.05, .50, .27), G: rgb(3.2, 1.15, .32), W: rgb(.0022, .0190, .0260), C: rgb(.05, .36, .34), X: 1.35, K: [.95, 1, .4, 1] },
  night: { L: 1, P: .03, R: 3, S: sun(35, 47), E: rgb(.17, .21, .26), Z: rgb(.006, .010, .020), H: rgb(.022, .035, .058), G: rgb(.06, .07, .085), W: rgb(.0010, .0150, .0330), C: rgb(.04, .32, .38), X: 2.0, K: [.85, .9, .3, 1] },
  storm: { L: 0.25, P: .02, R: 1, S: sun(30, 48), E: rgb(.62, .64, .66), Z: rgb(.34, .40, .46), H: rgb(.72, .76, .80), G: rgb(.25, .25, .25), W: rgb(.0022, .0150, .0205), C: rgb(.05, .34, .35), X: 1.3, K: [1.7, 1.7, .9, .5] },
}

/* ---------- shaders ---------- */
const NOISE = `float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.7)*.17;}\n`
const CUB = `vec4 bi3(sampler2D t,vec2 uv,float n){vec2 s=uv*n-.5,i=floor(s),f=s-i,g=1.-f;vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;vec4 c=(vec4(i-.5+w1/a,i+1.5+w3/b)+.5-.0)/n;c=(vec4(i-.5+w1/a,i+1.5+w3/b))/n;vec4 r=(texture(t,c.xy)*a.x+texture(t,c.zy)*b.x)*a.y+(texture(t,c.xw)*a.x+texture(t,c.zw)*b.x)*b.y;return r;}\n`
const FINAL = NOISE + CUB + `in vec2 v;layout(location=0)out vec4 o;
uniform sampler2D tL0,tL1,tInv,tS,tM,tF0,tF1,tB0,tB1;uniform vec3 uCam,uS,uE,uZ,uH,uG,uW,uC;uniform vec4 uK;uniform vec2 uTan,uTilt,uRes,uWind;uniform float uL,uMix,uTime,uX,uRoll,uDbg;uniform vec2 uTile;uniform sampler2D tW,tLF,tLB,tBC,tBN,tLc;uniform vec4 uLV,uBd,uBt;uniform float uWW,uFade,uR,uL2;
const float PI=3.14159265;
vec2 wd(vec2 p){return vec2(dot(p,uWind),dot(p,vec2(-uWind.y,uWind.x)));}
float cloud(vec2 p){float f=fb(p)+.18*vn(p*9.);return smoothstep(.46,.80,f);}
vec3 sky(vec3 r,float blur){float u=clamp(r.z,0.,1.);vec3 c=mix(uH,uZ,pow(u,.42));float d=max(dot(r,uS),0.);c+=uG*(.55*pow(d,28.)+.30*pow(d,6.));vec2 q=r.xy/(r.z+.25)*2.3+3.1;float k=cloud(q+uTime*.0035)*(.25+.75*smoothstep(.05,.3,u));vec3 w=(uE*.17+uZ*.8+uH*.25)*(.75+1.1*pow(d,5.));return mix(c,w,k*.75*uK.w);}
vec2 bl(vec2 p){vec2 q=p-uBd.xy;float c=cos(uBd.z),s=sin(uBd.z);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}  // world -> board, bow is +y
vec2 buv(vec2 q){return vec2(q.x/2.+.3133,.5+q.y/4.);}
float gLod=0.;float bhm(vec2 q){vec2 u=buv(q);if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return -1.;return mix(-.6,(textureLod(tBN,u,gLod).b-.2)/.8,smoothstep(.3,.7,textureLod(tBC,u,gLod).a));}
float bshade(vec2 q,float z0){vec2 d=uS.xy/max(uS.z,.12);float c=cos(uBd.z),s=sin(uBd.z);d=vec2(d.x*c-d.y*s,d.x*s+d.y*c);float r=1.;for(int i=0;i<22;i++){float z=z0+.03+float(i)*.045;if(z>1.05)break;float h=bhm(q+d*(z-z0));r=min(r,clamp((z-h)/.07+.35,0.,1.));}return r;}
float fre(float c){float g=1.-c;float g2=g*g;return .0204+.9796*g2*g2*g;}
void main(){vec2 q=v*2.-1.;q.y=q.y;float cr=cos(uRoll),sr=sin(uRoll);vec3 rd=vec3(q*uTan,-1.);rd.xy=mat2(cr,sr,-sr,cr)*rd.xy;rd.xy+=uTilt;rd=normalize(rd);vec2 e=rd.xy/-rd.z;
  vec2 p=uCam.xy+e*uCam.z;for(int i=0;i<3;i++)p=uCam.xy+e*(uCam.z-texture(tL0,p/uL+.5/256.).x);
  vec2 px=vec2(length(dFdx(p)),length(dFdy(p)));
  vec4 l0=bi3(tL0,p/uL+.5/256.,256.),l1=bi3(tL1,p/uL+.5/256.,256.),iv=bi3(tInv,p/uL,256.);vec2 a=p+iv.xy;float J=iv.z;float eta=l0.x,lap=l0.y;
  // foam and bubbles, played back in the space that rides on the waves
  vec2 fu=a/uL+.5/2048.;float Y=mix(texture(tF0,fu).r,texture(tF1,fu).r,uMix);{float l=log2(max(px.x*2048./uL,1.))+1.6;float Yb=mix(textureLod(tF0,fu,l).r,textureLod(tF1,fu,l).r,uMix);Y=clamp(Y+(Y-Yb)*.75,0.,1.);}vec2 B=mix(texture(tB0,fu).rg,texture(tB1,fu).rg,uMix);float n=-14.*log(max(1.-Y,.004))*uFade,bub=-log(max(1.-B.x,.01))*uFade,fresh=-log(max(1.-B.y,.01));
  vec2 lu=(a-uLV.xy)/uLV.zw+.5;vec4 lf=texture(tLF,lu),lb=texture(tLB,lu);n+=lf.r*1.15;bub+=lb.r;fresh+=lf.g*.2;
  // wind: gusts, slicks along the drift lines
  vec2 w=wd(a);float gu=fb(vec2(w.x/34.-uTime*.05,w.y/15.)),gs=vn(vec2(w.x/19.+3.,w.y/3.7)+2.*vn(a/7.));float gust=clamp(.20+1.65*(gu-.30)+.35*(gs-.5),.05,1.5)*uK.x;gust*=(1.-.55*smoothstep(.02,.35,bub*.6+n*.03))*(1.-.65*smoothstep(.03,.6,lb.g));
  float ph=clamp(1.-lap*.9,.45,1.9);float ga=gust*ph;
  // short waves, live, never repeating
  mat2 r1=mat2(.843,.538,-.538,.843),r2=mat2(.391,-.92,.92,.391);vec2 a1=r1*a,a2=r2*a;
  #define SMP(T,A,L,O) textureGrad(T,vec2((A.x)/L,(A.y)/L),dFdx(A)/L,dFdy(A)/L)
  vec4 s1=SMP(tS,a1,uTile.x,0.),m1=SMP(tM,a1,uTile.x,0.),s2=SMP(tM2S,a2,uTile.y,1.),m2=SMP(tM2,a2,uTile.y,1.);
  vec2 S1=s1.xy*r1,S2=s2.xy*r2;float A1=mix(.55,1.,min(ga,1.))*.9*uK.x,A2=ga;
  vec4 wv=texture(tW,p/uWW+.5/float(textureSize(tW,0).x));{vec2 f=abs(p-uLV.xy-(uBd.xy-uBt.zw))/uWW;wv*=smoothstep(.5,.42,max(f.x,f.y));}vec2 sl=l1.xy+S1*A1+S2*A2+wv.xy;float var=max(m1.x+m1.y-dot(s1.xy,s1.xy),0.)*.5*A1*A1+max(m2.x+m2.y-dot(s2.xy,s2.xy),0.)*.5*A2*A2+.00012+.0022*ga*ga;
  // foam relief
  float nk=n*uK.y*mix(mix(.40,1.35,smoothstep(.2,.8,vn(a*.55)*.6+vn(a*1.7+9.)*.4)),1.,smoothstep(12.,40.,n));{float hq=fb(a*.85+1.6*vec2(vn(a*.6),vn(a*.6+5.)));nk*=mix(1.,.20+1.0*smoothstep(.30,.68,hq),smoothstep(14.,60.,n)*.9);}vec4 c1=SMP(tLc,a,5.1,0.),c2=SMP(tLc,(a.yx*vec2(1.,-1.)+1.7),2.3,0.);float wall=mix(c1.r*.55+c1.g*.45,c2.g*.5+c2.b*.5,.42);float nn=1.-exp(-nk/14.);nn*=smoothstep(.03,.27,nn);float thick=smoothstep(10.,60.,nk);
  vec4 c3=SMP(tLc,(r1*a+.37),1.35,0.);float grit=c3.r*.5+c3.g*.5;float ho=mix(wall,grit,.5);float ca=clamp((nn*1.55-(1.-ho)*.62*(1.-nn*.75))*1.35,0.,1.),cb=clamp(nn*1.30*mix(mix(.25,1.2,ho),1.,nn*nn),0.,1.);float cov=mix(cb,ca,.60);
  vec2 ft=vec2(1.5/2048.,0.);float hx=texture(tF1,fu+ft.xy).r-texture(tF1,fu-ft.xy).r,hy=texture(tF1,fu+ft.yx).r-texture(tF1,fu-ft.yx).r;
  gLod=max(log2(max(px.x,.001)/.0039)-.8,0.);vec3 V=-rd;vec2 bq=bl(p);float bsh=1.,bao=0.;if(dot(bq,bq)<9.){bsh=bshade(bq,0.);vec2 u=buv(bq);bao=max(textureLod(tBC,u,5.5).a*step(abs(u.x-.5),.5)*step(abs(u.y-.5),.5),0.);}vec3 N=normalize(vec3(-sl,1.));float nv=max(dot(N,V),.05);
  // sky in the mirror
  vec3 R=reflect(-V,N);R.z=abs(R.z)+.01;R=normalize(R);vec3 refl=sky(R,0.);float F=fre(nv);
  // sun in the mirror: the share of small faces that show it
  vec3 Hh=normalize(V+uS);vec2 zh=-Hh.xy/Hh.z;vec2 dz=zh-sl;float D=exp(-.5*dot(dz,dz)/var)/(2.*PI*var);float FS=fre(max(dot(V,Hh),0.));vec3 gl=uE*uR*FS*D/(4.*pow(Hh.z,4.)*nv);
  // light in the water; shade of small clouds; the lamp on the board
  float cs=mix(1.,mix(.42,1.,smoothstep(.36,.60,fb(p/52.+vec2(uTime*.021,uTime*.012)+5.3))),min(uK.w,1.));vec3 uE=uE*cs;gl*=cs;vec2 lq=bq-vec2(-.05,.75);vec3 El=vec3(5.2,3.0,1.25)*.30*uL2/(dot(lq,lq)+.35)/uX;
  float mu=uS.z;vec3 sw=normalize(vec3(-uS.xy*.75,-sqrt(1.-(1.-mu*mu)*.5625)));vec3 NL=normalize(vec3(-l1.xy*1.,1.));float inl=max(dot(NL,uS),0.)*(1.-fre(max(dot(NL,uS),0.)));vec3 Es=uE*inl*mix(.35,1.,bsh),Ea=PI*mix(uZ,uH,.35)*.9;
  float foc=clamp(1./(1.+max(-.85,(lap*.55+dot(S1,uS.xy)*.0))),.35,2.6);
  vec3 col=uW*(Es*mix(.85,foc,.35)*max(1.+dot(S1*A1+S2*A2*.6,-uS.xy)*1.5-dot(l1.xy,uS.xy)*3.6,.16)+Ea);
  // thin crests: sun that enters the far side
  float thin=smoothstep(.05,.95,eta*.50-lap*.42);float back=smoothstep(-.32,.30,dot(l1.xy+S1*.5,normalize(uS.xy+1e-4)));col+=uC*vec3(.3,.85,1.)*(uE*.10*back+Ea*.018)*thin*thin;col*=mix(.50,1.12,smoothstep(-.75,.55,eta));
  // bubbles under and behind the foam
  float be=1.-exp(-bub*.95*mix(.45,1.55,c1.a*.6+c2.a*.4)*mix(.8,1.15,c1.r));vec3 Bc=mix(uC,vec3(.30,.62,.63),smoothstep(.5,1.,be)*.6);col=mix(col,Bc*(Es*foc*.95+Ea+El)/PI*.95,be*.62);col+=uW*El*2.;
  col=col*(1.-F)+refl*F;col*=1.-.75*bao;col+=min(gl,vec3(30.))*(1.-cov)*bsh*(1.-smoothstep(.02,.22,bao));
  // foam
  float rl=(c1.a-.5)+(c2.a-.5)*.6;vec3 Nf=normalize(vec3(-sl*.7-vec2(hx,hy)*.55-vec2(dFdx(rl)/max(px.x,.01),dFdy(rl)/max(px.y,.01))*.15*thick,1.));vec3 fE=El+uE*max(dot(Nf,uS),0.)*bsh+Ea*(.75+.25*Nf.z);fE=mix(fE,vec3(dot(fE,vec3(.25,.62,.13))),.30)*mix(vec3(1.),vec3(.50,.60,.70),smoothstep(.6,1.,uL2));vec3 fa=mix(vec3(.58,.70,.73),vec3(.90,.91,.90),smoothstep(.1,.75,nn))*(1.-.22*(1.-wall)*(1.-thick*.5))*(.90+.20*c1.a)*mix(1.,.70+.34*smoothstep(.25,.68,c1.a*.45+c2.a*.35+c3.a*.2),thick)*(1.-.10*smoothstep(.1,.9,B.y)*(1.-c2.a));col=mix(col,fa*fE/PI,cov*.985);
  // the board
  {vec2 pb=uCam.xy+e*(uCam.z-uBd.w-.1);vec2 b0=bl(pb);if(dot(b0,b0)<7.){for(int i=0;i<3;i++){float h=max(bhm(b0),0.);pb=uCam.xy+e*(uCam.z-uBd.w-h);b0=bl(pb);}
    vec2 u=buv(b0);vec4 c=texture(tBC,u);if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)c.a=0.;if(c.a>.003){vec4 t=texture(tBN,u);vec3 bn=vec3(t.xy*2.-1.,0.);bn.z=sqrt(max(1.-dot(bn.xy,bn.xy),.02));float h=(t.b-.2)/.8;float cc=cos(uBd.z),ss=sin(uBd.z);bn.xy=vec2(bn.x*cc+bn.y*ss,-bn.x*ss+bn.y*cc);bn=normalize(bn+vec3(-uBt.xy,0.));float sh=bshade(b0,h+.01);float ed=smoothstep(.55,.95,textureLod(tBC,u,3.).a);
      float wet=1.-smoothstep(.02,.10,h+ .04*(vn(b0*6.)-.5));vec3 al=min(c.rgb*1.3,.9)*mix(1.,.55,wet);vec3 lit=al*(El*.9+uE*max(dot(bn,uS),0.)*sh+Ea*(.55+.45*bn.z)*mix(.55,1.,ed))/PI;vec3 rr=reflect(rd,bn);float fr=.03+.6*pow(1.-max(dot(bn,V),0.),5.);vec3 hh=normalize(V+uS);lit+=sky(normalize(vec3(rr.xy,abs(rr.z)+.05)),0.)*fr*(.35+.6*wet)+uE*sh*pow(max(dot(bn,hh),0.),60.)*mix(.06,.35,wet);
      float wl=smoothstep(-.02,.03,h-wv.z*.6);col=mix(col,lit,c.a*mix(.35,1.,wl));}}}
  if(uDbg>.5){if(uDbg<1.5)col=vec3(eta*.4+.5);else if(uDbg<2.5)col=vec3(sl*.8+.5,.5);else if(uDbg<3.5)col=vec3(cov);else if(uDbg<4.5)col=vec3(be);else if(uDbg<5.5)col=vec3(gust*.6);else if(uDbg<6.5)col=refl;else if(uDbg<7.5)col=vec3(J*.5);else if(uDbg<8.5)col=wv.xyz*vec3(2.,2.,4.)+.5;else if(uDbg<9.5)col=vec3(lf.r*.08,lb.r*.4,0.);}
  o=vec4(max(col*uX,0.),1.);}`.replace(/tM2S/g, 'tS2').replace('tF0,tF1', 'tS2,tM2,tF0,tF1')

export async function sea(canvas, { mood = 'noon', quality = 'high', base = new URL('.', import.meta.url).href, t = 0, dbg = 0 } = {}) {
  const G = new GL(canvas), g = G.g, low = quality === 'low', get = async (n) => { const r = await fetch(base + n); if (!r.ok) throw Error(n + ' ' + r.status); return r.arrayBuffer() }
  const pWaves = get('waves.bin').then(inflate), pBoard = ['board_c.webp', 'board_n.webp'].map(async (n) => createImageBitmap(await (await fetch(base + n)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' }))
  const wv = new Waves(await pWaves), L = wv.L, T = wv.T
  /* long waves */
  const NL = 256, spec = G.tex(NL, NL, { f: 'rgba32f', linear: false }), sd = new Float32Array(NL * NL * 4), f32 = { f: 'rgba32f', linear: false }, La = G.rt(G.tex(NL, NL, f32), G.tex(NL, NL, f32)), Lb = G.rt(G.tex(NL, NL, f32), G.tex(NL, NL, f32)), L0 = G.tex(NL, NL, { mips: false }), L1 = G.tex(NL, NL), Lo = G.rt(L0, L1), Inv = G.tex(NL, NL), InvR = G.rt(Inv)
  const pTurn = G.prog(`uniform sampler2D tH;uniform float uDk;layout(location=0)out vec4 a;layout(location=1)out vec4 b;vec2 I(vec2 x){return vec2(-x.y,x.x);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 n=vec2(p.x<128?p.x:p.x-256,p.y<128?p.y:p.y-256);vec2 h=texelFetch(tH,p,0).xy;float r=length(n);if(r<.5){a=b=vec4(0.);return;}vec2 k=n*uDk;float K=length(k),lp=exp(-pow(r/26.,4.));vec2 c=cos(6.28318530718*n/256.);vec2 bs=(2.+c)/3.;h/=bs.x*bs.y;vec2 u=n/r;
a=vec4(h+I(-K*K*h*exp(-r*r/1600.)),(I(h*u.x)+I(I(h*u.y)))*lp);b=vec4(I(h*k.x)+I(I(h*k.y)),0.,0.);}`)
  const p8 = G.prog(FFT(8)), pOut = G.prog(`uniform sampler2D t0,t1;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){ivec2 p=ivec2(gl_FragCoord.xy);a=texelFetch(t0,p,0);b=texelFetch(t1,p,0);}`)
  const pInv = G.prog(`in vec2 v;uniform sampler2D tL0;uniform float uL;out vec4 o;vec2 d(vec2 a){return texture(tL0,a/uL+.5/256.).zw;}void main(){vec2 x=v*uL,a=x;for(int i=0;i<7;i++)a=mix(a,x-d(a),.8);float e=uL/256.;vec2 X=(d(a+vec2(e,0.))-d(a-vec2(e,0.)))/(2.*e),Y=(d(a+vec2(0.,e))-d(a-vec2(0.,e)))/(2.*e);o=vec4(a-x,(1.+X.x)*(1.+Y.y)-X.y*Y.x,0.);}`)
  const fft = (n, A, B, w) => { let a = A, b = B; for (let d = 0; d < 2; d++) { let s = 1; for (const r of radices(n)) { p8({ t0: a.tx[0], t1: a.tx[1], uN: n, uR: r, uS: s, uDir: d }, b); [a, b] = [b, a]; s *= r } } return a }
  /* short waves: two live cascades with tiles that do not fit into each other */
  const NS = low ? 256 : 512, TILE = [11.31, 2.83], wdir = (298 * Math.PI) / 180, wind = [Math.cos(wdir), Math.sin(wdir)], Sa = G.rt(G.tex(NS * 2, NS, f32), G.tex(NS * 2, NS, f32)), Sb = G.rt(G.tex(NS * 2, NS, f32), G.tex(NS * 2, NS, f32)), mo = { mips: true, ani: 4 }, Sx = [0, 1].map(() => ({ s: G.tex(NS, NS, mo), m: G.tex(NS, NS, mo) })), SR = Sx.map((x) => G.rt(x.s, x.m)), h0 = G.tex(NS * 2, NS, { f: 'rgba32f', linear: false, data: shortSpectrum(NS, TILE, L) })
  const pST = G.prog(`uniform sampler2D tH;uniform float uT;uniform vec2 uTile;uniform int uN;layout(location=0)out vec4 a;layout(location=1)out vec4 b;vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}vec2 I(vec2 x){return vec2(-x.y,x.x);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/uN;ivec2 q=ivec2(p.x%uN,p.y);vec2 n=vec2(q.x<uN/2?q.x:q.x-uN,q.y<uN/2?q.y:q.y-uN),k=n*6.28318530718/(c==0?uTile.x:uTile.y);float K=length(k);vec4 H=texelFetch(tH,p,0);float w=sqrt(9.81*K+7.4e-5*K*K*K)*uT;vec2 e=vec2(cos(w),sin(w)),h=cm(H.xy,vec2(e.x,-e.y))+cm(H.zw,e);a=vec4(I(h*k.x)+I(I(h*k.y)),h);b=vec4(0.);}`)
  const pSO = G.prog(`uniform sampler2D t0;uniform int uC,uN;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){vec4 x=texelFetch(t0,ivec2(gl_FragCoord.xy)+ivec2(uC*uN,0),0);a=vec4(x.xyz,1.);b=vec4(x.x*x.x,x.y*x.y,x.x*x.y,1.);}`)
  /* foam and bubbles: decoded on demand, two frames on the card */
  let foam = blankFoam(G); const ready = openFoam(G, base, low ? 'foam_lo' : 'foam', T, get, t + 20).then((f) => { foam = f; return f.ready }).catch((e) => console.warn('foam: ' + e.message))
  const LT = low ? 512 : 1024, lace = G.tex(LT, LT, { f: 'rgba8', mips: true, ani: 8 }), pL = G.prog(NOISE + `in vec2 v;out vec4 o;
vec2 hp(vec2 i,float n,float s){return h22(mod(i,n)+s);}float pn(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hp(i,n,s).x,hp(i+vec2(1,0),n,s).x,f.x),mix(hp(i+vec2(0,1),n,s).x,hp(i+vec2(1,1),n,s).x,f.x),f.y);}
float cell(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=vec2(x,y),q=g+hp(i+g,n,s)-f;float d=dot(q,q)*mix(.6,1.7,hp(i+g,n,s+5.).y);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){vec2 w=vec2(pn(v*14.,14.,1.),pn(v*14.,14.,2.))-.5,u=vec2(pn(v*37.,37.,3.),pn(v*37.,37.,4.))-.5;vec2 p=v+w*.05+u*.016;float a=cell(p*13.,13.,11.),b=cell(p*31.+.3,31.,17.),c=cell((v+u*.01)*71.,71.,23.);o=vec4(1.-smoothstep(.0,.62,a),1.-smoothstep(.0,.62,b),1.-smoothstep(.0,.65,c),pn(v*9.,9.,7.)*.5+pn(v*23.,23.,8.)*.3+pn(v*61.,61.,9.)*.2);}`); pL({}, G.rt(lace)); lace.mip()
  const live = new Live(G, L, low, p8), bmp = (i, srgb) => G.tex(i.width, i.height, { f: srgb ? 'srgb8' : 'rgba8', mips: true, ani: 8, wrap: false, src: i }), im = await Promise.all(pBoard), tBC = bmp(im[0], 1), tBN = bmp(im[1], 0)
  const pF = G.prog(FINAL), pB = G.prog(`in vec2 v;uniform sampler2D t0;uniform vec2 uD;uniform float uTh;out vec4 o;void main(){vec3 c=vec3(0.);for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec3 s=texture(t0,v+(vec2(x,y)-.5)*uD).rgb;c+=uTh>0.?min(max(s-uTh,0.),6.)/16.:s/16.;}o=vec4(c,1.);}`)
  const pG = G.prog(`in vec2 v;uniform sampler2D t0;uniform vec2 uD;out vec4 o;void main(){vec3 c=texture(t0,v).rgb*.227;c+=(texture(t0,v+uD*1.385).rgb+texture(t0,v-uD*1.385).rgb)*.316+(texture(t0,v+uD*3.231).rgb+texture(t0,v-uD*3.231).rgb)*.0703;o=vec4(c,1.);}`)
  const pT = G.prog(NOISE + `in vec2 v;uniform sampler2D t0,t1,t2;uniform float uTime,uRaw;uniform vec2 uRes;out vec4 o;vec3 tm(vec3 c){vec3 k=vec3(.62);return mix(c,k+(1.-k)*(1.-exp(-(c-k)/(1.-k))),step(k,c));}
void main(){vec2 d=.34/uRes;vec3 c=texture(t0,v).rgb;if(uRaw>.5){o=vec4(c,1.);return;}c=tm(texture(t0,v+d).rgb)+tm(texture(t0,v-d).rgb)+tm(texture(t0,v+d*vec2(1.,-1.)).rgb)+tm(texture(t0,v-d*vec2(1.,-1.)).rgb);c*=.25;c+=texture(t1,v).rgb*.10+texture(t2,v).rgb*.07;vec2 q=v-.5;c*=1.-.42*dot(q,q)*1.3;c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),-.06);c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));float gr=h21(gl_FragCoord.xy+fract(uTime*7.13)*91.)+h21(gl_FragCoord.xy*1.3+fract(uTime*3.7)*57.)-1.;c+=gr*.012;o=vec4(c,1.);}`)
  let W = 0, Hh = 0, sc = 0, scale = low ? 1 : 1.5, slow = 0, seen = 0, hdr, b1, b1b, b2, b2b
  const size = () => { const dpr = Math.min(globalThis.devicePixelRatio || 1, low ? 1.25 : 2), w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); const z = dpr > 1.4 ? Math.min(scale, 1) : scale; if (w === W && h === Hh && z === sc) return; if (w !== W || h !== Hh) { canvas.width = w; canvas.height = h } W = w; Hh = h; sc = z; [hdr, b1, b1b, b2, b2b].forEach((r) => r && (r.tx.forEach((t) => g.deleteTexture(t.t)), g.deleteFramebuffer(r.f))); const o = { wrap: false }, m = (d) => G.rt(G.tex(Math.max(1, Math.ceil(w / d)), Math.max(1, Math.ceil(h / d)), o)); hdr = m(1 / z); b1 = m(4); b1b = m(4); b2 = m(16); b2b = m(16) }
  const M = {}, cp = (m) => { for (const k in m) M[k] = Array.isArray(m[k]) ? [...m[k]] : m[k] }; cp(MOODS[mood] ?? MOODS.noon); let fade = 0, first = true, warm = true, from = null, to = null, m0 = 0, m1 = 1
  // the journey starts where, for the first quarter of a minute, the middle of the upper half stays calm (found by search over the foam)
  const board = { x: 0, y: 0, a: 0 }, lab = [69.19, 61.59], view = { x: 0, y: 7.2, w: 60 }, SPOT = { title: { x: 0, y: 7.2, w: 60 }, menu: { x: -14.5, y: 6.5, w: 48 } }; let speed = 1.35, tilt = [0, 0], cx = 0, cy = 0, touches = [], camNow = [0, 0, 60], tanNow = [1, 1]; let time = t + 20, last = null, frozen = false, gone = false, spot = 'title', gpu = [], qs = [], turn = 0
  const FOV = 50 // degrees across the picture
  const S = {
    board, frame(ms) {
      if (gone) return
      const s = ms / 1000, dt = last === null ? 0 : clamp(s - last, 0, .1); last = s; if (!frozen) time += dt; if (dt > 0 && dt < .1) { slow = lerp(slow, dt, .04); if (++seen > 90 && slow > .0215 && scale > .6) { scale = Math.max(.6, scale * .8); seen = 0; slow = 0 } } size()
      if (to) { m0 += dt; const k = clamp(m0 / m1, 0, 1), e = k * k * (3 - 2 * k); for (const n in to) M[n] = Array.isArray(to[n]) ? to[n].map((x, i) => lerp(from[n][i], x, e)) : lerp(from[n], to[n], e); if (k >= 1) to = null }
      const tm = time % T
      let q = null; if (G.q && qs.length < 6) { q = g.createQuery(); g.beginQuery(G.q.TIME_ELAPSED_EXT, q) }
      wv.at(tm); sd.fill(0); for (let m = 0; m < wv.n; m++) { const x = wv.x[m], y = wv.y[m], i = (((y + NL) % NL) * NL + x) * 4; sd[i] = wv.hr[m]; sd[i + 1] = wv.hi[m]; const j = (((NL - y) % NL) * NL + ((NL - x) % NL)) * 4; sd[j] = wv.hr[m]; sd[j + 1] = -wv.hi[m] } spec.put(sd)
      pTurn({ tH: spec, uDk: TAU / L }, La); let r = fft(NL, La, Lb); pOut({ t0: r.tx[0], t1: r.tx[1] }, Lo); pInv({ tL0: L0, uL: L }, InvR)
      pST({ tH: h0, uT: time, uTile: TILE, uN: NS }, Sa); r = fft(NS, Sa, Sb); for (let c = 0; c < 2; c++) { pSO({ t0: r.tx[0], uC: c, uN: NS }, SR[c]); Sx[c].s.mip(); Sx[c].m.mip() }
      const fo = foam.at(tm); fade = Math.min(1, fade + (fo.uMix === undefined || fo.off ? 0 : dt / 1.2))
      const go = frozen ? 0 : dt; board.a += (turn * .42 - (turn ? 0 : board.a * .12)) * go; lab[0] += Math.sin(board.a) * speed * go; lab[1] += Math.cos(board.a) * speed * go
      const pr = wv.probe(lab[0], lab[1]); board.x = lab[0] + pr.dx; board.y = lab[1] + pr.dy; const kt = first ? 1 : 1 - Math.exp(-dt * 5); tilt = [lerp(tilt[0], pr.sx, kt), lerp(tilt[1], pr.sy, kt)]; for (const k in view) view[k] = lerp(view[k], SPOT[spot]?.[k] ?? view[k], first ? 1 : 1 - Math.exp(-dt * 1.2)); cx = lerp(cx, lab[0] + pr.dx * .35, first ? 1 : 1 - Math.exp(-go * 1.5)); cy = lerp(cy, lab[1] + pr.dy * .35, first ? 1 : 1 - Math.exp(-go * 1.5)); first = false; const VIEW = view.w
      for (const q of touches.splice(0)) { const r = wv.probe(q[0], q[1]); live.touch(q[0], q[1], q[2]); live.jobs.push([q[0] - r.dx, q[1] - r.dy, q[2]]) }
      if (warm) { warm = false; const a = [...lab], n = 80, h = .1; for (let i = n; i > 0; i--) { const q = [a[0] - Math.sin(board.a) * speed * h * i, a[1] - Math.cos(board.a) * speed * h * i]; live.step(h, time - i * h, { ...board, x: q[0] + pr.dx, y: q[1] + pr.dy }, q, speed, [cx + view.x, cy + view.y], [cx + view.x, cy + view.y], true) } }
      live.step(go, time, board, lab, speed, [cx + view.x, cy + view.y], [cx + view.x, cy + view.y])
      const asp = W / Hh, tanX = Math.tan((FOV * Math.PI) / 360) * Math.min(1, asp / 1.2), tan = [tanX, tanX / asp], cz = VIEW / 2 / Math.tan((FOV * Math.PI) / 360), cam = [cx + view.x + .22 * Math.sin(time * .37) + .11 * Math.sin(time * .83 + 1), cy + view.y - (M.P - .02) * cz * .9 + .2 * Math.sin(time * .31 + 2) + .09 * Math.sin(time * .9), cz]
      camNow = cam; tanNow = tan
      pF({ tLc: lace, tW: live.wave, tLF: live.fr.tx[0], tLB: live.br.tx[0], tBC, tBN, uLV: live.V, uWW: live.W, uBd: [board.x, board.y, board.a, pr.h], uBt: [tilt[0], tilt[1], board.x, board.y], tL0: L0, tL1: L1, tInv: Inv, tS: Sx[0].s, tM: Sx[0].m, tS2: Sx[1].s, tM2: Sx[1].m, ...fo, uCam: cam, uS: M.S, uE: M.E, uZ: M.Z, uH: M.H, uG: M.G, uW: M.W, uC: M.C, uK: M.K, uFade: fade, uR: M.R, uL2: M.L, uTan: tan, uTilt: [.004 * Math.sin(time * .29), M.P + .004 * Math.sin(time * .41 + 1)], uRes: [W, Hh], uWind: wind, uL: L, uTime: time, uX: M.X, uRoll: .006 * Math.sin(time * .23), uTile: TILE, uDbg: dbg }, hdr)
      pB({ t0: hdr.tx[0], uD: [1 / W, 1 / Hh], uTh: .9 }, b1); pG({ t0: b1.tx[0], uD: [1 / b1.w, 0] }, b1b); pG({ t0: b1b.tx[0], uD: [0, 1 / b1.h] }, b1); pB({ t0: b1.tx[0], uD: [1 / b1.w, 1 / b1.h], uTh: 0 }, b2); pG({ t0: b2.tx[0], uD: [1 / b2.w, 0] }, b2b); pG({ t0: b2b.tx[0], uD: [0, 1 / b2.h] }, b2)
      pT({ t0: hdr.tx[0], t1: b1.tx[0], t2: b2.tx[0], uTime: time, uRes: [W, Hh], uRaw: dbg ? 1 : 0 }, null, W, Hh)
      if (q) { g.endQuery(G.q.TIME_ELAPSED_EXT); qs.push(q) } while (qs.length && g.getQueryParameter(qs[0], g.QUERY_RESULT_AVAILABLE)) { const x = qs.shift(); if (!g.getParameter(G.q.GPU_DISJOINT_EXT)) { gpu.push(g.getQueryParameter(x, g.QUERY_RESULT) / 1e6); if (gpu.length > 120) gpu.shift() } g.deleteQuery(x) }
    },
    mood(n, sec = 3) { if (!MOODS[n]) return; if (sec <= 0) return cp(MOODS[n]); from = {}; for (const k in M) from[k] = Array.isArray(M[k]) ? [...M[k]] : M[k]; to = MOODS[n]; m0 = 0; m1 = sec },
    touch(x, y, k = 1) { touches.push([camNow[0] + (x * 2 - 1) * tanNow[0] * camNow[2], camNow[1] + (1 - y * 2) * tanNow[1] * camNow[2], clamp(k, .1, 3)]) }, steer(x) { turn = clamp(x, -1, 1) }, place(p) { spot = p }, still(on = true) { frozen = on }, get time() { return time - 20 }, ready, gpuMs: () => (gpu.length ? [...gpu].sort((a, b) => a - b)[gpu.length >> 1] : null), dispose() { gone = true; foam.close(); G.dispose() },
  }
  return S
}

/** Equilibrium range and capillaries, each wave vector with a random phase; what the long field already holds is left out */
function shortSpectrum(N, tile, L) {
  let s = 77; const R = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const o = new Float32Array(N * 2 * N * 4), wd = (298 * Math.PI) / 180, rot = [Math.atan2(.538, .843), Math.atan2(-.92, .391)], cut = [(TAU / L) * 60, (TAU / tile[1]) * 9, 1e9]
  for (let c = 0; c < 2; c++) { const dk = TAU / tile[c], A = new Float32Array(N * N * 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const nx = x < N / 2 ? x : x - N, ny = y < N / 2 ? y : y - N, K = Math.hypot(nx, ny) * dk, a = R(), b = R(); if (!K || K < cut[c] || K >= cut[c + 1] || Math.max(Math.abs(nx), Math.abs(ny)) > N * .46) continue; const th = Math.atan2(ny, nx) - rot[c] - wd, cs = Math.cos(th / 2) ** 2, sp = (.10 + .9 * cs ** 2.2) / 3.0, km = 370, roll = Math.exp(-((K / 520) ** 2)), Bk = .0052 * (1 + .55 * Math.exp(-((Math.log(K / 60)) ** 2) / 1.2)) * roll, P = (Bk * sp) / K ** 4, am = Math.sqrt(P) * dk * Math.sqrt(-Math.log(Math.max(a, 1e-7))); const i = (y * N + x) * 2; A[i] = am * Math.cos(TAU * b) * .7071; A[i + 1] = am * Math.sin(TAU * b) * .7071 }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 2, j = (((N - y) % N) * N + ((N - x) % N)) * 2, q = (y * N * 2 + c * N + x) * 4; o[q] = A[i]; o[q + 1] = A[i + 1]; o[q + 2] = A[j]; o[q + 3] = -A[j + 1] } }
  return o
}

/* ---------- what happens live: the board, its wake, touches ---------- */
class Live {
  constructor(G, L, low, FFTP, base) {
    this.G = G; this.p8 = FFTP; this.N = low ? 256 : 512; this.W = 64; this.P = low ? 192 : 384; this.span = [68, 68]; const N = this.N, f32 = { f: 'rgba32f', linear: false }, P = this.P
    this.a = G.rt(G.tex(N, N, f32), G.tex(N, N, f32)); this.b = G.rt(G.tex(N, N, f32), G.tex(N, N, f32)); this.wave = G.tex(N, N); this.wr = G.rt(this.wave); this.st = G.rt(G.tex(N, N, f32)); this.st2 = G.rt(G.tex(N, N, f32))
    const clr = G.prog('layout(location=0)out vec4 o;void main(){o=vec4(0.);}'); clr({}, this.st); clr({}, this.st2)
    this.src = G.prog(`uniform sampler2D tS;uniform vec2 uC;uniform vec4 uB,uT[4];uniform float uW,uDt,uN;layout(location=0)out vec4 o;
void main(){vec2 s=texelFetch(tS,ivec2(gl_FragCoord.xy),0).xy,x=gl_FragCoord.xy/uN*uW;x+=uW*floor((uC-x)/uW+.5);vec2 d=x-uC;float m=smoothstep(.5,.44,max(abs(d.x),abs(d.y))/uW);
vec2 q=x-uB.xy,h=vec2(sin(uB.z),cos(uB.z));q=vec2(q.x*h.y-q.y*h.x,dot(q,h));vec2 e=vec2(q.x/.40,q.y/1.62);float r=dot(e*e,e*e);float p=exp(-r*.8)*(.10+.09*smoothstep(.6,1.5,q.y));s.y-=9.81*p*uDt*uB.w;
for(int i=0;i<4;i++){vec2 g=x-uT[i].xy;float R=uT[i].z,k=dot(g,g)/(R*R);s.x+=uT[i].w*(1.-k)*exp(-k)*.6;}
o=vec4(s.x*m,-s.y*m,0.,0.);}`) // conjugate, so that the inverse transform serves as the forward one
    this.evo = G.prog(`uniform sampler2D tZ;uniform float uW,uDt,uN;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;vec2 I(vec2 x){return vec2(-x.y,x.x);}
void main(){int N=int(uN);ivec2 p=ivec2(gl_FragCoord.xy),m=(N-p)%N;vec2 z=texelFetch(tZ,p,0).xy*vec2(1.,-1.)/(uN*uN),y=texelFetch(tZ,m,0).xy*vec2(1.,-1.)/(uN*uN);y.y=-y.y;vec2 H=(z+y)*.5,P=-I(z-y)*.5;vec2 n=vec2(p.x<N/2?p.x:p.x-N,p.y<N/2?p.y:p.y-N),k=n*6.28318530718/uW;float K=length(k),w=sqrt(9.81*K+7.4e-5*K*K*K),c=cos(w*uDt),s=sin(w*uDt),q=length(n)/uN;float da=exp(-uDt*(.10+.0009*K*K))*smoothstep(.47,.36,q);
vec2 h=K<.001?vec2(0.):(H*c+P*s*K/w)*da,f=K<.001?vec2(0.):(P*c-H*s*w/K)*da;o0=vec4(h+I(f),0.,0.);o1=vec4(I(h*k.x)+I(I(h*k.y)),0.,0.);}`)
    this.out = G.prog(`uniform sampler2D t0,t1;layout(location=0)out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(t0,p,0),b=texelFetch(t1,p,0);o=vec4(b.xy,a.x,1.);}`); this.cpy = G.prog(`uniform sampler2D t0;layout(location=0)out vec4 o;void main(){o=texelFetch(t0,ivec2(gl_FragCoord.xy),0);}`)
    // foam particles of the wake: place in label space, age, life | own speed, size, bubble share
    const o = { f: 'rgba32f', linear: false, wrap: false }; this.pa = G.rt(G.tex(P, P, o), G.tex(P, P, o)); this.pb = G.rt(G.tex(P, P, o), G.tex(P, P, o)); G.prog('layout(location=0)out vec4 o;layout(location=1)out vec4 q;void main(){o=vec4(0.,0.,9.,1.);q=vec4(0.);}')({}, this.pa); this.head = 0; this.debt = [0, 0, 0]
    this.flow = G.tex(128, 128, { data: Live.flow(128) }); this.mv = G.prog(`uniform sampler2D t0,t1,tF;uniform float uDt,uTime;layout(location=0)out vec4 o;layout(location=1)out vec4 q;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(t0,p,0),b=texelFetch(t1,p,0);if(a.z<a.w){float t=a.z,e=.17/(1.+t*.4)+.02;vec2 u=texture(tF,a.xy/5.3+uTime*vec2(.006,.004)).xy*e+texture(tF,a.xy/1.55+vec2(.3,.7)-uTime*vec2(.021,-.017)).xy*e*1.25;a.xy+=(u+b.xy)*uDt;b.xy*=exp(-uDt*1.7);}a.z+=uDt;o=a;q=b;}`)
    this.fr = G.rt(G.tex(low ? 1024 : 2048, low ? 1024 : 2048, { mips: true, wrap: false, ani: 4 })); this.br = G.rt(G.tex(512, 512, { wrap: false }))
    const pv = (sz, w, f = 'exp(-a.z/.8)') => `uniform sampler2D t0,t1;uniform vec4 uV;uniform float uP;out float vW;out float vF;void main(){int P=int(uP);ivec2 i=ivec2(gl_VertexID%P,gl_VertexID/P);vec4 a=texelFetch(t0,i,0),b=texelFetch(t1,i,0);vec2 u=(a.xy-uV.xy)/uV.zw;float l=clamp(a.z/a.w,0.,1.);vW=${w};vF=${f};gl_Position=a.z<a.w?vec4(u*2.,0.,1.):vec4(9.,9.,9.,1.);gl_PointSize=${sz};}`, pf = (k) => `in float vW;in float vF;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;float w=(1.-r)*vW*${k};o=vec4(w,w*vF,0.,0.);}`
    this.pf = G.points(pv(low ? '2.' : '(1.7+1.3*b.z)', '(1.-l*l)*1.5'), pf('.34')); this.pbub = G.points(pv('5.+a.z*.5', 'b.w*(1.-l)*exp(-a.z/4.5)', 'exp(a.z/4.5)*.6'), pf('.0015'))
    this.T = new Float32Array(16); for (let i = 0; i < 4; i++) this.T[i * 4 + 2] = 1; this.tn = 0; this.jobs = []
  }
  static flow(n) { // turbulent surface flow of a tile: whirls and, stronger, the convergence that draws foam into threads
    let s = 5; const R = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }, o = new Float32Array(n * n * 4), W = []; for (let i = 0; i < 150; i++) { const m = 1.5 + 11 * R() ** 1.3, th = R() * TAU, x = Math.round(m * Math.cos(th)), y = Math.round(m * Math.sin(th)), k = Math.hypot(x, y); if (k) W.push([x, y, R() * TAU, k ** -.55 * .75, x / k, y / k, R() < .27 ? 1 : 0]) }
    let v = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0; for (const w of W) { const c = Math.cos((TAU * (w[0] * x + w[1] * y)) / n + w[2]) * w[3]; if (w[6]) { a += c * w[4]; b += c * w[5] } else { a -= c * w[5]; b += c * w[4] } } o[(y * n + x) * 4] = a; o[(y * n + x) * 4 + 1] = b; v += a * a + b * b } v = 1 / Math.sqrt(v / n / n); for (let i = 0; i < o.length; i++) o[i] *= v; return o
  }
  spawn(list) { // list of 8 numbers per particle, written as whole rows
    const n = list.length / 8, P = this.P, g = this.G.g, rows = Math.ceil(n / P); if (!n) return; const A = new Float32Array(rows * P * 4), B = new Float32Array(rows * P * 4); for (let i = 0; i < rows * P; i++) { if (i < n) { A.set(list.slice(i * 8, i * 8 + 4), i * 4); B.set(list.slice(i * 8 + 4, i * 8 + 8), i * 4) } else { A[i * 4 + 2] = 9; A[i * 4 + 3] = 1 } }
    for (let r = 0; r < rows; r++) { const y = this.head; this.head = (this.head + 1) % P; for (const [t, d] of [[this.pa.tx[0], A], [this.pa.tx[1], B]]) { g.bindTexture(g.TEXTURE_2D, t.t); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, P, 1, g.RGBA, g.FLOAT, d.subarray(r * P * 4, (r + 1) * P * 4)) } }
  }
  touch(x, y, k) { const i = this.tn++ % 4; this.T.set([x, y, .32 + .22 * k, -1.15 * k], i * 4) }
  step(dt, time, board, lab, speed, cen, cenLab, quiet) {
    const { G, N, W, P } = this; this.cen = cen; this.cenLab = cenLab
    const L = []; const rnd = Math.random, sa = Math.sin(board.a), ca = Math.cos(board.a), at = (lx, ly) => [lab[0] + lx * ca + ly * sa, lab[1] - lx * sa + ly * ca]
    if (dt > 0) {
      const k = (this.P / 256) ** 2 * .9; this.debt[0] += dt * 3800 * k * speed; this.debt[1] += dt * 700 * k * speed; this.debt[2] += dt * 260 * k
      while (this.debt[0] > 1) { this.debt[0]--; const s = (rnd() + rnd() - 1) * .26, p = at(s, -1.62 - rnd() * .35), v = .55 + .8 * rnd(), w = (rnd() + rnd() - 1) * .95; L.push(p[0], p[1], rnd() * .05, 1.2 + -Math.log(rnd() + 1e-4) * (rnd() < .35 ? 6.5 : 2.2), -sa * v + ca * w, -ca * v - sa * w, rnd(), 1) }
      while (this.debt[1] > 1) { this.debt[1]--; const c = rnd() < .5 ? -1 : 1, y = 1.35 - rnd() ** 1.5 * 1.9, hw = .44 * Math.sqrt(Math.max(0, 1 - (y / 1.72) ** 2 * .9)), p = at(c * (hw + rnd() * .10), y), w = c * (.25 + .5 * rnd()); L.push(p[0], p[1], 0, .5 - Math.log(rnd() + 1e-4) * 1.3, ca * w - sa * .15, -sa * w - ca * .15, rnd() * .5, .25) }
      while (this.debt[2] > 1) { this.debt[2]--; const c = rnd() < .5 ? -1 : 1, y = (rnd() * 2 - 1) * 1.55, hw = .44 * Math.sqrt(Math.max(0, 1 - (y / 1.72) ** 2 * .9)), p = at(c * (hw + rnd() * .05), y); L.push(p[0], p[1], 0, .4 + rnd() * .9, ca * c * .12, -sa * c * .12, rnd() * .3, .1) }
      for (const j of this.jobs.splice(0)) for (let i = 0, n = Math.min(9000, 5200 * j[2] * k); i < n; i++) { const th = rnd() * TAU, r = Math.sqrt(rnd()) * .30 * (.6 + .5 * j[2]), v = (.05 + 1.5 * rnd() ** 2) * (.5 + .6 * j[2]); L.push(j[0] + Math.cos(th) * r, j[1] + Math.sin(th) * r, rnd() * .1, 1.2 - Math.log(rnd() + 1e-4) * (rnd() < .35 ? 5 : 2), Math.cos(th) * v, Math.sin(th) * v, rnd(), .9) }
      this.spawn(L); this.mv({ t0: this.pa.tx[0], t1: this.pa.tx[1], tF: this.flow, uDt: dt, uTime: time }, this.pb); [this.pa, this.pb] = [this.pb, this.pa]
      this.src({ tS: this.st.tx[0], uC: cen, uB: [board.x, board.y, board.a, Math.min(1, speed)], uT: this.T, uW: W, uDt: dt, uN: N }, this.st2); this.T.fill(0); for (let i = 0; i < 4; i++) this.T[i * 4 + 2] = 1
      let r = this.run({ tx: [this.st2.tx[0], this.st2.tx[0]] }, this.a, this.b); const o = r === this.a ? this.b : this.a; this.evo({ tZ: r.tx[0], uW: W, uDt: dt, uN: N }, o); r = this.run(o, r, o); this.out({ t0: r.tx[0], t1: r.tx[1] }, this.wr); this.cpy({ t0: r.tx[0] }, this.st)
    }
    if (quiet) return; const V = [cenLab[0], cenLab[1], this.span[0], this.span[1]]; this.pf([this.pa.tx[0], this.pa.tx[1]], { uV: V, uP: P }, this.fr, P * P); this.fr.tx[0].mip(); this.pbub([this.pa.tx[0], this.pa.tx[1]], { uV: V, uP: P }, this.br, P * P); this.V = V
  }
  run(A, x, y) { let a = A, b = x; const N = this.N; for (let d = 0; d < 2; d++) { let s = 1; for (const r of radices(N)) { this.p8({ t0: a.tx[0], t1: a.tx[1], uN: N, uR: r, uS: s, uDir: d }, b); a = b; b = b === x ? y : x; s *= r } } return a }
}

/* ---------- playback of the packed foam ---------- */
function blankFoam(G, T) { const z = G.tex(4, 4, { f: 'r8', data: new Uint8Array(16) }), b = G.tex(4, 4, { f: 'rg8', data: new Uint8Array(32) }); return { ready: Promise.resolve(), at: () => ({ tF0: z, tF1: z, tB0: b, tB1: b, uMix: 0, off: true }), close() {} } }
/** file: 'FOAM', header length, header JSON { codec, w, h, fps, n, chunk: [[bytes, key]…] }, chunks. Exact frames through WebCodecs: no player, no gap at the end of the loop */
async function openFoam(G, base, name, T, get, t0 = 0) {
  const res = await fetch(base + name + '.bin'); if (!res.ok) throw Error(name + '.bin ' + res.status); if (!globalThis.VideoDecoder) throw Error('no VideoDecoder')
  const rd = res.body.getReader(); let buf = new Uint8Array(+res.headers.get('content-length') || 16e6), have = 0, done = false; const wait = []
  const pump = (async () => { for (;;) { const { value, done: d } = await rd.read(); if (d) break; if (have + value.length > buf.length) { const b = new Uint8Array((have + value.length) * 2); b.set(buf.subarray(0, have)); buf = b } buf.set(value, have); have += value.length; wait.splice(0).forEach((f) => f()) } done = true; wait.splice(0).forEach((f) => f()) })()
  const need = async (n) => { while (have < n && !done) await new Promise((r) => wait.push(r)) }
  await need(8); const hl = new DataView(buf.buffer).getUint32(4, true); await need(8 + hl); const h = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + hl))), { w, h: hh, n, fps } = h, off = [8 + hl]; h.chunk.forEach((c) => off.push(off[off.length - 1] + c[0]))
  const slots = Array.from({ length: 6 }, () => ({ i: -1, y: G.tex(w, hh, { f: 'r8', mips: true, ani: 8 }), b: G.tex(w / 2, hh / 2, { f: 'rg8', mips: true, ani: 4 }) })), zero = blankFoam(G).at()
  const at0 = h.start ?? 0, wrap = (t) => (((t - at0) % T) + T) % T // the file begins with the second the page begins with
  let want = Math.floor(wrap(t0) * fps) % n, busy = 0, queue = [], first, ready = new Promise((r) => (first = r)), dead = false
  const vd = new VideoDecoder({ error: (e) => console.error('foam decoder: ' + e.message), output: async (f) => { const i = Math.round(f.timestamp / 1000); if (!inWindow(i)) { f.close(); busy--; feed(); return } const N12 = f.format === 'NV12', sz = f.allocationSize(), a = new Uint8Array(sz), lay = await f.copyTo(a); f.close(); busy--; feed(); if (!dead) queue.push({ i, a, lay, N12 }) } })
  const conf = { codec: h.codec, codedWidth: w, codedHeight: hh, hardwareAcceleration: h.hw ?? 'no-preference', optimizeForLatency: true }; vd.configure(conf)
  const ahead = (i) => ((i - want) % n + n) % n, inWindow = (i) => ahead(i) < 5
  const keyBefore = (i) => { while (!h.chunk[i][1]) i--; return i }
  const gop = h.chunk.reduce((a, c, i) => (c[1] ? { l: i, m: Math.max(a.m, i - a.l) } : a), { l: 0, m: 0 }).m + 5; let next = -1; const feed = () => { if (dead) return; if (next < 0 || (ahead(next) > 40 && ahead(next) < n - gop)) next = keyBefore(want); while (vd.decodeQueueSize < 10 && busy < 16 && (ahead(next) < 5 || ahead(next) >= n - gop)) { if (off[next + 1] > have) break; vd.decode(new EncodedVideoChunk({ type: h.chunk[next][1] ? 'key' : 'delta', timestamp: next * 1000, data: buf.subarray(off[next], off[next + 1]) })); busy++; next = (next + 1) % n } }
  let U8, UV; const upload = ({ i, a, lay, N12 }) => { let s = null; for (const x of slots) if (x.i < 0 || !inWindow(x.i)) { s = x; break } if (!s || slots.some((x) => x.i === i)) return; const g = G.g; g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.bindTexture(g.TEXTURE_2D, s.y.t); g.pixelStorei(g.UNPACK_ROW_LENGTH, lay[0].stride); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, w, hh, g.RED, g.UNSIGNED_BYTE, a.subarray(lay[0].offset)); g.generateMipmap(g.TEXTURE_2D)
    let uv, st; if (N12) { uv = a.subarray(lay[1].offset); st = lay[1].stride / 2 } else { UV ??= new Uint8Array((w * hh) / 2); const p = lay[1].offset, q = lay[2].offset; for (let y = 0, k = 0; y < hh / 2; y++) { let c = p + y * lay[1].stride, d = q + y * lay[2].stride; for (let x = 0; x < w / 2; x++) { UV[k++] = a[c++]; UV[k++] = a[d++] } } uv = UV; st = w / 2 }
    g.bindTexture(g.TEXTURE_2D, s.b.t); g.pixelStorei(g.UNPACK_ROW_LENGTH, st); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, w / 2, hh / 2, g.RG, g.UNSIGNED_BYTE, uv); g.generateMipmap(g.TEXTURE_2D); g.pixelStorei(g.UNPACK_ROW_LENGTH, 0); s.i = i; first() }
  let shown = null
  return { ready, late: 0, at(t) { const f = wrap(t) * fps; want = Math.floor(f) % n; feed(); let k = 0; while (queue.length && k++ < 2) upload(queue.shift()); const A = slots.find((x) => x.i === want), B = slots.find((x) => x.i === (want + 1) % n); if (A && B) shown = { tF0: A.y, tF1: B.y, tB0: A.b, tB1: B.b, uMix: f - Math.floor(f) }; else { this.late++; if (A) shown = { tF0: A.y, tF1: A.y, tB0: A.b, tB1: A.b, uMix: 0 } } return shown ?? zero }, close() { dead = true; vd.close() } }
}
