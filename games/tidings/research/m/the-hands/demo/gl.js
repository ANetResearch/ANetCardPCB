// Small WebGL2 renderer for the page: skinned hands with the skin shading of the game in short form, the letter, the fish, one shadow map.
import { LETTER, FINS } from './hold.js'
const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`
const HAND_VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aD; layout(location=3) in vec4 aDN; layout(location=4) in vec2 aUV; layout(location=5) in uvec4 aI; layout(location=6) in vec4 aW; layout(location=7) in vec4 aFlex; layout(location=8) in vec4 aAo;
uniform mat4 uVP; uniform vec3 uLo,uSz; uniform float uDp,uM; uniform vec4 uJ[111]; uniform float uFlex[16]; uniform mat3 uR; uniform vec3 uT; uniform vec4 uPl[23],uPw[23]; uniform float uSoft;
out vec3 vP,vN; out vec2 vUV; out vec4 vAo; out float vPr,vG,vZ;
void main(){
 float g=mix(uFlex[int(aFlex.x+.5)],uFlex[int(aFlex.y+.5)],aFlex.z/255.); vec3 p=uLo+aP.xyz*uSz; vZ=p.z; p+=aD.xyz*uDp*g; vec3 n=normalize(mix(aN.xyz,aDN.xyz,g)); vG=g; vAo=aAo; vUV=aUV;
 vec4 q=vec4(p,1.); vec3 s=vec3(0.),m=vec3(0.); for(int k=0;k<4;k++){ int i=int(aI[k])*3; vec4 a=uJ[i],b=uJ[i+1],c=uJ[i+2]; s+=aW[k]*vec3(dot(a,q),dot(b,q),dot(c,q)); m+=aW[k]*vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)); }
 vec3 t=(uT+uR*s)*vec3(uM,1.,1.); n=normalize(uR*m)*vec3(uM,1.,1.);
 vPr=0.; vec3 t0=t; // the skin gives way at every pad plane, bulges a little beside it, and loses blood
 if(aFlex.w>90.){ for(int k=0;k<2;k++){ int i=int((k==0?aFlex.x:aFlex.y)+.5); vec4 a=uPl[i],b=uPw[i]; if(b.w>0.){ vec3 d=t0-b.xyz; float h=dot(t,a.xyz)-a.w,w=b.w*exp(-dot(d,d)*5200.); if(h<0.) t-=uSoft*a.xyz*max(h,-.0042)*min(1.,w*1.6)*smoothstep(.15,-.45,dot(n,a.xyz)); t+=uSoft*(d-a.xyz*dot(d,a.xyz))*.05*w*smoothstep(.006,0.,h)*(k==0?1.:.4); vPr=max(vPr,w*smoothstep(.0024,-.0006,h)*smoothstep(.25,-.4,dot(n,a.xyz))); } } }
 else for(int i=15;i<23;i++){ vec4 a=uPl[i],b=uPw[i]; if(b.w>0.){ vec3 d=t0-b.xyz; float h=dot(t,a.xyz)-a.w,w=b.w*exp(-dot(d,d)*2600.); if(h<0.) t-=uSoft*a.xyz*max(h,-.006)*min(1.,w*1.2)*smoothstep(.15,-.45,dot(n,a.xyz)); vPr=max(vPr,w*smoothstep(.0024,-.0006,h)*smoothstep(.25,-.4,dot(n,a.xyz))); } }
 vPr*=uSoft; vP=t; vN=n; gl_Position=uVP*vec4(t,1.);
}`
const LIGHT = `
uniform vec3 uCam,uBg; uniform mat4 uSM; uniform highp sampler2DShadow uS; uniform float uDark;
const vec3 KEY=normalize(vec3(-.55,.95,.75));
float shade(vec3 p,vec3 n){ vec4 q=uSM*vec4(p+n*.0014,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; float r=0.,a=hash(gl_FragCoord.xy)*6.283; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); for(int i=0;i<16;i++){ float f=sqrt((float(i)+.5)/16.),h=float(i)*2.39996; r+=texture(uS,vec3(s.xy+m*vec2(cos(h),sin(h))*f*.0052,s.z-.0011)); } return r/16.; }
vec3 sky(vec3 d,float r){ float y=d.y; vec3 c=mix(vec3(.36,.36,.36),vec3(.78,.86,.95),smoothstep(-.5-r,.7+r,y)); float b=smoothstep(.55-r*.5,.86+r*.3,dot(d,normalize(vec3(.7,.6,.55)))); return c+b*vec3(1.1,1.08,1.)*(1.-.65*r); }
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(l+v); float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(3.1416*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k))*1.; }
vec3 bump(vec3 N,vec3 P,vec2 uv,vec2 s){ vec3 a=dFdx(P),b=dFdy(P); vec2 c=dFdx(uv),d=dFdy(uv); vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y; float m=max(dot(T,T),dot(B,B)); return normalize(N+(T*s.x+B*s.y)*(m>0.?inversesqrt(m):0.)); }
vec2 slope(sampler2D t,vec2 uv,float w){ vec2 z=vec2(textureSize(t,0)),p=1./z; return -vec2(texture(t,uv+vec2(p.x,0.)).r-texture(t,uv-vec2(p.x,0.)).r,texture(t,uv+vec2(0.,p.y)).r-texture(t,uv-vec2(0.,p.y)).r)*z*w; }
vec3 tone(vec3 c){ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`
const HAND_FS = `#version 300 es
precision highp float; ${NOISE}
in vec3 vP,vN; in vec2 vUV; in vec4 vAo; in float vPr,vG,vZ; out vec4 o; uniform sampler2D tC,tH,tM; uniform float uWet,uHeat; uniform vec3 uMark; ${LIGHT}
void main(){
 vec3 N=normalize(vN),V=normalize(uCam-vP); vec4 mk=texture(tM,vUV); float g=clamp(vG,0.,1.),dor=smoothstep(.45,.8,vAo.z),pal=1.-smoothstep(.2,.55,vAo.z),nail=smoothstep(.3,.7,mk.r);
 vec3 c=pow(texture(tC,vUV).rgb,vec3(2.2)); float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,.8)*vec3(.98,1.02,1.06);
 c=mix(c,c*vec3(1.1,1.17,1.16)+.012,dor*g*vAo.w*.75*(1.-nail)); c*=mix(vec3(1.),vec3(.86,.7,.66),mk.b*pal*g*.8);
 float r=smoothstep(.12,.42,vPr)*(1.-smoothstep(.45,.85,vPr)); c=mix(c,c*vec3(1.16,1.26,1.24)+.014,smoothstep(.45,.95,vPr)*.8); c*=mix(vec3(1.),vec3(1.05,.86,.84),r*.7);
 vec2 s=slope(tH,vUV,3.8e-4)*(1.-.62*dor*g*vAo.w+.8*pal*g*mk.b)*mix(1.,.45,nail); vec3 n=bump(N,vP,vUV,s*1.5);
 float ao=mix(vAo.x,vAo.y,g)*(1.-.35*mk.b*pal*g)*(1.-.55*smoothstep(.3,1.,vPr)); vec2 mm=vUV*380.; float wn=vn(mm*.055)*.6+vn(mm*.17+7.)*.28+vn(mm*.5+3.)*.12,wet=uWet<.01?0.:smoothstep(wn-.1,wn+.16,uWet*1.25-.12);
 float rough=mix(.56-.07*mk.g,.27,nail); rough=mix(rough,.38,wet); float sh=shade(vP,N),nl=dot(n,KEY),ng=dot(N,KEY);
 vec3 w=vec3(.165,.105,.075),d=clamp((vec3(mix(nl,ng,.6),mix(nl,ng,.34),mix(nl,ng,.18))+w)/((1.+w)*(1.+w)),0.,1.); vec3 key=vec3(3.0,2.82,2.55);
 vec3 E=key*d*pow(vec3(max(sh,1e-3)),vec3(.82,.95,1.))/3.1416; vec3 amb=mix(vec3(.34,.33,.33),vec3(.74,.8,.88),n.y*.5+.5)*.72*pow(vec3(ao),vec3(.9,1.,1.05));
 vec3 L2=normalize(vec3(.8,.25,.35)); E+=vec3(.55,.6,.66)*clamp(dot(n,L2)*.8+.2,0.,1.)*ao*.32;
 vec3 col=c*(E+amb); float F=.028+.97*pow(1.-max(dot(n,V),0.),5.)*(1.-rough*.7); vec3 sp=key*ggx(n,V,KEY,rough)*sh*(F+.012); if(wet>0.){ vec3 h=normalize(KEY+V); sp+=key*wet*.02*pow(max(dot(n,h),0.),380.)*13.*sh; }
 vec3 R=reflect(-V,n); sp+=sky(R,rough)*F*ao*mix(.45,.8,wet); col+=sp;
 col=tone(col*1.12); if(uHeat>.5){ float y=dot(col,vec3(.3,.55,.15)),h=smoothstep(.04,.62,vPr); col=mix(mix(vec3(y),col,.45),uMark*(.42+.75*y),h*.92); } o=vec4(mix(col,uBg,smoothstep(.10,.215,vZ)),1.);
}`
const SOLID_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV; uniform mat4 uVP,uW; out vec3 vP,vN; out vec2 vUV; void main(){ vec4 p=uW*vec4(aP,1.); vP=p.xyz; vN=mat3(uW)*aN; vUV=aUV; gl_Position=uVP*p; }`
const PAPER_FS = `#version 300 es
precision highp float; ${NOISE} in vec3 vP,vN; in vec2 vUV; out vec4 o; uniform sampler2D tC,tH; uniform float uWet,uGhost; ${LIGHT}
void main(){ vec4 t=texture(tC,vUV); if(t.a<.5) discard; if(uGhost>.01&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)<uGhost*4.) discard;
 vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N; vec3 n=bump(N,vP,vUV,slope(tH,vUV,1.1e-3)); float sh=shade(vP,N); vec3 c=pow(t.rgb,vec3(2.2))*(1.-.1*uWet); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.72)*1.18; float nl=max(dot(n,KEY)*.85+.15,0.),th=max(dot(-n,KEY),0.)*.25;
 vec3 key=vec3(3.0,2.82,2.55),col=c*(key*(nl*sh+th)/3.1416+mix(vec3(.36,.35,.34),vec3(.74,.8,.88),n.y*.5+.5)*.7); float r=mix(.8,.42,uWet); col+=key*ggx(n,V,KEY,r)*sh*.04+sky(reflect(-V,n),r)*.03; o=vec4(tone(col*1.05),1.); }`
const FISH_FS = `#version 300 es
precision highp float; ${NOISE} in vec3 vP,vN; in vec2 vUV; out vec4 o; uniform sampler2D tC; uniform float uWet,uFin,uGhost; ${LIGHT}
void main(){ if(uGhost>.01&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)<uGhost*4.) discard; vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N; vec3 c; float met=.35,r=.34;
 if(uFin>.5){ float k=.5+.5*sin(vUV.x*1100.); c=mix(vec3(.13,.17,.17),vec3(.24,.28,.27),k*.7); met=0.; r=.45; } else { c=pow(texture(tC,vec2(vUV.x,vUV.y)).rgb,vec3(2.2)); vec2 q=vec2(vUV.x*300.,vUV.y*96.); float a=vn(q*2.); N=normalize(N+(a-.5)*.16); }
 float sh=shade(vP,N),nl=max(dot(N,KEY),0.); vec3 key=vec3(3.0,2.82,2.55); vec3 col=c*(1.-met*.5)*(key*(nl*.9+.05)*sh/3.1416+mix(vec3(.34),vec3(.74,.8,.88),N.y*.5+.5)*.72); float f=pow(1.-max(dot(N,V),0.),5.); vec3 F=mix(vec3(.035),c*.75+.1,met)+f*.5; r=mix(r,.2,uWet*.6); col+=key*ggx(N,V,KEY,r)*sh*F+sky(reflect(-V,N),r)*F*.75; o=vec4(mix(tone(col*1.1),uBg,uFin*.38),1.); }`
const DEPTH_FS = `#version 300 es
precision mediump float; void main(){}`
const mm = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const look = (e, t) => { const z = nrm(e.map((v, i) => v - t[i])), x = nrm(crs([0, 1, 0], z)), y = crs(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]) }
const persp = (f, a, n, r) => { const k = 1 / Math.tan(f / 2); return new Float32Array([k / a, 0, 0, 0, 0, k, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0]) }
const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1])

export async function renderer(canvas, H, tex) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /still/.test(location.search) }); if (!gl) return null
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x) } gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a) } return { p, u } }
  const hand = prog(HAND_VS, HAND_FS), handD = prog(HAND_VS, DEPTH_FS), paper = prog(SOLID_VS, PAPER_FS), fish = prog(SOLID_VS, FISH_FS), solidD = prog(SOLID_VS, DEPTH_FS)
  const T = {}; const af = gl.getExtension('EXT_texture_filter_anisotropic')
  for (const [k, img] of Object.entries(tex)) { const t = (T[k] = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); af && gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8) }
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b }
  const vh = gl.createVertexArray(); gl.bindVertexArray(vh)
  ;[['pos', 4, gl.UNSIGNED_SHORT, 1], ['nor', 4, gl.BYTE, 1], ['dpos', 4, gl.BYTE, 1], ['dnor', 4, gl.BYTE, 1], ['uv', 2, gl.UNSIGNED_SHORT, 1], ['wi', 4, gl.UNSIGNED_BYTE, 2], ['ww', 4, gl.UNSIGNED_BYTE, 1], ['flex', 4, gl.UNSIGNED_BYTE, 0], ['ao', 4, gl.UNSIGNED_BYTE, 1]].forEach(([k, n, t, m], i) => { buf(H[k]); gl.enableVertexAttribArray(i); m === 2 ? gl.vertexAttribIPointer(i, n, t, 0, 0) : gl.vertexAttribPointer(i, n, t, !!m, 0, 0) }); buf(H.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null)
  const mesh = (P, N, U, I) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); [[P, 3], [N, 3], [U, 2]].forEach(([d, n], i) => { buf(new Float32Array(d)); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0) }); buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { v, n: I.length } }
  const grid = (nx, ny, f, I = [], base = 0) => { const P = [], N = [], U = []; const p = (i, j) => f(i / nx, j / ny); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = p(i, j), e = 0.01, b = f(Math.min(1, i / nx + e), j / ny).p, c = f(Math.max(0, i / nx - e), j / ny).p, d = f(i / nx, Math.min(1, j / ny + e)).p, g = f(i / nx, Math.max(0, j / ny - e)).p; P.push(...a.p); N.push(...nrm(crs(b.map((v, k) => v - c[k]), d.map((v, k) => v - g[k])))); U.push(...a.u); if (i < nx && j < ny) { const o = base + j * (nx + 1) + i; I.push(o, o + 1, o + nx + 1, o + 1, o + nx + 2, o + nx + 1) } } return { P, N, U, I } }
  // letter: two puffed sheets, bent like the one in the game
  const { wide: W, high: Q, thick: D } = LETTER, lp = { P: [], N: [], U: [], I: [] }
  for (const s of [1, -1]) { const g = grid(56, 36, (u, v) => { const x = (u - 0.5) * W * s, y = (0.5 - v) * Q, e = Math.min(1, (W / 2 - Math.abs(x)) / 0.012) * Math.min(1, (Q / 2 - Math.abs(y)) / 0.012); return { p: [x, y, s * (D / 2) * (0.12 + 0.88 * Math.sqrt(Math.max(0, e))) - 0.004 * ((x * x * 4) / (W * W) - 0.33)], u: [u, v] } }, lp.I, lp.P.length / 3); lp.N.push(...g.N.map((v) => -v)); lp.P.push(...g.P); lp.U.push(...g.U) }
  const letter = mesh(lp.P, lp.N, lp.U, lp.I)
  let body = null, fins = null
  const makeFish = (f) => {
    const L = f.L, sec = (t, a) => { const F = f.F; F.row(t); const y = (F.top + F.bot) / 2 + ((F.top - F.bot) / 2) * Math.cos(a) * 0.9995; return [Math.sign(Math.sin(a)) * F.skinX(t, y) * L, y * L, (t - f.pivot) * L] }
    const g = grid(120, 64, (u, v) => { const t = 0.0005 + u ** 1.25 * 0.9592, a = v * Math.PI * 2; return { p: sec(t, a), u: [t, a < Math.PI ? a / Math.PI : 2 - a / Math.PI] } }); body = mesh(g.P, g.N, g.U, g.I)
    const P = [], N = [], U = [], I = []; for (const o of FINS) { const b = P.length / 3, fan = o.length === 10 ? [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 9], [4, 5, 9], [5, 6, 9], [6, 7, 9], [7, 8, 9]] : o.slice(2).map((_, i) => [0, i + 1, i + 2]); for (const [t, y] of o) (P.push(0, y * L, (t - f.pivot) * L), N.push(1, 0, 0), U.push(t - y * 0.5, y)); for (const x of fan) I.push(...x.map((k) => k + b)) } fins = mesh(P, N, U, I)
  }
  const SZ = 1536, dt = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const K = nrm([-0.55, 0.95, 0.75]), SM = mm(ortho(0.25, 0.1, 1.1), look(K.map((v) => v * 0.6), [0, -0.03, 0])), M = H.meta, fx = new Float32Array(16), size = M.hi.map((v, i) => v - M.lo[i])
  const bindT = (u, list) => list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); u[n] && gl.uniform1i(u[n], i) })
  const common = (P, s) => { const u = P.u; gl.uniform3fv(u.uCam, s.cam); gl.uniform3fv(u.uBg, s.bg); gl.uniformMatrix4fv(u.uSM, false, SM); u.uWet && gl.uniform1f(u.uWet, s.wet) }
  const drawHand = (P, vp, h, s) => { const u = P.u, t = h.touch; gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uLo, M.lo); gl.uniform3fv(u.uSz, size); gl.uniform1f(u.uDp, M.dp); gl.uniform1f(u.uM, h.m); gl.uniform4fv(u.uJ, h.rig.M); gl.uniform1fv(u.uFlex, h.rig.flex(h.grip.q, fx)); gl.uniformMatrix3fv(u.uR, false, new Float32Array(h.R)); gl.uniform3fv(u.uT, new Float32Array(h.P)); gl.uniform4fv(u.uPl, t.plane); gl.uniform4fv(u.uPw, t.spot); gl.uniform1f(u.uSoft, s.soft); gl.frontFace(h.m < 0 ? gl.CW : gl.CCW); gl.bindVertexArray(vh); gl.drawElements(gl.TRIANGLES, H.idx.length, gl.UNSIGNED_SHORT, 0); gl.frontFace(gl.CCW) }
  const drawSolid = (P, vp, w, m) => { gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniformMatrix4fv(P.u.uW, false, w); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0) }
  return {
    makeFish,
    draw(s) {
      const w = canvas.width, h = canvas.height, vp = mm(persp(s.fov, w / h, 0.05, 4), look(s.cam, s.at)); s.off && (vp[8] += 0); this.vp = vp
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2)
      gl.useProgram(handD.p); for (const a of s.hands) drawHand(handD, SM, a, s); gl.useProgram(solidD.p); if (!s.hide) s.letter ? drawSolid(solidD, SM, s.world, letter) : (drawSolid(solidD, SM, s.world, body), drawSolid(solidD, SM, s.world, fins)); gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(...s.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      const P = s.letter ? paper : fish; gl.useProgram(P.p); common(P, s); gl.uniform1f(P.u.uGhost, s.ghost); bindT(P.u, [['tC', s.letter ? T.letter_c : T.fish], ['uS', dt], ['tH', T.letter_h]]); if (!s.hide) s.letter ? drawSolid(P, vp, s.world, letter) : (gl.uniform1f(P.u.uFin, 0), drawSolid(P, vp, s.world, body), gl.uniform1f(P.u.uFin, 1), drawSolid(P, vp, s.world, fins))
      gl.useProgram(hand.p); common(hand, s); gl.uniform1f(hand.u.uHeat, +s.hide); gl.uniform3fv(hand.u.uMark, s.mark); bindT(hand.u, [['tC', T.hand_c], ['uS', dt], ['tH', T.hand_h], ['tM', T.hand_m]]); for (const a of s.hands) drawHand(hand, vp, a, s); gl.bindVertexArray(null)
    },
    project(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5] },
  }
}
