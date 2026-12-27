// A cut through the sea of Tidings. The spectrum, the four transforms, the folding, the foam and the wake field are the shaders of the game, shortened; sky and tone curve are simpler here.
export const COARSE = matchMedia('(pointer:coarse)').matches, NN = COARSE ? 128 : 256, AT = NN * 2, LL = [733, 127, 23, 4.3], KC = [1e-4, ...[1, 2, 3].map((i) => (2 * Math.PI * 5.3) / LL[i]), 1e4]
const G = 9.81, TAU = Math.PI * 2, ST = 73e-6, T0 = TAU / 1024, NW = COARSE ? 256 : 512, WS = NW * 0.4, FN = 512, FS = 204.8
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
// ---- numbers: the same formulas as the shader, for the curve and the thresholds
const om = (k) => Math.sqrt(G * k + ST * k ** 3)
const jon = (w, Hs, Tp, g) => { const p = TAU / Tp, s = w <= p ? 0.07 : 0.09, r = Math.exp(-((w - p) ** 2) / (2 * s * s * p * p)), q = (p / w) ** 4; return ((0.3125 * Hs * Hs * q) / w) * Math.exp(-1.25 * q) * (1 - 0.287 * Math.log(g)) * g ** r }
const narrow = (U) => 1 + 1.3 * sm(12, 20, U), tail = (U) => 1.3 * sm(12, 20, U), extra = (r, U) => 1 + tail(U) * sm(1, 2.1, r) * (1 - sm(2.8, 6, r))
const short = (U) => { const t = Math.max(U, 0.5) * Math.sqrt((0.8 + 0.065 * U) * 0.001), n = 0.01 * (t < 0.23 ? 1 + Math.log(t / 0.23) : 1 + 3 * Math.log(t / 0.23)), r = Math.min(1, Math.max(0, (U - 0.4) / 1.1)); return 0.5 * Math.min(0.045, Math.max(6e-4, n)) * r * r }
const rip = (k, U) => short(U) * Math.exp(-0.25 * (k / 370 - 1) ** 2) * sm(3, 40, k)
/** Height variance per unit of ln k. */
export const varAt = (k, s) => { const w = om(k), dw = (G + 3 * ST * k * k) / (2 * w); return ((s.Hs > 0.001 ? jon(w, s.Hs, s.Tp, 3.3) * extra((w * s.Tp) / TAU, s.U) : 0) + (s.sw > 0.001 ? jon(w, s.sw, s.swT, 5) : 0)) * dw * k * Math.exp(-k * k * 11e-6) + rip(k, s.U) / (k * k) }
const FIT = [[3, 0.5], [5, 0.46], [7, 0.42], [10, 0.28], [13, 0.26], [15, 0.25], [20, 0.265], [22, 0.225], [26, 0.17]]
const fit = (U) => { let i = 0; while (i < FIT.length - 2 && U > FIT[i + 1][0]) i++; const [a, b] = FIT[i], [c, d] = FIT[i + 1]; return b * (d / b) ** Math.min(1, Math.max(0, (U - a) / (c - a))) }
/** Share of the sea that breaks, and the folding below which it does. */
export function stats(s, gain = 1) {
  let r = 0, h = 0, a = 0, m0 = 0; const st = Math.log(420 / 0.002) / 200; for (let i = 0; i < 200; i++) { const k = 0.002 * Math.exp((i + 0.5) * st), v = varAt(k, s) * st; m0 += v; if (k < KC[3]) r += v * k * k; if (k < KC[1]) { h += v; a += k * v } }
  const W = Math.min(0.35, 384e-8 * s.U ** 3.41), l = (0.62 * sm(6, 17, s.U)) / Math.max(4 * Math.sqrt(h), 0.3), sd = Math.sqrt(s.chop ** 2 * r + 2 * s.chop * l * a + l * l * h)
  const e = Math.min(0.2, Math.max(1e-7, W * gain * fit(s.U) * Math.min(1, (8.5 / Math.max(s.Tp, 1)) ** 2))), n = Math.sqrt(-2 * Math.log(e)), i = Math.min(1, Math.max(0, (s.U - 3.4) / 1.6)), j = Math.min(1, Math.max(0, (s.Hs - 0.14) / 0.26))
  return { W: W * gain, J: gain ? 1 - sd * (n - (2.30753 + 0.27061 * n) / (1 + 0.99229 * n + 0.04481 * n * n)) : -9, crest: l, on: i * i * (3 - 2 * i) * j * j * (3 - 2 * j), Hm: 4 * Math.sqrt(m0) }
}
// ---- shaders
const f = (x) => (Number.isInteger(+x) ? (+x).toFixed(1) : String(x)), HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define NN ${NN}
#define PI 3.14159265
const float LL[4]=float[4](${LL.map(f)}); const float KC[5]=float[5](${KC.map((x) => x.toFixed(6))});
float ss(float a,float b,float x){ return smoothstep(a,b,x); }`
const SPEC = `
uniform vec4 uA,uB,uC,uBand;
float omegaK(float k){ return sqrt(9.81*k+${ST}*k*k*k); }
float omegaQ(float k){ return max(floor(omegaK(k)/${T0.toFixed(9)}+.5),1.)*${T0.toFixed(9)}; }
float jonswap(float w,float Hs,float Tp,float gam){ float wp=6.2831853/Tp,sg=w<=wp?.07:.09,r=exp(-(w-wp)*(w-wp)/(2.*sg*sg*wp*wp)),A=1.-.287*log(gam),q=wp/w,q4=q*q*q*q; return .3125*Hs*Hs*q4/w*exp(-1.25*q4)*A*pow(gam,r); }
float normS(float s){ float s2=s*s,s3=s2*s,s4=s3*s; return s<5.?-.000564*s4+.00776*s3-.044*s2+.192*s+.163:-4.80e-8*s4+1.07e-5*s3-9.53e-4*s2+5.90e-2*s+3.93e-1; }
float spreadD(float th,float s){ return normS(s)*pow(abs(cos(th*.5)),2.*s); }
float seaS(vec2 k){ float kl=length(k),w=omegaK(kl),th=atan(k.y,k.x==0.?1e-7:k.x),dw=(9.81+3.*${ST}*kl*kl)/(2.*w),s=0.;
if(uA.x>.001){ float r=w/(6.2831853/uA.y),sp=(r<1.?6.97*pow(r,4.06):9.77*pow(r,-2.))*uC.z+.35*step(1.,r); s+=jonswap(w,uA.x,uA.y,3.3)*(1.+uC.w*ss(1.,2.1,r)*(1.-ss(2.8,6.,r)))*spreadD(th-uA.z,sp); }
if(uA.w>.001) s+=jonswap(w,uA.w,uB.x,5.)*spreadD(th-uB.y,32.);
float x=kl/370.-1.,sh=uC.x*exp(-.25*x*x)*ss(3.,40.,kl)/(kl*kl*kl*kl)*spreadD(th-uA.z,.9); return (s*dw/kl+sh)*exp(-kl*kl*1.1e-5); }`
const IDX = `ivec2 px=ivec2(gl_FragCoord.xy),tl=px/NN,q=px-tl*NN; int c=tl.x+tl.y*2; ivec2 n=ivec2(q.x<NN/2?q.x:q.x-NN,q.y<NN/2?q.y:q.y-NN); float dk=6.2831853/LL[c]; vec2 k=vec2(n)*dk; float kl=length(k);`
const CM = `vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 I(vec2 a){ return vec2(-a.y,a.x); }`
const INIT = SPEC + `uniform sampler2D t0; out vec4 o;
float amp(vec2 k,float dk,int c){ float kl=length(k); return kl<KC[c]||kl>=KC[c+1]?0.:uBand[c]*sqrt(seaS(k)*dk*dk*.25); }
void main(){ ${IDX} if(kl<1e-6||q.x==NN/2||q.y==NN/2){ o=vec4(0); return; } ivec2 m=ivec2((NN-q.x)%NN,(NN-q.y)%NN)+tl*NN; o=vec4(texelFetch(t0,px,0).rg*amp(k,dk,c),texelFetch(t0,m,0).rg*amp(-k,dk,c))*64.; }`
const TURN = SPEC + CM + `uniform sampler2D t0; uniform float uT; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ${IDX} vec4 h0=texelFetch(t0,px,0)/64.; if(kl<1e-6||h0==vec4(0)){ o0=o1=vec4(0); return; } float p=mod(omegaQ(kl)*uT,6.2831853); vec2 e=vec2(cos(p),sin(p)),h=cm(h0.xy,vec2(e.x,-e.y))+cm(vec2(h0.z,-h0.w),e),u=k/kl;
vec2 dx=I(h)*u.x,dz=I(h)*u.y,dxz=-h*k.x*u.y,hx=I(h)*k.x,hz=I(h)*k.y,dxx=-h*k.x*u.x,dzz=-h*k.y*u.y; o0=vec4(dx+I(dz),h+I(dxz)); o1=vec4(hx+I(hz),dxx+I(dzz)); }`
const FFT = (N, two) => `uniform sampler2D t0,t1; uniform int uNs,uDir,uRad; uniform float uSign; layout(location=0) out vec4 o0; ${two ? 'layout(location=1) out vec4 o1;' : ''}
vec4 cm(vec4 a,vec2 w){ return vec4(a.x*w.x-a.y*w.y,a.x*w.y+a.y*w.x,a.z*w.x-a.w*w.y,a.z*w.y+a.w*w.x); }
void main(){ const int TN=${N}; ivec2 px=ivec2(gl_FragCoord.xy),base=(px/TN)*TN,p=px-base; int i=uDir==0?p.x:p.y,span=uNs*uRad,k=i%span,j=(i/span)*uNs+k%uNs; float a=uSign*6.283185307179586*float(k)/float(span); vec2 w=vec2(cos(a),sin(a)),u=vec2(1.,0.);
ivec2 e=uDir==0?ivec2(1,0):ivec2(0,1),b=base+(uDir==0?ivec2(j,p.y):ivec2(p.x,j)); e*=TN/uRad; o0=vec4(0.); ${two ? 'o1=vec4(0.);' : ''}
for(int m=0;m<uRad;m++){ o0+=cm(texelFetch(t0,b+e*m,0),u); ${two ? 'o1+=cm(texelFetch(t1,b+e*m,0),u);' : ''} u=vec2(u.x*w.x-u.y*w.y,u.x*w.y+u.y*w.x); } }`
const ASM = `uniform sampler2D t0,t1; uniform int uLay; uniform float uLam; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy)+ivec2(uLay&1,uLay>>1)*NN; vec4 a=texelFetch(t0,px,0),b=texelFetch(t1,px,0); o0=vec4(uLam*a.x,a.z,uLam*a.y,0.); o1=vec4(b.x,b.y,uLam*b.z,uLam*b.w); o2=vec4(b.x*b.x,b.y*b.y,b.x*b.y,uLam*a.w); }`
const FOAM = `uniform sampler2DArray tDisp,tDeriv,tMom; uniform sampler2D tPrev; uniform vec2 uAhead; uniform float uDt; uniform vec4 uJ,uStern; uniform float uWash; out vec4 o; vec4 at(ivec2 p){ return texelFetch(tPrev,p,0); }
void main(){ const float uTx=${f(FS / FN)}; const int n=${FN}; vec2 X=gl_FragCoord.xy*uTx-${f(FS / 2)}; vec2 dd=vec2(0.); float xz=0.,var=0.;
for(int i=0;i<3;i++){ float lod=clamp(log2(uTx*1.2*float(NN)/LL[i]),0.,8.),w=i==2?.85:1.; vec3 uv=vec3(X/LL[i]+.5/float(NN),float(i)); vec4 d=textureLod(tDeriv,uv,lod),m=textureLod(tMom,uv,lod); dd+=d.zw*w; xz+=m.w*w; var+=(max(m.x-d.x*d.x,0.)+max(m.y-d.y*d.y,0.))*w*w; }
float J=(1.+dd.x)*(1.+dd.y)-xz*xz,su=sqrt(var*.8)+.020,eta=uJ.w>0.?textureLod(tDisp,vec3((X-uAhead)/LL[0]+.5/float(NN),0.),0.).y:0.;
float z=clamp((uJ.x+uJ.w*eta-J)/su,-6.,6.),f=uJ.x<-5.?0.:1./(1.+exp(-1.5976*z-.07056*z*z*z)); ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=at(p),a=(at((p+ivec2(1,0))%n)+at((p+ivec2(n-1,0))%n)+at((p+ivec2(0,1))%n)+at((p+ivec2(0,n-1))%n))*.25;
c=mix(c,a,min(vec4(.05,.035,.11,0.)*4.*uDt/(uTx*uTx),vec4(.5))); f*=uJ.y;
if(uWash>0.){ vec2 q=X-uStern.xy; float l=dot(q,uStern.zw),t=dot(q,vec2(-uStern.w,uStern.z)); f+=uWash*exp(-l*l/1.6-t*t/.5); }
c.r=c.r*exp(-uDt/.95)+f*uDt*9.*(1.-.5*c.r); c.g=c.g/(1.+uDt*(.075+.16*c.g)/uJ.z)+f*uDt*2.6*(1.-.6*min(c.g,1.)); c.b=c.b*exp(-uDt/3.8)+f*uDt*3.2; o=vec4(min(c.rgb,vec3(1.15,1.15,1.8)),J); }`
const WIN = `uniform sampler2D t0; uniform float uDt; uniform vec4 uP[3],uQ[3]; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec2 X=(vec2(p)+.5)*.4-${f(WS / 2)},q=abs(X)/${f(WS / 2)}; float e=clamp((max(q.x,q.y)-.80)/.20,0.,1.),w=exp(-e*e*9.*uDt); vec4 s=texelFetch(t0,p,0),k=vec4(0.);
for(int i=0;i<3;i++){ if(uP[i].z<=0.) continue; vec2 d=X-uP[i].xy,ax=vec2(cos(uP[i].w),sin(uP[i].w)),l=vec2(dot(d,ax),dot(d,vec2(-ax.y,ax.x)))/vec2(uP[i].z,uQ[i].x); float r=dot(l,l); if(max(abs(l.x),abs(l.y))>1.) continue;
float m=uQ[i].w>.5?(1.-l.x*l.x*l.x*l.x)*(1.-l.y*l.y):pow(max(1.-r,0.),2.); k.y-=9.81*uQ[i].y*m*uDt; k.z+=r<1.?uQ[i].z*(m-.3333):0.; }
o=vec4(s.x*w,s.y*w+k.y,k.z,0.); }`
const WSTEP = CM + `uniform sampler2D t0; uniform float uDt; out vec4 o;
void main(){ const int NW=${NW}; ivec2 p=ivec2(gl_FragCoord.xy),m=(NW-p)%NW; vec4 A=texelFetch(t0,p,0),B=texelFetch(t0,m,0); vec2 z=A.xy,y=vec2(B.x,-B.y),H=.5*(z+y),P=-.5*I(z-y),Vv=.5*(A.zw+vec2(B.z,-B.w));
ivec2 n=ivec2(p.x<NW/2?p.x:p.x-NW,p.y<NW/2?p.y:p.y-NW); vec2 k=vec2(n)*${(TAU / WS).toFixed(9)}; float kl=length(k); if(kl<1e-6){ o=vec4(0.); return; } P+=Vv/kl;
float w=sqrt(9.81*kl+7.3e-5*kl*kl*kl),c=cos(w*uDt),s=sin(w*uDt),d=exp(-uDt*(.018+.0011*kl*kl))/float(NW*NW); vec2 h=(c*H+kl/w*s*P)*d,f=(c*P-w/kl*s*H)*d; bool ny=p.x==NW/2||p.y==NW/2; vec2 sx=ny?vec2(0.):I(h)*k.x,sz=ny?vec2(0.):I(h)*k.y; o=vec4(h+I(f),sx+I(sz)); }`
const COPY = `uniform sampler2D t0; out vec4 o; void main(){ o=texelFetch(t0,ivec2(gl_FragCoord.xy),0); }`
// the foam picture of the game: r web, g bubbles, a froth; every channel is made even afterwards, so that a threshold is a share of the area
const LACE = `out vec4 o;
vec4 h4(vec2 p,float per,float seed){ p=mod(p,per)+seed*17.; vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
float h1p(vec2 p,vec2 per){ p=mod(p,per); vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn2(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1p(i,per),h1p(i+vec2(1,0),per),f.x),mix(h1p(i+vec2(0,1),per),h1p(i+vec2(1,1),per),f.x),f.y); }
float fbm2t(vec2 p,float q,int oct){ vec2 per=vec2(q); float a=.5,s=0.,n=0.; for(int i=0;i<oct;i++){ s+=a*vn2(p,per); n+=a; p*=2.; per*=2.; a*=.5; } return s/n; }
vec3 wor(vec2 p,float per,float s){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec4 h=h4(i+g,per,s); vec2 r=g+.04+h.xy*.92-f; float d=dot(r,r); if(d<a){b=a;a=d;id=h.z;} else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
vec2 curl(vec2 u,float f,float s){ float e=.35/f; return vec2(vn2((u+vec2(0.,e))*f+s*11.,vec2(f))-vn2((u-vec2(0.,e))*f+s*11.,vec2(f)),vn2((u-vec2(e,0.))*f+s*11.,vec2(f))-vn2((u+vec2(e,0.))*f+s*11.,vec2(f))); }
void main(){ vec2 u=gl_FragCoord.xy/1024.,w=vec2(fbm2t(u*5.,5.,5),fbm2t(u*5.+3.7,5.,5))-.5,w2=vec2(fbm2t(u*22.+1.,22.,3),fbm2t(u*22.+6.,22.,3))-.5,v=u+w*.10+w2*.012;
vec3 a=wor(v*8.,8.,1.),b=wor(v*19.+w,19.,2.),c=wor(v*47.+w*2.,47.,3.),d=wor(u*115.+w*3.,115.,4.); float low=fbm2t(u*4.+9.,4.,5),h1=(1.-exp(-a.y*4.2))*(.55+.6*a.z),h2=(1.-exp(-b.y*4.6))*(.35+.65*b.z),h3=1.-exp(-c.y*5.),h4_=1.-exp(-d.y*5.),web=1.-(h1*.58+h2*.38+h3*.20+h4_*.08)+(low-.5)*.52+(fbm2t(u*60.,60.,3)-.5)*.14;
vec2 q2=u; float fr=0.,am=.5,nn=0.,fq=5.; for(int i=0;i<7;i++){ q2+=curl(q2,fq,float(i)+1.)*(.60/fq); fr+=am*vn2(q2*fq+float(i)*5.3,vec2(fq)); nn+=am; am*=.67; fq*=2.; } fr/=nn;
vec3 k=wor(q2*24.,24.,7.),k2=wor(q2*61.,61.,8.),k3=wor(u*131.+w*2.,131.,9.); float lump=(1.-k.x*k.x*.9)*(.6+.4*k.z)*.5+(1.-k2.x*k2.x*.9)*(.5+.5*k2.z)*.3+(1.-k3.x*k3.x)*(.4+.6*k3.z)*.2; o=vec4(web,low,0.,fr+(lump-.5)*.20); }`
const FULL = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }`
// ---- the block: a flat grid moved by the sea so that its edges stay cut
const GEO = `uniform sampler2DArray tDisp,tDeriv,tMom; uniform sampler2D tFoam,tLace,tWake; uniform mat4 uVP; uniform vec4 uBox; uniform vec3 uCam; uniform float uCell; uniform vec4 uBandD;
vec3 dispAt(vec2 p){ vec3 D=vec3(0.); for(int i=0;i<4;i++){ float l=clamp(log2(uCell*float(NN)/LL[i]),0.,8.); D+=textureLod(tDisp,vec3(p/LL[i]+.5/float(NN),float(i)),l).xyz; } return D; }
vec2 restOf(vec2 x){ vec2 p=x; for(int i=0;i<6;i++) p=mix(p,x-dispAt(p).xz,i<2?1.:.7); return p; }
float levelAt(vec2 p){ return dispAt(p).y+textureLod(tWake,p/${f(WS)}+.5,0.).x; }`
const TOPV = HEAD + GEO + `uniform ivec2 uGrid; out vec3 vP; out vec2 vX;
void main(){ int q=gl_VertexID/6,v=gl_VertexID%6; ivec2 c=ivec2(q%uGrid.x,q/uGrid.x)+ivec2(v==1||v==2||v==4?1:0,v==2||v==4||v==5?1:0);
vec2 x=(vec2(c)/vec2(uGrid)-.5)*uBox.xy; vX=restOf(x); vP=vec3(x.x,levelAt(vX),x.y); gl_Position=uVP*vec4(vP,1.); }`
const SIDEV = HEAD + GEO + `uniform int uSeg; uniform int uFace; out vec3 vP; out vec2 vX; out float vS;
void main(){ int q=gl_VertexID/6,v=gl_VertexID%6; float s=float(q+(v==1||v==2||v==4?1:0))/float(uSeg); bool up=v==2||v==4||v==5; vec2 x=uFace==0?vec2((s-.5)*uBox.x,uBox.y*.5):vec2(uBox.x*.5*uBox.w,(.5-s)*uBox.y); vX=restOf(x); vS=levelAt(vX); vP=vec3(x.x,up?vS:-uBox.z,x.y); gl_Position=uVP*vec4(vP,1.); }`
const LIGHT = `uniform vec3 uAbs,uSca,uSun,uKey,uAmb,uBed,uInk,uPaper,uMark; uniform float uBedY,uPx,uTime; uniform vec4 uJ;
float hg(float m,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5); }
vec3 kd(){ return uAbs+uSca*.35; } vec3 ct(){ return uAbs+uSca; } vec3 sunIn(){ return -refract(-uSun,vec3(0.,1.,0.),1./1.333); }
vec3 dayAt(float z){ float m0=max(uSun.y,0.),q=1.-m0,mw=sqrt(1.-(1.-m0*m0)*.5628); return uKey*(.98-.6*q*q*q*q*q)*m0/mw*exp(-kd()*z/mw)+uAmb*PI*exp(-kd()*z*1.2); }
vec3 inscat(vec3 v,float z0,float d){ vec3 K=kd(),k=max(ct()-K*v.y,vec3(2e-3)); float m0=max(uSun.y,0.),q=1.-m0,mu=dot(v,sunIn()),ph=.55+.35*hg(mu,.72)+.1*hg(mu,.93); vec3 E=uKey*m0*(.98-.6*q*q*q*q*q)*ph+uAmb*PI; return uSca*E*.2*exp(-K*z0)*(1.-exp(-k*d))/k; }
vec3 sky(vec3 d){ float y=clamp(d.y,0.,1.); vec3 c=mix(vec3(.47,.67,.77),vec3(.055,.225,.42),pow(y,.45)); return c; }
vec3 bedAt(vec3 p,float z){ return uBed/PI*dayAt(z); }
vec3 tone(vec3 c){ c=max(c,0.); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`
const TOPF = HEAD + GEO + LIGHT + `uniform float uSea,uW; in vec3 vP; in vec2 vX; out vec4 o;
void main(){ vec3 V=normalize(uCam-vP); vec2 gx=dFdx(vX),gy=dFdy(vX),sl=vec2(0.),dd=vec2(0.); vec3 mo=vec3(0.); float fp=sqrt(length(gx)*length(gy));
for(int i=0;i<4;i++){ vec3 uv=vec3(vX/LL[i]+.5/float(NN),float(i)); vec4 d=textureGrad(tDeriv,uv,gx/LL[i],gy/LL[i]),m=textureGrad(tMom,uv,gx/LL[i],gy/LL[i]); sl+=d.xy; dd+=d.zw; mo+=vec3(max(m.xy-d.xy*d.xy,vec2(0.)),m.z-d.x*d.y); }
sl+=textureGrad(tWake,vX/${f(WS)}+.5,gx/${f(WS)},gy/${f(WS)}).zw; vec2 slope=sl/max(1.+dd,vec2(.35)); vec3 Sg=vec3(clamp(mo.xy,vec2(0.),vec2(.12))+6e-4,clamp(mo.z,-.05,.05)); vec3 N=normalize(vec3(-slope.x,1.,-slope.y)); float nv=dot(N,V); if(nv<.02){ N=normalize(N+V*(.02-nv)*1.05); nv=max(dot(N,V),.02); }
vec4 fo=textureGrad(tFoam,vX/${f(FS)}+.5,gx/${f(FS)},gy/${f(FS)}); vec2 hv=V.xz/max(length(V.xz),1e-4); float sig=sqrt(max(hv.x*hv.x*Sg.x+hv.y*hv.y*Sg.y+2.*hv.x*hv.y*Sg.z,2e-5)),fr=.02+.98*pow(1.-nv,5.*exp(-2.69*sig))/(1.+22.7*pow(sig,1.5));
vec3 rd=refract(-V,N,1./1.333); float path=min((vP.y-uBedY)/max(-rd.y,.05),400.); float m0=max(uSun.y,0.); vec3 mb=vec3(.05,.048,.105)*(clamp(uW*7.,0.,1.)+fo.b*.16);
vec3 body=inscat(rd,0.,path)*.5625*1.8/(1.-.8*min(rd.y,.6))+bedAt(vP+rd*path,max(vP.y-uBedY,0.))*exp(-(ct()+mb)*path)*.5625;
float ak=1.-exp(-(fo.b*fo.b*.22+fo.r*fo.r*.75)*(.5+textureGrad(tLace,vX*.0385,gx*.0385,gy*.0385).r)*1.25); vec3 E=(uKey*max(dot(N,uSun),0.)*.9+uAmb*PI)/PI,ks=(uAbs+vec3(.03,.004,.01))/(.36*max(ak,.02)*2.+.012),aer=E*.8*(1.+ks-sqrt(ks*(ks+2.))); body=mix(body,aer,ak);
float vH=vP.y,crest=ss(-.05,.75,vH/max(uSea,.35)); vec3 ca=uAbs+vec3(.02,0.,.055),sss=uKey*(exp(-ca*mix(3.,.9,crest))-exp(-ca*3.))*1.1*(.25+.75*hg(dot(rd,normalize(vec3(-uSun.x,.35,-uSun.z))),.4))*.05+uAmb*exp(-ca*mix(5.,1.3,crest))*crest*crest*(.09+.48*ss(.1,.6,length(slope)))*.35;
vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; vec3 refl=sky(normalize(R)),H=normalize(uSun+V); vec2 z=-H.xz/H.y+N.xz/max(N.y,.05); vec3 S2=Sg+vec3(2e-4,2e-4,0.); float dt=max(S2.x*S2.y-S2.z*S2.z,1e-10),e=(S2.y*z.x*z.x+S2.x*z.y*z.y-2.*S2.z*z.x*z.y)/dt,spec=min((.02+.98*pow(1.-max(dot(V,H),0.),5.))*exp(-.5*min(e,60.))/(6.2832*sqrt(dt))/(4.*H.y*H.y*H.y*H.y*nv),12.)*.7;
vec3 col=mix(body+sss*(1.-ak*.6),refl,fr)+uKey*spec;
float fresh=ss(.10,.62,fo.r),cov=max(1.-exp(-(fo.r*.8+max(fo.g-.045,0.)*1.65)),ss(.03,.62,fo.r)*.90); if(cov>.004){ cov=min(cov,.97); vec4 a=textureGrad(tLace,vX*.142,gx*.142,gy*.142),b=textureGrad(tLace,vX.yx*.52+.4,gx.yx*.52,gy.yx*.52); vec2 s2=uSun.xz*.16; float as=textureGrad(tLace,(vX+s2)*.142,gx*.142,gy*.142).a;
float wl=mix(a.r,b.r,.4),w1=.10+fp*2.,old=ss(1.-cov-w1,1.-cov+w1,clamp(.5+(wl-.5)*1.3,0.,1.)),h=clamp(.5+(a.a*.56+b.a*.44-.5)*1.4,0.,1.),nw=ss(1.-cov-.1,1.-cov+.1,h),al=mix(old*(.38+.45*cov),nw*.97,fresh)*mix(1.,.8+.2*b.r,fresh); al=mix(al,cov*.62,ss(.06,.45,fp));
vec3 Ef=uKey*(.05+.95*pow(clamp((dot(normalize(vec3(-slope.x*.7,1.,-slope.y*.7)),uSun)+.45)/1.45,0.,1.),1.4))*clamp(1.-(as-a.a)*1.6,.45,1.15)*.8+uAmb*PI*(.55+.45*h); col=mix(col,Ef*mix(vec3(.54,.63,.65),vec3(.80,.81,.81),ss(.05,.6,h*fresh+.2))/PI,al); }
o=vec4(tone(col),1.); }`
const SIDEF = HEAD + GEO + LIGHT + `uniform int uFace; uniform vec4 uKd; uniform float uStep; in vec3 vP; in vec2 vX; in float vS; out vec4 o;
void main(){ vec3 v=normalize(vP-uCam); float z=max(vS-vP.y,0.),d=v.y<-1e-3?min((vP.y-uBedY)/-v.y,300.):300.; vec3 q=vP+v*d;
vec3 col=inscat(v,z,d)*1.05+bedAt(q,-uBedY)*exp(-ct()*d);
vec2 sp=vP.xz+uSun.xz/uSun.y*.55*z; float foc=0.; for(int i=0;i<4;i++){ float l=clamp(log2(max(uCell,z*.16)*float(NN)/LL[i])+.5,0.,8.); vec4 dv=textureLod(tDeriv,vec3(sp/LL[i]+.5/float(NN),float(i)),l); foc-=(dv.z+dv.w)*min(z,6.)*(i==0?.06:i==1?.12:.10); } col*=clamp(1.+foc*exp(-z*.11),.72,1.7);
vec4 fo=texture(tFoam,vX/${f(FS)}+.5); float lace=texture(tLace,vec2(vX.x+vX.y,vP.y)*.21).a,pl=(fo.b*.55+fo.r*.5)*exp(-z*1.15)*ss(.15,.75,lace+fo.r*.5-z*.10); col=mix(col,(uKey*uSun.y+uAmb*PI)/PI*vec3(.36,.52,.55)*exp(-uAbs*z*2.),clamp(pl,0.,.9));
vec3 c=tone(col);
// the grid that was straight at rest: every line moves with the water, less with depth, each cascade by its own exp(-kz)
vec3 D=vec3(0.); for(int i=0;i<4;i++){ float l=clamp(log2(uCell*float(NN)/LL[i]),0.,8.); D+=textureLod(tDisp,vec3(vX/LL[i]+.5/float(NN),float(i)),l).xyz*exp(-uKd[i]*z); }
float s=uFace==0?vP.x-D.x:vP.z-D.z,y=vP.y-D.y; vec2 g=vec2(s,y)/uStep,w=vec2(length(vec2(dFdx(g.x),dFdy(g.x))),length(vec2(dFdx(g.y),dFdy(g.y)))),a=abs(fract(g-.5)-.5)/max(w,vec2(1e-5)),m5=abs(fract(g/5.-.5)-.5)*5./max(w,vec2(1e-5));
float ln=max((1.-ss(.3,1.1,a.x))*.75,(1.-ss(.3,1.1,a.y))*.35)*(1.-ss(.25,.6,max(w.x,w.y))); float brk=uJ.y>.01?1.-ss(uJ.x,uJ.x+.34,fo.a):0.; brk*=exp(-z/(uStep*1.6))*step(-5.,uJ.x);
c=mix(c,mix(vec3(.88,.95,.97),uMark,clamp(brk*3.,0.,1.)),ln*mix(.34,1.,clamp(brk*3.,0.,1.))*mix(1.,.45,ss(0.,-uBedY,z)));
float e=z/max(length(vec2(dFdx(z),dFdy(z))),1e-5); c=mix(c,mix(vec3(.95,.98,.99),uMark,clamp(brk*2.5,0.,1.)),(1.-ss(1.,2.4,e))*(brk>.2?1.:.8)); if(uFace==1) c*=.86; o=vec4(c,1.); }`
const HULLV = HEAD + GEO + `in vec3 aP; in vec3 aN; uniform vec4 uB; out vec3 vN; out vec3 vQ;
float seaAt(vec2 x){ vec2 p=restOf(x); return dispAt(p).y; }
void main(){ float a=seaAt(uB.xy+vec2(2.6,0.)),b=seaAt(uB.xy-vec2(2.6,0.)),l=seaAt(uB.xy+vec2(0.,.8)),r=seaAt(uB.xy-vec2(0.,.8)),pt=(a-b)/5.2,rl=(l-r)/1.6*.6; vec3 X=normalize(vec3(1.,pt,0.)),Z=normalize(vec3(0.,rl,1.)),Y=normalize(cross(Z,X)); mat3 M=mat3(X,Y,Z); vN=M*aN; vQ=aP; vec3 P=M*aP+vec3(uB.x,(a+b+l+r)*.25,uB.y); gl_Position=uVP*vec4(P,1.); }`
const HULLF = HEAD + `uniform vec3 uSun; in vec3 vN; in vec3 vQ; out vec4 o; void main(){ vec3 n=normalize(vN); float l=.72+.36*max(dot(n,uSun),0.); vec3 c=vQ.y>.60?vec3(.93,.90,.80):vQ.y<.06?vec3(.62,.22,.14):vec3(.22,.50,.40); if(n.y>.8&&vQ.y<.6) c=vec3(.60,.50,.36); o=vec4(c*l,1.); }`

export class Sea {
  t = 100; tw = 0; src = []; ms = 0; live = 0; f = 0; pend = []
  constructor(cv) {
    const gl = (this.gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' })); if (!gl) throw Error('webgl2'); const F = gl.getExtension('EXT_color_buffer_float'), Hf = F || gl.getExtension('EXT_color_buffer_half_float'); if (!Hf) throw Error('float'); this.F32 = F ? [gl.RGBA32F, gl.FLOAT] : [gl.RGBA16F, gl.HALF_FLOAT]; this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.cv = cv; this.an = gl.getExtension('EXT_texture_filter_anisotropic'); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao)
    const P = (fs, vs = FULL) => this.prog(vs, fs.startsWith('#') ? fs : HEAD + fs); this.p = { init: P(INIT), turn: P(TURN), fft2: P(FFT(NN, true)), asm: P(ASM), foam: P(FOAM), win: P(WIN), fft1: P(FFT(NW, false)), wstep: P(WSTEP), copy: P(COPY), lace: P(LACE), top: P(TOPF, TOPV), side: P(SIDEF, SIDEV), hull: P(HULLF, HULLV) }
    const N = gl.NEAREST, L = gl.LINEAR, R = gl.REPEAT, C = gl.CLAMP_TO_EDGE, noise = new Float32Array(AT * AT * 4); let r = 20261222; const rnd = () => { r = (r + 0x6d2b79f5) >>> 0; let e = Math.imul(r ^ (r >>> 15), r | 1); e ^= e + Math.imul(e ^ (e >>> 7), e | 61); return ((e ^ (e >>> 14)) >>> 0) / 4294967296 }; for (let i = 0; i < AT * AT; i++) { const a = Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-9))), b = TAU * rnd(); noise[i * 4] = a * Math.cos(b); noise[i * 4 + 1] = a * Math.sin(b) }
    this.noise = this.tex(AT, [gl.RGBA32F, gl.FLOAT], N, N, C, noise); this.h0 = this.rt(AT, 1); this.a = this.rt(AT, 2); this.b = this.rt(AT, 2)
    this.maps = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(NN) + 1, gl.RGBA16F, NN, NN, 4); this.par(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, L, R, 8); return t }); this.lays = [0, 1, 2, 3].map((l) => { const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); this.maps.forEach((t, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, l)); gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i)); return b })
    const half = [gl.RGBA16F, gl.HALF_FLOAT]; this.fo = [0, 1].map(() => this.rt(FN, 1, half, gl.LINEAR_MIPMAP_LINEAR, L, R)); this.wa = this.rt(NW, 1); this.wb = this.rt(NW, 1); this.wo = this.rt(NW, 1, half, L, L, R)
    { const t = this.rt(1024, 1); this.pass('lace', t, 1024, {}); const d = new Float32Array(1024 * 1024 * 4), u = new Uint8Array(d.length); if (F) gl.readPixels(0, 0, 1024, 1024, gl.RGBA, gl.FLOAT, d); else { const q = new Uint16Array(d.length); gl.readPixels(0, 0, 1024, 1024, gl.RGBA, gl.HALF_FLOAT, q); for (let i = 0; i < d.length; i++) { const v = q[i], e = (v >> 10) & 31, m = v & 1023; d[i] = (v >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24) } } for (const c of [0, 1, 3]) { let lo = 1e9, hi = -1e9; for (let i = c; i < d.length; i += 4) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]) } const k = 4095 / Math.max(hi - lo, 1e-6), H = new Float64Array(4096); for (let i = c; i < d.length; i += 4) H[((d[i] - lo) * k) | 0]++; let s = 0; for (let i = 0; i < 4096; i++) { s += H[i]; H[i] = s / 1048576 } for (let i = c; i < d.length; i += 4) u[i] = H[((d[i] - lo) * k) | 0] * 255 + 0.5 }
      this.lace = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.lace); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, u); gl.generateMipmap(gl.TEXTURE_2D); this.par(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, L, R, 8); gl.deleteTexture(t.t[0]) }
    this.hull()
  }
  par(k, mi, ma, wr, an) { const gl = this.gl; gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, mi); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, ma); gl.texParameteri(k, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(k, gl.TEXTURE_WRAP_T, wr); an && this.an && gl.texParameterf(k, this.an.TEXTURE_MAX_ANISOTROPY_EXT, an) }
  tex(n, [i, ty], mi, ma, wr, data = null) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, i, n, n, 0, gl.RGBA, ty, data); this.par(gl.TEXTURE_2D, mi, ma, wr); return t }
  rt(n, c, fmt = this.F32, mi = this.gl.NEAREST, ma = this.gl.NEAREST, wr = this.gl.CLAMP_TO_EDGE) { const gl = this.gl, t = [], b = gl.createFramebuffer(); for (let i = 0; i < c; i++) t.push(this.tex(n, fmt, mi, ma, wr)); gl.bindFramebuffer(gl.FRAMEBUFFER, b); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, b } }
  prog(vs, fs) { const gl = this.gl, p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 9).join('\n').slice(0, 300)); gl.attachShader(p, h) } gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aN'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = [gl.getUniformLocation(p, a.name), a.type, a.size] } return { p, u } }
  use(n, U) { const gl = this.gl, { p, u } = this.p[n]; gl.useProgram(p); let s = 0; for (const k in u) { const v = U[k]; if (v === undefined) continue; const [l, ty] = u[k]; if (ty === gl.SAMPLER_2D || ty === gl.SAMPLER_2D_ARRAY) { gl.activeTexture(gl.TEXTURE0 + s); gl.bindTexture(ty === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, v); gl.uniform1i(l, s++) } else if (ty === gl.INT) gl.uniform1i(l, v); else if (ty === gl.INT_VEC2) gl.uniform2iv(l, v); else if (ty === gl.FLOAT) gl.uniform1f(l, v); else if (ty === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (ty === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (ty === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (ty === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v) } }
  pass(n, to, size, U) { const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, to.b ?? to); gl.viewport(0, 0, size, size); this.use(n, U); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  fft(name, N, size, sign, a, b) { for (let d = 0; d < 2; d++) for (let s = 1; s < N;) { const r = Math.min(4, N / s); this.pass(name, b, size, { t0: a.t[0], t1: a.t[1], uNs: s, uDir: d, uRad: r, uSign: sign }); [a, b] = [b, a]; s *= r } return [a, b] }
  /** s: { U, Hs, Tp, sw, swT, chop, dir, sdir }, band: four of 0…1, gain: share of breaking times this */
  set(s, band, gain) { const e = { ...s, chop: s.chop * (1 + 0.24 * sm(11, 20, s.U)) }; this.s = e; this.st = stats(e, s.chop > 0.05 ? gain : 0); this.spec = { uA: [e.Hs, e.Tp, e.dir, e.sw], uB: [e.swT, e.sdir, e.chop, 1], uC: [short(e.U), e.U, narrow(e.U), tail(e.U)], uBand: band }; this.band = band; this.pass('init', this.h0, AT, { ...this.spec, t0: this.noise }) }
  spectrum() { const gl = this.gl; this.pass('turn', this.a, AT, { ...this.spec, t0: this.h0.t[0], uT: this.t % 1024 }); const [a] = this.fft('fft2', NN, AT, 1, this.a, this.b); for (let i = 0; i < 4; i++) this.pass('asm', this.lays[i], NN, { t0: a.t[0], t1: a.t[1], uLay: i, uLam: this.s.chop }); for (const t of this.maps) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY) } }
  foam(dt) { const gl = this.gl, [a, b] = this.fo, s = this.s, L = (0.05 * G * s.Tp * s.Tp) / TAU, B = this.boat; this.pass('foam', b, FN, { tDisp: this.maps[0], tDeriv: this.maps[1], tMom: this.maps[2], tPrev: a.t[0], uAhead: [Math.cos(s.dir) * L, Math.sin(s.dir) * L], uDt: dt, uJ: [this.st.J, this.st.on, 1, this.st.crest], uStern: B ? [B.x - 3.9, B.z, 1, 0] : [0, 0, 1, 0], uWash: B ? 0.5 : 0 }); this.fo = [b, a]; gl.bindTexture(gl.TEXTURE_2D, b.t[0]); gl.generateMipmap(gl.TEXTURE_2D) }
  wake(dt) { const n = this.src.length || this.boat; if (n) this.live = 40; else if ((this.live -= dt) <= 0) return; const S = this.src.splice(0, 2), P = new Float32Array(12), Q = new Float32Array(12); S.forEach((q, i) => { P.set([q.x, q.z, q.r, 0], i * 4); Q.set([q.r, q.press ?? 0, q.hit ?? 0, 0], i * 4) }); if (this.boat) { P.set([this.boat.x, this.boat.z, 4, 0], 8); Q.set([1.15, 0.42 * this.boat.in, 0, 1], 8) }
    this.pass('win', this.wa, NW, { t0: this.wo.t[0], uDt: dt, uP: P, uQ: Q }); let [a, b] = this.fft('fft1', NW, NW, -1, this.wa, this.wb); this.pass('wstep', b, NW, { t0: a.t[0], uDt: dt }); [a] = this.fft('fft1', NW, NW, 1, b, a); this.pass('copy', this.wo, NW, { t0: a.t[0] }) }
  step(dt) { const gl = this.gl; let q; if (this.tq && this.f++ % 20 === 0 && this.pend.length < 3) gl.beginQuery(this.tq.TIME_ELAPSED_EXT, (q = gl.createQuery())); this.t += dt; this.spectrum(); this.foam(dt); this.wake(Math.min(dt, 0.05)); if (q) { gl.endQuery(this.tq.TIME_ELAPSED_EXT); this.pend.push(q) } const p = this.pend[0]; if (p && gl.getQueryParameter(p, gl.QUERY_RESULT_AVAILABLE)) { this.pend.shift(); if (!gl.getParameter(this.tq.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6; this.ms = this.ms ? this.ms * 0.8 + v * 0.2 : v } gl.deleteQuery(p) } }
  /** As in the game: the foam gets a past before the first picture. */
  warm() { const t = this.t; for (let r = 34; r > 0; r--) { this.t = t - (r > 14 ? 3.08 + (r - 14) * 0.55 : r * 0.22); this.spectrum(); this.foam(r > 14 ? 0.55 : 0.22) } this.t = t }
  hull() { const gl = this.gl, S = [], n = 12, m = 5; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, w = 1.15 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.62) * (u < 0 ? 1 : 0.98) + 0.03, top = 0.62 + 0.55 * Math.max(0, u) ** 2.4 + 0.22 * Math.max(0, -u) ** 2.4, bot = -0.42 + 0.5 * Math.abs(u) ** 5; S.push(Array.from({ length: m + 1 }, (_, j) => { const v = j / m; return [u * 4, bot + (top - bot) * v, w * Math.pow(v, 0.42)] })) } const T = [], q = (a, b, c) => { const e = b.map((x, i) => x - a[i]), g = c.map((x, i) => x - a[i]), k = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...k) || 1; for (const p of [a, b, c]) T.push(...p, ...k.map((x) => x / l)) }, Z = (p) => [p[0], p[1], -p[2]]
    for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const a = S[i][j], b = S[i + 1][j], c = S[i + 1][j + 1], d = S[i][j + 1]; q(a, b, c); q(a, c, d); q(Z(a), Z(c), Z(b)); q(Z(a), Z(d), Z(c)) } const a = [...S[i][m]], b = [...S[i + 1][m]], k = 0.8, A = [a[0], a[1], a[2] * k], B = [b[0], b[1], b[2] * k]; q(a, b, B); q(a, B, A); q(Z(a), Z(B), Z(b)); q(Z(a), Z(A), Z(B)); const D = [A[0], 0.3, A[2]], E = [B[0], 0.3, B[2]]; q(A, B, E); q(A, E, D); q(Z(A), Z(E), Z(B)); q(Z(A), Z(D), Z(E)); q(D, E, Z(E)); q(D, Z(E), Z(D)) }
    const wh = (x0, x1, w, y0, y1) => { const P = [[x0, y0, w], [x1, y0, w], [x1, y1, w], [x0, y1, w]], Q = P.map(Z), f4 = (a, b, c, d) => { q(a, b, c); q(a, c, d) }; f4(...P); f4(Q[1], Q[0], Q[3], Q[2]); f4(P[1], Q[1], Q[2], P[2]); f4(Q[0], P[0], P[3], Q[3]); f4(P[3], P[2], Q[2], Q[3]) }; wh(-2.7, -1.3, 0.55, 0.3, 1.75); wh(-0.6, 1.3, 0.62, 0.3, 0.92)
    this.hv = gl.createVertexArray(); gl.bindVertexArray(this.hv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindVertexArray(this.vao); this.hn = T.length / 6 }
  draw(v) { const gl = this.gl, { cv } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...v.paper, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST)
    const seg = Math.min(COARSE ? 360 : 640, Math.ceil(cv.width / 2)), gz = Math.ceil((seg * v.box[1]) / v.box[0]), kp = ((TAU / this.s.Tp) ** 2 / G), ks = (TAU / this.s.swT) ** 2 / G, w1 = this.s.sw ** 2 > this.s.Hs ** 2 ? ks : Math.min(kp, KC[1])
    const U = { tDisp: this.maps[0], tDeriv: this.maps[1], tMom: this.maps[2], tFoam: this.fo[0].t[0], tLace: this.lace, tWake: this.wo.t[0], uVP: v.vp, uCam: v.cam, uBox: [...v.box, v.side], uCell: v.box[0] / seg, uGrid: [seg, gz], uSeg: seg, uAbs: v.abs, uSca: v.sca, uSun: v.sun, uKey: v.key, uAmb: v.amb, uBed: v.bed, uBedY: -v.box[2], uMark: v.mark, uJ: [this.st.J, this.st.on, 1, 0], uSea: Math.hypot(this.s.Hs, this.s.sw), uW: Math.min(this.st.W, 0.14), uKd: [w1, Math.max(kp, KC[1] * 1.3), KC[2] * 1.4, KC[3] * 1.4], uStep: v.step }
    this.use('top', U); gl.drawArrays(gl.TRIANGLES, 0, seg * gz * 6); this.use('side', { ...U, uFace: 1, uSeg: gz }); gl.drawArrays(gl.TRIANGLES, 0, gz * 6); this.use('side', { ...U, uFace: 0 }); gl.drawArrays(gl.TRIANGLES, 0, seg * 6)
    if (this.boat) { gl.bindVertexArray(this.hv); this.use('hull', { ...U, uCell: 1.6, uB: [this.boat.x, this.boat.z, 0, 0] }); gl.drawArrays(gl.TRIANGLES, 0, this.hn); gl.bindVertexArray(this.vao) } }
}
