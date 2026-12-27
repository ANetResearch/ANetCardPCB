// Small WebGL2 renderer: one skinned hand with the skin shading of the game in short form, a fish that bends and gives way, one shadow map.
const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`
const HAND_VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aD; layout(location=3) in vec4 aDN; layout(location=4) in vec2 aUV; layout(location=5) in uvec4 aI; layout(location=6) in vec4 aW; layout(location=7) in vec4 aFlex; layout(location=8) in vec4 aAo; layout(location=9) in float aDist;
uniform mat4 uVP; uniform vec3 uLo,uSz; uniform float uDp,uM; uniform vec4 uJ[111]; uniform float uFlex[16]; uniform mat3 uR; uniform vec3 uT; uniform vec4 uPl[23],uPw[23]; uniform float uSoft;
out vec3 vP,vN; out vec2 vUV; out vec4 vAo; out float vPr,vG,vZ; centroid out float vD;
void main(){ vD=aDist;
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
uniform vec3 KEY;
float shade(vec3 p,vec3 n){ vec4 q=uSM*vec4(p+n*.0014,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; float r=0.,a=hash(gl_FragCoord.xy)*6.283; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); for(int i=0;i<16;i++){ float f=sqrt((float(i)+.5)/16.),h=float(i)*2.39996; r+=texture(uS,vec3(s.xy+m*vec2(cos(h),sin(h))*f*.0052,s.z-.0011)); } return r/16.; }
vec3 sky(vec3 d,float r){ float y=d.y; vec3 c=mix(vec3(.36,.36,.36),vec3(.78,.86,.95),smoothstep(-.5-r,.7+r,y)); float b=smoothstep(.55-r*.5,.86+r*.3,dot(d,normalize(vec3(.7,.6,.55)))); return c+b*vec3(1.1,1.08,1.)*(1.-.65*r); }
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(l+v); float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),d=nh*nh*(a2-1.)+1.,k=a*.5; return a2/(3.1416*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k))*1.; }
vec3 bump(vec3 N,vec3 P,vec2 uv,vec2 s){ vec3 a=dFdx(P),b=dFdy(P); vec2 c=dFdx(uv),d=dFdy(uv); vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y; float m=max(dot(T,T),dot(B,B)); return normalize(N+(T*s.x+B*s.y)*(m>0.?inversesqrt(m):0.)); }
vec2 slope(sampler2D t,vec2 uv,float w){ vec2 z=vec2(textureSize(t,0)),p=1./z; return -vec2(texture(t,uv+vec2(p.x,0.)).r-texture(t,uv-vec2(p.x,0.)).r,texture(t,uv+vec2(0.,p.y)).r-texture(t,uv-vec2(0.,p.y)).r)*z*w; }
vec3 tone(vec3 c){ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`
const HAND_FS = `#version 300 es
precision highp float; ${NOISE}
in vec3 vP,vN; in vec2 vUV; in vec4 vAo; in float vPr,vG,vZ; centroid in float vD; out vec4 o; uniform sampler2D tC,tH,tM; uniform float uWet,uHeat,uIn; uniform vec3 uRamp[4]; ${LIGHT}
void main(){
 vec3 N=normalize(vN),V=normalize(uCam-vP); vec4 mk=texture(tM,vUV); float g=clamp(vG,0.,1.),dor=smoothstep(.45,.8,vAo.z),pal=1.-smoothstep(.2,.55,vAo.z),nail=smoothstep(.3,.7,mk.r);
 vec3 c=pow(texture(tC,vUV,uHeat>.5?-3.:-1.).rgb,vec3(2.2)); float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l),c,.8)*vec3(.98,1.02,1.06);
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
 col=tone(col*1.12); 
 float mmd=vD*1000.,e=clamp(fwidth(mmd),.05,1.2); if(uIn>.5){ if(mmd>-1.) discard; float y=.72+.5*dot(col,vec3(.3,.55,.15)); vec3 q=mix(uRamp[1],uRamp[2],smoothstep(-3.+e,-3.-e,mmd)); q=mix(q,uRamp[3],smoothstep(-6.+e,-6.-e,mmd)); o=vec4(q*y,.93); return; }
 if(uHeat>.5){ float y=dot(col,vec3(.3,.55,.15)); vec3 b=vec3(1.02,.99,.96)*y*.92+.03,q=b; q=mix(q,uRamp[0]*(.5+.85*y),smoothstep(3.+e,3.-e,mmd)*.85); q=mix(q,uRamp[1]*(.5+.85*y),smoothstep(e,-e,mmd)); q=mix(q,uRamp[2]*(.5+.85*y),smoothstep(-3.+e,-3.-e,mmd)); q=mix(q,uRamp[3]*(.5+.85*y),smoothstep(-6.+e,-6.-e,mmd)); col=q; } o=vec4(mix(col,uBg,smoothstep(.10,.215,vZ)),1.);
}`
const FISH_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aUV; uniform mat4 uVP,uW; uniform vec3 uLo,uSz,uSp[49],uSpine; uniform float uL,uGive; uniform vec4 uDn[23],uDc[23]; out vec3 vP,vN,vR; out vec2 vUV;
void main(){ vec3 p=uLo+aP.xyz*uSz; vR=vec3(p.xy,p.z+uSpine.z); float g=clamp((p.z-uSpine.x)*uSpine.y,0.,47.999); int i=int(g); vec3 a=mix(uSp[i],uSp[i+1],fract(g)); float c=cos(a.z),s=sin(a.z); vec3 q=vec3(a.x+p.x*c,p.y,a.y-p.x*s)*uL,n=vec3(aN.x*c+aN.z*s,aN.y,aN.z*c-aN.x*s);
 vec4 w=uW*vec4(q,1.); n=normalize(mat3(uW)*n); vec3 w0=w.xyz,m=vec3(0.); float top=0.; for(int k=0;k<23;k++){ if(uDc[k].w<=0.) continue; vec3 d=w0-uDc[k].xyz; float e=uDc[k].w*exp(-dot(d,d)*7000.); if(e>top){ top=e; m=uDn[k].xyz; } } w.xyz-=m*top; vP=w.xyz; vN=n; vUV=aUV; gl_Position=uVP*w; }`
const FISH_FS = `#version 300 es
precision highp float; ${NOISE} in vec3 vP,vN,vR; in vec2 vUV; out vec4 o; uniform sampler2D tC,tB; uniform mat4 uW; uniform float uWet,uFin,uGhost,uEnd,uZone,uGill[5]; uniform vec2 uTail; uniform vec3 uMark; ${LIGHT}
float gill(float v){ float g=clamp(v,0.,1.)*4.; int i=int(min(g,3.)); return mix(uGill[i],uGill[i+1],g-float(i)); }
void main(){ if(uGhost>.01&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)<uGhost*4.) discard; vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N; vec3 c; float met=.3,r=.36; vec4 t=texture(tC,vUV);
 if(uFin>1.5){ c=vec3(.012); met=0.; r=.12; } else if(uFin>.5){ c=t.rgb*t.rgb; met=0.; r=.45; if(vUV.x<.002||t.a<.45){ float e=vR.z-uEnd,y=(vR.y-uTail.x)/(uTail.y*mix(1.2,1.4,smoothstep(-.035,-.01,e))); if(e<-.05||e>.034||abs(y)>1.) discard; c=texture(tB,vec2(clamp(.985-abs(e)/uEnd,0.,.985),acos(clamp(y,-1.,1.))/3.1416)).rgb; c*=c; met=.3; r=.36; N=normalize(N*sqrt(1.-y*y)+mat3(uW)*vec3(0.,y*.8,0.)); } } else { c=t.rgb*t.rgb; vec2 q=vec2(vUV.x*300.,vUV.y*96.); float a=vn(q*2.); N=normalize(N+(a-.5)*.13); }
 float sh=shade(vP,N),nl=max(dot(N,KEY),0.); vec3 key=vec3(3.0,2.82,2.55); vec3 col=c*(1.-met*.4)*(key*(nl*.9+.05)*sh/3.1416+mix(vec3(.36),vec3(.74,.8,.88),N.y*.5+.5)*.78)*1.12; float f=pow(1.-max(dot(N,V),0.),5.); vec3 F=mix(vec3(.035),c*.7+.08,met)+f*.4; r=mix(r+.16,.17,uWet); col+=key*ggx(N,V,KEY,r)*sh*F*(.35+.8*uWet)+sky(reflect(-V,N),r)*F*(.35+.5*uWet);
 col=tone(col*1.08); if(uZone>.5&&uFin<.5){ float g=gill(vUV.y),in_=smoothstep(.004,-.004,vR.z-g),h=abs(fract((gl_FragCoord.x+gl_FragCoord.y)/uZone)-.5),e=smoothstep(.0045,.002,abs(vR.z-g)); col=mix(col,uMark,max(in_*smoothstep(.44,.47,h)*.75,e)); }
 o=vec4(col,1.); }`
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
  const hand = prog(HAND_VS, HAND_FS), handD = prog(HAND_VS, DEPTH_FS), fish = prog(FISH_VS, FISH_FS), fishD = prog(FISH_VS, DEPTH_FS)
  const T = {}; const af = gl.getExtension('EXT_texture_filter_anisotropic')
  for (const [k, img] of Object.entries(tex)) { const t = (T[k] = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); af && gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8) }
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b }
  const vh = gl.createVertexArray(); gl.bindVertexArray(vh)
  ;[['pos', 4, gl.UNSIGNED_SHORT, 1], ['nor', 4, gl.BYTE, 1], ['dpos', 4, gl.BYTE, 1], ['dnor', 4, gl.BYTE, 1], ['uv', 2, gl.UNSIGNED_SHORT, 1], ['wi', 4, gl.UNSIGNED_BYTE, 2], ['ww', 4, gl.UNSIGNED_BYTE, 1], ['flex', 4, gl.UNSIGNED_BYTE, 0], ['ao', 4, gl.UNSIGNED_BYTE, 1]].forEach(([k, n, t, m], i) => { buf(H[k]); gl.enableVertexAttribArray(i); m === 2 ? gl.vertexAttribIPointer(i, n, t, 0, 0) : gl.vertexAttribPointer(i, n, t, !!m, 0, 0) }); buf(H.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null)
  const db = gl.createBuffer(), nv = H.pos.length / 4; gl.bindVertexArray(vh); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nv).fill(1), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 1, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null)
  const loaded = (img, clamp_ = true) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); af && gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t }
  let F = null
  const makeFish = (d, skin, fins) => { const e = ((d.N - 3) * d.A) * 2, y0 = d.S[e + 1] / 5e4, y1 = d.S[e + d.A * 2 - 1] / 5e4; return { d, tail: [(y0 + y1) / 2, ((y0 - y1) / 2) * 1.02], tex: [loaded(skin), loaded(fins)], parts: d.mesh.map((m) => { const v = gl.createVertexArray(), at = d.at; gl.bindVertexArray(v); buf(new Uint16Array(d.raw, at + m.pos, m.n * 4)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 0, 0); buf(new Int8Array(d.raw, at + m.nor, m.n * 4)); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0); buf(new Uint16Array(d.raw, at + m.uv, m.n * 2)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 0, 0); buf(new Uint16Array(d.raw, at + m.idx, m.ni), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { v, n: m.ni, lo: m.lo, sz: m.hi.map((h, i) => h - m.lo[i]) } }) } }
  const SZ = 1536, dt = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const M = H.meta, fx = new Float32Array(16), size = M.hi.map((v, i) => v - M.lo[i]); let SM, KEY
  const bindT = (u, list) => list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); u[n] && gl.uniform1i(u[n], i) })
  const common = (P, s) => { const u = P.u; gl.uniform3fv(u.uCam, s.cam); gl.uniform3fv(u.uBg, s.bg); gl.uniform3fv(u.KEY, KEY); gl.uniformMatrix4fv(u.uSM, false, SM); u.uWet && gl.uniform1f(u.uWet, s.wet) }
  const drawHand = (P, vp, h, s) => { const u = P.u, t = h.touch; gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uLo, M.lo); gl.uniform3fv(u.uSz, size); gl.uniform1f(u.uDp, M.dp); gl.uniform1f(u.uM, h.m); gl.uniform4fv(u.uJ, h.rig.M); gl.uniform1fv(u.uFlex, h.rig.flex(h.grip.q, fx)); gl.uniformMatrix3fv(u.uR, false, new Float32Array(h.R)); gl.uniform3fv(u.uT, new Float32Array(h.P)); gl.uniform4fv(u.uPl, t.plane); gl.uniform4fv(u.uPw, t.spot); gl.uniform1f(u.uSoft, s.soft); gl.frontFace(h.m < 0 ? gl.CW : gl.CCW); gl.bindVertexArray(vh); gl.drawElements(gl.TRIANGLES, H.idx.length, gl.UNSIGNED_SHORT, 0); gl.frontFace(gl.CCW) }
  const drawFish = (P, vp, s, list) => { const u = P.u, f = s.fish, d = F.d; gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uW, false, f.root.matrixWorld.elements); gl.uniform3fv(u.uSp, s.spine); gl.uniform3f(u.uSpine, f.zLo, 48 / (f.zHi - f.zLo), d.pivot); gl.uniform1f(u.uL, f.L); gl.uniform4fv(u.uDn, s.dentN); gl.uniform4fv(u.uDc, s.dentC); for (const k of list) { const m = F.parts[k]; gl.uniform3fv(u.uLo, m.lo); gl.uniform3fv(u.uSz, m.sz); if (u.uFin) { gl.uniform1f(u.uFin, k); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, F.tex[k === 1 ? 1 : 0]) } gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0) } }
  return {
    makeFish, use(f) { F = f }, dist(a) { gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a) },
    draw(s) {
      const w = canvas.width, h = canvas.height, vp = (this.vp = mm(mm(persp(s.fov, w / h, 0.05, 4), look(s.eye, s.at)), s.turn)); KEY = s.key; SM = mm(ortho(s.reach, 0.1, 1.7), look(KEY.map((v, i) => v * 0.9 + s.mid[i]), s.mid))
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2)
      gl.useProgram(handD.p); drawHand(handD, SM, s.hand, s); gl.useProgram(fishD.p); s.gone || drawFish(fishD, SM, s, [0]); gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(...s.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      if (!s.gone) { gl.useProgram(fish.p); common(fish, s); gl.uniform1f(fish.u.uGhost, 0); gl.uniform1f(fish.u.uZone, s.zone); gl.uniform1fv(fish.u.uGill, F.d.gill); gl.uniform1f(fish.u.uEnd, F.d.tEnd); gl.uniform2fv(fish.u.uTail, F.tail); gl.uniform3fv(fish.u.uMark, s.mark); bindT(fish.u, [['tC', F.tex[0]], ['uS', dt], ['tB', F.tex[0]]]); drawFish(fish, vp, s, [0, 1]) }
      gl.useProgram(hand.p); common(hand, s); gl.uniform1f(hand.u.uHeat, +s.heat); gl.uniform1f(hand.u.uIn, 0); gl.uniform3fv(hand.u.uRamp, s.ramp); bindT(hand.u, [['tC', T.hand_c], ['uS', dt], ['tH', T.hand_h], ['tM', T.hand_m]]); drawHand(hand, vp, s.hand, s)
      if (s.heat && !s.gone) { gl.uniform1f(hand.u.uIn, 1); gl.depthFunc(gl.GREATER); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); drawHand(hand, vp, s.hand, s); gl.disable(gl.BLEND); gl.depthFunc(gl.LEQUAL); gl.depthMask(true) }
      gl.bindVertexArray(null)
    },
    project(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5] },
  }
}
