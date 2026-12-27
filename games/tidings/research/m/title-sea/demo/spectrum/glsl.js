// Shader sources of the sea. Ground plane x (screen right), y (screen up), z up; metres and seconds. X is the water parcel (rest position),
// world place = X + D(X,t): whatever is stored over X is carried by the true orbital motion of the waves.
export const CX = `vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 I(vec2 a){ return vec2(-a.y,a.x); }`
export const turn = (N) => CX + `
uniform sampler2D tH,tH2,tF,tS; uniform float uT,uChop,uMix; uniform vec4 uFoc[4]; uniform vec4 uL; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int c=p.x/${N}; ivec2 q=ivec2(p.x-c*${N},p.y),n=ivec2(q.x<${N / 2}?q.x:q.x-${N},q.y<${N / 2}?q.y:q.y-${N}); vec2 k=vec2(n)*6.283185307/uL[c]; float kl=length(k); if(kl<1e-6){ a=b=vec4(0.); return; }
  float w=sqrt(9.81*kl+7.4e-5*kl*kl*kl),ch=uChop; vec2 h;
  if(c<3){ vec4 H=mix(texelFetch(tH,p,0),texelFetch(tH2,p,0),uMix); vec2 e=vec2(cos(w*uT),sin(w*uT)); h=cm(H.xy,vec2(e.x,-e.y))+cm(H.zw,e);
    if(c<2){ vec4 F=texelFetch(tF,p,0); if(F.x+F.z>0.) for(int i=0;i<4;i++){ vec4 f=uFoc[i]; if(f.w==0.) continue; float x=-dot(k,f.xy),t=w*(uT-f.z); h+=f.w*(F.x*vec2(cos(x-t),sin(x-t))+F.z*vec2(cos(x+t),sin(x+t))); } } }
  else { ch=.7; vec2 A=texelFetch(tS,q,0).xy,B=texelFetch(tS,(ivec2(${N})-q)%${N},0).xy; h=A+vec2(B.x,-B.y); }
  vec2 ih=I(h),u=k/kl; vec2 Dx=ih*u.x*ch,Dy=ih*u.y*ch,Sx=ih*k.x,Sy=ih*k.y,xx=-h*k.x*u.x*ch,yy=-h*k.y*u.y*ch,xy=-h*k.x*u.y*ch; a=vec4(Dx+I(Dy),h+I(xy)); b=vec4(Sx+I(Sy),xx+I(yy)); }`
export const fft = (N) => CX + `
uniform sampler2D t0,t1; uniform int uNs,uDir,uR; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy),b=ivec2(px.x/${N}*${N},0),p=px-b; int i=uDir==0?p.x:p.y,sp=uNs*uR,k=i%sp,j=(i/sp)*uNs+k%uNs; float a=6.283185307*float(k)/float(sp); vec2 w=vec2(cos(a),sin(a)),u=vec2(1.,0.); o0=o1=vec4(0.);
  for(int m=0;m<uR;m++){ int s=j+m*(${N}/uR); ivec2 q=b+(uDir==0?ivec2(s,p.y):ivec2(p.x,s)); vec4 x=texelFetch(t0,q,0),y=texelFetch(t1,q,0); o0+=vec4(cm(x.xy,u),cm(x.zw,u)); o1+=vec4(cm(y.xy,u),cm(y.zw,u)); u=cm(u,w); } }`
export const split = (N) => `uniform sampler2D t0,t1; uniform int uC; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(uC*${N},0); vec4 x=texelFetch(t0,p,0),y=texelFetch(t1,p,0); a=vec4(x.x,x.y,x.z,x.w); b=y; }`
// ---- shared: noise, the surface, the board's frame
export const LIB = (N) => `
uniform sampler2DArray tDisp,tDeriv; uniform sampler2D tN,tPose; uniform vec4 uL,uWind,uAmp; uniform float uTime; uniform vec4 uCalm; uniform vec2 uCam;
vec4 ns(vec2 p){ return texture(tN,p/32.); } vec4 nsl(vec2 p){ return textureLod(tN,p/32.,0.); }
float h21(vec2 p){ uvec2 q=uvec2(ivec2(p)); q=q*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n>>8)*(1./16777216.); }
vec2 cuv(vec2 X,int i){ return X/uL[i]+.5/${N}.; }
// gusts: patches of rough and of calm water running with the wind
float gust(vec2 X){ vec2 d=uWind.xy,p=X-d*uWind.z*uTime*.42,q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x))); float a=nsl(q/vec2(23.,15.)).x*.62+nsl(q/vec2(8.,5.2)+7.).y*.38; return smoothstep(.24,.78,a); }
vec4 bic(sampler2DArray t,vec2 u,float z,float l){ float n=${N}./exp2(l); vec2 s=u*n-.5,i=floor(s),f=s-i,f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n; return g0.y*(g0.x*textureLod(t,vec3(a.x,a.y,z),l)+g1.x*textureLod(t,vec3(b.x,a.y,z),l))+g1.y*(g0.x*textureLod(t,vec3(a.x,b.y,z),l)+g1.x*textureLod(t,vec3(b.x,b.y,z),l)); }
vec3 dispAt(vec2 X,float s){ vec3 D=textureLod(tDisp,vec3(cuv(X,0),0.),max(0.,log2(s*${N}./uL.x))).xyz*uAmp.x+textureLod(tDisp,vec3(cuv(X,1),1.),max(0.,log2(s*${N}./uL.y))).xyz*uAmp.y; D+=textureLod(tDisp,vec3(cuv(X,3),3.),max(0.,log2(s*${N}./uL.w))).xyz; return D; }
struct Pose{ vec3 c,u,v,n; vec2 X; };
Pose pose(){ Pose p; vec4 a=texelFetch(tPose,ivec2(0,0),0),b=texelFetch(tPose,ivec2(1,0),0),c=texelFetch(tPose,ivec2(2,0),0); p.c=a.xyz; p.u=b.xyz; p.v=c.xyz; p.n=cross(p.u,p.v); p.X=vec2(a.w,b.w); return p; }
`
export const poseFS = (N) => LIB(N) + `
uniform vec4 uB; layout(location=0) out vec4 o; // board: place over X, heading, roll by steering
void main(){ int i=int(gl_FragCoord.x); vec2 X=uB.xy,f=vec2(-sin(uB.z),cos(uB.z)),r=vec2(f.y,-f.x); vec3 D=vec3(0.),F=vec3(0.),B=vec3(0.),R=vec3(0.),L=vec3(0.);
  D=(dispAt(X,1.4)+dispAt(X+f*.9,1.2)+dispAt(X-f*.9,1.2))/3.; F=dispAt(X+f*1.1,1.2)+vec3(f*1.1,0.); B=dispAt(X-f*1.1,1.2)-vec3(f*1.1,0.); R=dispAt(X+r*.6,1.1)+vec3(r*.6,0.); L=dispAt(X-r*.6,1.1)-vec3(r*.6,0.);
  vec3 v=normalize(F-B); vec3 u=normalize(R-L+vec3(0.,0.,uB.w)); v=normalize(vec3(v.xy,v.z*.8)); u=normalize(u-v*dot(u,v)); vec3 c=vec3(X,0.)+D; o=i==0?vec4(c,X.x):i==1?vec4(u,X.y):i==2?vec4(v,0.):vec4(cross(u,v),0.); }`
/** What pushes the free waves: pressure of the hull, splashes. Real part: height, imaginary part: pressure impulse. */
export const pushFS = (N) => LIB(N) + `
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oz; uniform vec4 uTouch[4]; uniform float uDt,uSpeed;
void main(){ vec2 X=vUv*uL.w-.5*uL.w/${N}.; Pose P=pose(); X+=uL.w*floor((P.X-X)/uL.w+.5); vec2 W=X+dispAt(X,.3).xy; vec2 d=W-P.c.xy,f=normalize(P.v.xy+vec2(0.,1e-5)),r=vec2(f.y,-f.x); vec2 q=vec2(dot(d,r),dot(d,f)); float h=0.,p=0.;
  float l=q.y/1.55,w=.40*sqrt(max(0.,1.-l*l)); float in_=smoothstep(.16,-.10,abs(q.x)-w)*smoothstep(1.06,.86,abs(l)); p=in_*(.19+.05*sin(uTime*1.7))*9.81*min(1.,.4+uSpeed*.5);
  vec2 j=q-vec2(0.,-1.9); p-=.9*exp(-dot(j,j)/.05)*uSpeed*(.7+.6*sin(uTime*11.)*sin(uTime*7.3));
  for(int i=0;i<4;i++){ vec4 t=uTouch[i]; if(t.w<=0.||t.z>.5) continue; float R=dot(W-t.xy,W-t.xy),s=.38+.22*t.w; h+=t.w*(.62*exp(-R/(s*s*2.6))-1.6*exp(-R/(s*s)))*uDt*10.*smoothstep(.5,0.,t.z); }
  o=vec4(h,p*uDt,0.,0.); oz=vec4(0.); }`
export const waveFS = (N) => CX + `
uniform sampler2D tS,tP; uniform float uDt,uLen; out vec4 o;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy),m=(ivec2(${N})-q)%${N},n=ivec2(q.x<${N / 2}?q.x:q.x-${N},q.y<${N / 2}?q.y:q.y-${N}); vec2 k=vec2(n)*6.283185307/uLen; float kl=length(k); vec2 A=texelFetch(tS,q,0).xy; if(kl<1e-6||kl*uLen/6.2832>${(N * 0.42).toFixed(1)}){ o=vec4(0.); return; }
  float w=sqrt(9.81*kl+7.4e-5*kl*kl*kl),t=w*uDt; A=cm(A,vec2(cos(t),-sin(t)))*exp(-uDt*(.16+.035*kl+.0016*kl*kl));
  vec2 Z=texelFetch(tP,m,0).xy,Y=texelFetch(tP,q,0).xy; Y.y=-Y.y; vec2 H=.5*(Z+Y),P=.5*(Z-Y); P=vec2(P.y,-P.x); float s=1./float(${N}*${N}); A+=s*(.5*H-I(P)*w/(2.*9.81)); o=vec4(A,0.,0.); }`
/** The life of the foam, over X. T0: density, breaking, bubble plume, long-lived haze. T1: shift of the lace, age, wet turbulence. */
export const foamFS = (N) => LIB(N) + `
in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D tA,tB,tLace; uniform vec2 uC,uPc,uSize,uRes; uniform float uDt,uFirst,uSpeed,uFoam; uniform vec4 uJ,uTouch[4];
vec4 cub(sampler2D t,vec2 u){ vec2 s=u*uRes-.5,i=floor(s),f=s-i; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(i-.5)/uRes,t3=(i+2.5)/uRes,t12=(i+.5+w2/w12)/uRes; float a=w12.x*w0.y,b=w0.x*w12.y,c=w12.x*w12.y,d=w3.x*w12.y,e=w12.x*w3.y; return (textureLod(t,vec2(t12.x,t0.y),0.)*a+textureLod(t,vec2(t0.x,t12.y),0.)*b+textureLod(t,t12,0.)*c+textureLod(t,vec2(t3.x,t12.y),0.)*d+textureLod(t,vec2(t12.x,t3.y),0.)*e)/(a+b+c+d+e); }
float swirl(vec2 X){ vec4 a=nsl(X/9.+vec2(uTime*.012,3.)),b=nsl(X/3.7+vec2(5.,-uTime*.02)); return a.x*9.*.34+b.y*3.7*.13; }
float cell(vec2 X){ vec4 a=nsl(X/.8+vec2(0.,uTime*.12)),b=nsl(X/.36-vec2(uTime*.2,0.)); return a.z*.8*.55+b.w*.36*.6; }
float roll(vec2 X){ vec2 d=uWind.xy,e=vec2(-d.y,d.x),q=vec2(dot(X,d),dot(X,e)); float n=nsl(q/vec2(17.,9.)).w*2.4; return sin(6.2832*(q.y/9.5+n))*9.5/6.2832; }
void main(){ vec2 t=vUv*uSize,X=t+uSize*floor((uC-t)/uSize+.5); vec2 e=vec2(.12,0.),d=uWind.xy;
  float s0=swirl(X),turb; vec2 v=vec2(swirl(X+e.yx)-s0,s0-swirl(X+e.xy))/e.x; // eddies: free of divergence
  float r0=roll(X); vec2 vr=vec2(roll(X+e.xy)-r0,roll(X+e.yx)-r0)/e.x*.045*(uWind.z/9.); // rolls: foam gathers in rows along the wind
  float rd=(roll(X+e.xy)+roll(X-e.xy)+roll(X+e.yx)+roll(X-e.yx)-4.*r0)/(e.x*e.x)*.045*(uWind.z/9.);
  vec4 P0=textureLod(tA,X/uSize,0.); turb=clamp(P0.z*1.2,0.,1.); vec2 e2=vec2(.05,0.); float c0=cell(X); vec2 vc=vec2(cell(X+e2.xy)-c0,cell(X+e2.yx)-c0)/e2.x; float cd=(cell(X+e2.xy)+cell(X-e2.xy)+cell(X+e2.yx)+cell(X-e2.yx)-4.*c0)/(e2.x*e2.x);
  vec2 vq=v+vr; float a=.05+.34*turb; v=vq+vc*a+d*uWind.z*.013; float dv=rd+cd*a;
  vec2 Y=X-v*uDt; vec4 A=vec4(0.),B=vec4(0.); vec2 q=abs(Y-uPc)/uSize; bool in_=uFirst<.5&&max(q.x,q.y)<.496;
  if(in_){ A=max(cub(tA,Y/uSize),0.); B=textureLod(tB,Y/uSize,0.); B.xy=(B.xy-vq*uDt)*exp(-uDt/11.); }
  else { vec2 w=X+11.*vec2(nsl(X/13.).x,nsl(X/13.+9.).y); w+=3.*vec2(nsl(w/3.7).z,nsl(w/3.7+4.).w); float m=1.-abs(nsl(w/8.).z*2.-1.)*1.25,m2=1.-abs(nsl(w/3.3+2.).x*2.-1.)*1.5; A.w=.62*smoothstep(.45,1.,m*.72+m2*.28)*smoothstep(.30,.62,nsl(X/19.+3.).w); A.x=.26*smoothstep(.58,.80,nsl(w/vec2(4.,4.)+3.).y)*smoothstep(.40,.70,nsl(X/2.3+7.).x)*uFoam; B=vec4(0.,0.,20.,0.); }
  // folding of the surface
  float l0=log2(max(1.,.5*${N}./uL.x)),l1=log2(max(1.,.34*${N}./uL.y)); vec4 g=textureLod(tDeriv,vec3(cuv(X,0),0.),l0)*uAmp.x,h=textureLod(tDeriv,vec3(cuv(X,1),1.),l1)*uAmp.y; float xy=textureLod(tDisp,vec3(cuv(X,0),0.),l0).w*uAmp.x+textureLod(tDisp,vec3(cuv(X,1),1.),l1).w*uAmp.y; vec4 G=g+h; float J=(1.+G.z)*(1.+G.w)-xy*xy;
  vec2 cq=(X-uCam-uCalm.xy)/uCalm.zw; float calm=exp(-dot(cq,cq)*dot(cq,cq)); float gs=gust(X),J0=uJ.x+.10*(gs-.5)-.17*calm+.15*(nsl(X/.9).y-.5)+.08*(nsl(X/2.4+3.).z-.5)+.07*(nsl(X/.33).x-.5);
  float on=smoothstep(J0,J0-uJ.y,J); vec2 wd=d*uJ.w; float up=textureLod(tA,(X-wd*uDt)/uSize,0.).y; float hold=smoothstep(J0+.30,J0+.12,J);
  float b=in_?max(min(up,1.)*exp(-uDt/mix(.10,1.1,hold)),on):on; if(b<.004) b=0.;
  float lace=textureLod(tLace,(X+B.xy-d*uWind.z*.013*uTime)/10.,2.).x; float src=b*uDt*(5.+6.*lace)*uFoam;
  // hull and screw
  Pose P=pose(); vec2 W=X+dispAt(X,.3).xy,f=normalize(P.v.xy+vec2(0.,1e-5)),r=vec2(f.y,-f.x),dq=W-P.c.xy; vec2 bq=vec2(dot(dq,r),dot(dq,f)); float jet=0.; { vec2 st=bq-vec2(0.,-1.86); st.y=max(0.,abs(st.y+uSpeed*uDt*.5)-uSpeed*uDt*.5); float wd2=.17+.05*sin(uTime*5.+X.y*3.); jet=exp(-dot(st,st)/(wd2*wd2))*(.35+1.1*lace); }
  float l=bq.y/1.72,hw=.43*pow(max(0.,1.-abs(l*l*l)),.55); float rim=exp(-pow((abs(bq.x)-hw)/.07,2.))*step(abs(l),1.)*(.25+.75*smoothstep(-.2,.9,l)); jet*=uSpeed; rim*=uSpeed*(.3+1.4*nsl(vec2(X*2.+uTime)).x)*(.25+lace);
  float boat=jet*13.+rim*1.6; float spl=0.; for(int i=0;i<4;i++){ vec4 t=uTouch[i]; if(t.w<=0.||t.z>1.3) continue; float R=length(W-t.xy),k=t.z/1.3,rr=(.25+1.15*sqrt(t.z))*(.6+.5*t.w); spl+=exp(-pow((R-rr*.75)/(.12+.16*rr),2.))*(1.-k)*smoothstep(.35,.95,lace)*smoothstep(.35,.75,nsl(W*3.+t.xy*7.).x)*9.*t.w; spl+=exp(-R*R/(.07*t.w+.03))*(1.-k)*2.5*lace; }
  src+=(boat+spl)*uDt;
  float D=A.x; D*=clamp(1.-uDt*dv*1.0,.6,1.5); D=D/(1.+uDt*(uJ.z*D*D*(1.+1.2*D)+.030+.06*smoothstep(.13,.0,D))); D=D+src*(1.-min(D,1.)); 
  float pl=A.z*exp(-uDt/3.5)+(b*2.6*uFoam+jet*3.2+spl*.30)*uDt*(1.-.5*min(A.z,1.5)); vec4 av=textureLod(tA,(Y+vec2(.09,0.))/uSize,0.)+textureLod(tA,(Y-vec2(.09,0.))/uSize,0.)+textureLod(tA,(Y+vec2(0.,.09))/uSize,0.)+textureLod(tA,(Y-vec2(0.,.09))/uSize,0.); if(in_) pl=mix(pl,av.z*.25*exp(-uDt/3.5),1.-exp(-uDt*3.));
  float hz=A.w*exp(-uDt/70.)+(b*.10*uFoam+jet*.05)*uDt;
  float fr=1.-exp(-src*2.2); B.z=(B.z+uDt)*(1.-fr); B.w=mix(B.w*exp(-uDt/14.),1.,1.-exp(-(boat*1.6+spl)*uDt)); B.w*=1.-(1.-exp(-b*uDt*3.)); o0=min(vec4(D,b,pl,hz),vec4(1.1,1.5,2.5,1.)); o1=B; }`
// ---- the sky: single scattering with ozone, a share of multiple scattering, clouds; paraboloid map, zenith in the middle
export const skyFS = `
in vec2 vUv; out vec4 o; uniform vec3 uSun; uniform vec4 uSky; uniform sampler2D tN; uniform float uTime; // uSky: haze, cloud cover, overcast, -
const float Re=6360e3,Ra=6420e3; const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6); const vec3 bO=vec3(.65e-6,1.881e-6,.085e-6);
vec2 dens(float h){ return vec2(exp(-h/8000.),exp(-h/1200.)); } float ozo(float h){ return max(0.,1.-abs(h-25000.)/15000.); }
float hit(vec3 p,vec3 d,float R){ float b=dot(p,d),c=dot(p,p)-R*R,k=b*b-c; return k<0.?-1.:-b+sqrt(k); }
vec3 tr(vec3 p,vec3 d,float bM){ float L=hit(p,d,Ra)/8.; vec3 t=vec3(0.); for(int i=0;i<8;i++){ vec3 q=p+d*L*(float(i)+.5); float h=max(0.,length(q)-Re); vec2 r=dens(h); t+=bR*r.x+bM*1.1*r.y+bO*ozo(h); } return exp(-t*L); }
vec3 air(vec3 d,vec3 s){ float bM=uSky.x*21e-6; vec3 p=vec3(0.,0.,Re+2.); float L=hit(p,d,Ra)/20.,mu=dot(d,s); vec3 t=vec3(0.),R=vec3(0.),M=vec3(0.),MS=vec3(0.); for(int i=0;i<20;i++){ vec3 q=p+d*L*(float(i)+.5); float h=max(0.,length(q)-Re); vec2 r=dens(h)*L; t+=bR*r.x+bM*1.1*r.y+bO*ozo(h)*L; vec3 k=tr(q,s,bM)*exp(-t); float up=dot(normalize(q),s); if(up<-.05) k*=0.; R+=k*r.x; M+=k*r.y; MS+=exp(-t)*r.x*max(0.,up+.1)*exp(-(bR*8000.+bO*15000.)*.6/max(.12,up+.1)); }
  float g=.78,pR=.0597*(1.+mu*mu),pM=.119*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)); return R*bR*pR+M*bM*pM+MS*bR*.055; }
float fb(vec2 p){ float a=0.,k=.5; for(int i=0;i<5;i++){ a+=k*textureLod(tN,p/32.,0.)[i%4]; p=p*2.13+vec2(3.7,9.1); k*=.5; } return a/.97; }
void main(){ vec2 p=(vUv*2.-1.)*1.04; float r2=min(dot(p,p),.985); if(dot(p,p)>.985) p*=sqrt(.985/dot(p,p)); vec3 d=normalize(vec3(2.*p,1.-r2)); vec3 c=air(d,uSun); vec3 Es=tr(vec3(0.,0.,Re+2.),uSun,uSky.x*21e-6);
  if(uSky.y>0.){ vec2 q=d.xy/(d.z+.06)*2.6+vec2(uTime*.010,uTime*.004); float w=fb(q+1.7*fb(q*.7+4.)),k=smoothstep(1.-uSky.y-.18,1.-uSky.y+.46,w+.16); float mu=dot(d,uSun),g=pow(max(mu,0.),12.); vec3 cl=Es*(max(uSun.z,0.)*.30+.06)*vec3(.50,.84,1.22)*(1.+2.6*g*(1.-k))*(.35+1.3*fb(q*3.1+2.))*smoothstep(1.02,.55,d.z)*mix(1.,.62,smoothstep(.4,1.,k)*(1.-.5*g))+textureLod(tN,vec2(.5),0.).x*0.+air(vec3(0.,0.,1.),uSun)*.9; c=mix(c,cl,k*.42*smoothstep(.02,.22,d.z)); }
  vec3 ov=vec3(.66,.86,1.0)*(max(uSun.z,.06)*.105)*(1.+3.2*d.z*d.z)/3.0*(.72+.56*fb(d.xy/(d.z+.35)*3.+uTime*.01)); c=mix(c,ov,uSky.z); o=vec4(c*3.14159,1.); }`
// ---- the picture
export const seaVS = (N) => LIB(N) + `
uniform vec4 uGrid,uView; uniform vec2 uNum; out vec2 vX; out vec3 vP; flat out vec3 pc,pu,pv,pn;
void main(){ vec2 g=vec2(float(gl_VertexID>>1),float(gl_InstanceID)+float(gl_VertexID&1)); vec2 X=uGrid.xy+g/uNum*uGrid.zw; vec3 D=dispAt(X,.12); D=textureLod(tDisp,vec3(cuv(X,0),0.),0.).xyz*uAmp.x; D+=textureLod(tDisp,vec3(cuv(X,1),1.),.6).xyz*uAmp.y+textureLod(tDisp,vec3(cuv(X,3),3.),0.).xyz;
  vX=X; vP=vec3(X,0.)+D; float z=uView.z-vP.z; vec2 s=(vP.xy-uView.xy)*uView.z/z; gl_Position=vec4(s*uAsp,(z-uView.z)/40.,1.);
  Pose p=pose(); pc=p.c; pu=p.u; pv=p.v; pn=p.n; }`.replace('uniform vec4 uGrid', 'uniform vec2 uAsp; uniform vec4 uGrid')
export const seaFS = (N) => LIB(N) + `
in vec2 vX; in vec3 vP; flat in vec3 pc,pu,pv,pn; out vec4 o;
uniform sampler2D tA,tLace,tSky,tBc,tBn; uniform vec2 uSize,uRes; uniform vec4 uView,uVar,uVar2; uniform vec3 uSun,uEs,uBody,uKd,uMilk; uniform float uDbg,uBare,uPx,uGlint,uFoam,uSpeed,uCloud,uRain;
uniform sampler2D tB; const float PI=3.14159265;
vec3 sky(vec3 d,float l){ d.z=max(d.z,.03); vec2 p=d.xy/(length(d)+d.z)/1.04; return textureLod(tSky,p*.5+.5,l).rgb; }
float fres(float c){ float g=sqrt(1.796+c*c-1.)+0.; float a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.); return .5*a*a*(1.+b*b); }
vec4 two(sampler2DArray t,vec2 X,float w,vec2 gx,vec2 gy){ vec2 u=cuv(X,2); gx/=uL.z; gy/=uL.z; vec4 a=textureGrad(t,vec3(u,2.),gx,gy),b=textureGrad(t,vec3(mat2(1.,0.,0.,1.)*u+vec2(.37,.61),2.),gx,gy); return (a*w+b*(1.-w))/sqrt(w*w+(1.-w)*(1.-w)); }
float focus(vec2 e,float s){ float d=.16+.10*s,l0=max(0.,log2(d*${N}./uL.x)),l1=max(0.,log2(d*${N}./uL.y)); vec2 h=vec2(d,0.); vec2 a=textureLod(tDeriv,vec3(cuv(e+h.xy,0),0.),l0).xy*uAmp.x+textureLod(tDeriv,vec3(cuv(e+h.xy,1),1.),l1).xy*uAmp.y,b=textureLod(tDeriv,vec3(cuv(e-h.xy,0),0.),l0).xy*uAmp.x+textureLod(tDeriv,vec3(cuv(e-h.xy,1),1.),l1).xy*uAmp.y,c=textureLod(tDeriv,vec3(cuv(e+h.yx,0),0.),l0).xy*uAmp.x+textureLod(tDeriv,vec3(cuv(e+h.yx,1),1.),l1).xy*uAmp.y,g=textureLod(tDeriv,vec3(cuv(e-h.yx,0),0.),l0).xy*uAmp.x+textureLod(tDeriv,vec3(cuv(e-h.yx,1),1.),l1).xy*uAmp.y; float lap=(a.x-b.x+c.y-g.y)/(2.*d); return 1./clamp(1.+.254*s*lap,.34,4.); }
vec4 cubA(vec2 u){ vec2 s=u*uRes-.5,i=floor(s),f=s-i,f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/uRes,b=(i+1.5+w3/g1)/uRes; return g0.y*(g0.x*textureLod(tA,vec2(a.x,a.y),0.)+g1.x*textureLod(tA,vec2(b.x,a.y),0.))+g1.y*(g0.x*textureLod(tA,vec2(a.x,b.y),0.)+g1.x*textureLod(tA,vec2(b.x,b.y),0.)); }
// height of the lace at a parcel: high = the last places foam leaves
float laceAt(vec2 Y,vec2 gx,vec2 gy,float m){ mat2 R=mat2(.829,-.559,.559,.829); float a=textureGrad(tLace,Y/10.,gx/10.,gy/10.).x,b=textureGrad(tLace,R*Y/6.3+.31,R*gx/6.3,R*gy/6.3).x; return mix(a,b,m); }
// ---- the board: a relief seen through its own height
const vec2 BS=vec2(2.10,3.60);
vec2 buv(vec2 q){ return q/BS+.5; } float bh(vec4 t){ return t.z*1.6-.2; }
float solid(vec3 p,float l){  vec3 d=p-pc; vec3 q=vec3(dot(d,pu),dot(d,pv),dot(d,pn)); vec2 u=buv(q.xy); if(max(abs(q.x)/BS.x,abs(q.y)/BS.y)>.499) return 0.; float a=textureLod(tBc,u,l).a,h=bh(textureLod(tBn,u,min(l,2.))); return smoothstep(.35,.75,a)*smoothstep(-.01,.12,h-q.z); }
float shade(vec3 p,vec3 s,float l){ float k=0.; float H=length(p.xy-pc.xy); if(H>4.5||s.z<.02) return 1.; for(int i=0;i<7;i++){ float z=.03+.15*float(i)+.02*float(i*i)/6.; k=max(k,solid(p+s*(z/max(s.z,.15)),l)); } return 1.-k; }
float hull(vec3 q,vec3 s,float d){ vec3 p=q+vec3(s.xy/1.34,.747)*(d/.747); vec3 r=p-pc; vec2 u=vec2(dot(r,pu),dot(r,pv)); float l=length(max(abs(u)-vec2(.36-.18*u.y*u.y/3.,1.62),0.)); return mix(.12,1.,smoothstep(-.1,.16+.42*d,l)); }
void main(){
  vec2 X=vX,gx=dFdx(X),gy=dFdy(X); vec3 V=normalize(vec3(uView.xy,uView.z)-vP); float g=gust(X); vec4 T0=cubA(X/uSize); vec4 T1=textureLod(tB,X/uSize,0.); if(uBare>.5) T0=vec4(0.); float D=T0.x,B=T0.y,Pl=T0.z,Hz=T0.w;
  // the surface
  float fp=max(length(gx),length(gy)),l0=max(0.,log2(fp*${N}./uL.x)),l1=max(0.,log2(fp*${N}./uL.y)),l2=max(0.,log2(fp*${N}./uL.z)); vec4 d0=bic(tDeriv,cuv(X,0),0.,l0)*uAmp.x,d1=bic(tDeriv,cuv(X,1),1.,l1)*uAmp.y,d3=bic(tDeriv,cuv(X,3),3.,max(0.,log2(fp*${N}./uL.w)));
  float damp=1.-.55*smoothstep(.15,.9,Pl)-.25*smoothstep(.05,.4,D); damp=max(damp,.25); float a1=mix(1.,.62+.62*g,uWind.w),a2=(.30+1.05*g*g+.25*g)*damp*uAmp.z; if(uBare>.5) a1=a2=1.; float w=smoothstep(.36,.64,ns(X/3.1).x);
  vec4 d2=two(tDeriv,X,w,gx,gy)*a2; d1*=a1*mix(1.,damp,.4); float x0=textureLod(tDisp,vec3(cuv(X,0),0.),l0).w*uAmp.x,x1=textureLod(tDisp,vec3(cuv(X,1),1.),l1).w*uAmp.y*a1; vec4 S=d0+d1+d3; float xy=x0+x1; S.xy+=d2.xy;
  // breaking water is lumpy
  float lump=smoothstep(.1,.8,B)*.55+.25*smoothstep(.3,1.,D); 
  float mL=smoothstep(.40,.60,ns(X/2.3+4.).y); vec2 Y=X+T1.xy-uWind.xy*uWind.z*.013*uTime; vec2 wv=vec2(ns(Y/.55).x,ns(Y/.55+5.).y)-.5; Y+=wv*.16; float fine=clamp(T1.w+.55*exp(-T1.z/2.2)*smoothstep(.1,.6,D),0.,1.); float La=laceAt(Y,gx,gy,mL); if(fine>.01) La=mix(La,laceAt(Y*2.9+1.7,gx*2.9,gy*2.9,mL),fine);
  vec3 Tx=vec3(1.+S.z,xy,S.x),Ty=vec3(xy,1.+S.w,S.y); float J=Tx.x*Ty.y-xy*xy; vec3 n=cross(Tx,Ty); n.z=max(n.z,.22); n=normalize(n); vec2 m=-n.xy/n.z;
  // slope variance of what is too small to see
  float v2=(uVar.x+uVar.y*l2)*a2*a2/(max(uAmp.z*uAmp.z,1e-3)),va=v2+uVar.z*(.18+1.1*g*g)*damp+uVar2.x*l1; va=max(va,2e-4);
  if(uBare>.5) a1=1.; float cloud=1.-(1.-uBare)*uCloud*smoothstep(.42,.70,ns((X-uWind.xy*uTime*5.)/27.).x*.7+ns((X-uWind.xy*uTime*5.)/9.).y*.3);
  float sh=uBare>.5?1.:shade(vP,uSun,1.); vec3 Es=uEs*cloud; float mus=max(uSun.z,.02); vec3 Esky=textureLod(tSky,vec2(.5),5.5).rgb*.95;
  // ---- light out of the water
  vec3 Lw=normalize(vec3(uSun.xy/1.34,sqrt(max(.05,1.-dot(uSun.xy,uSun.xy)/1.796)))); vec3 Nr=refract(-V,n,.746); float hz=0.; float foc=0.; vec3 Lb=vec3(0.),wsum=vec3(0.); vec2 Xh=X; float h0=vP.z;
  { // four depths along the refracted ray; how much water the sun has crossed to get there follows from the real shape of the surface
    for(int i=0;i<4;i++){ float s=i==0?.35:i==1?1.0:i==2?2.4:6.; vec3 q=vP+Nr*s; float dz=s; vec2 e=q.xy+Lw.xy/Lw.z*s-(vP.xy-X); float lh=max(0.,log2((.5+s*.35)*${N}./uL.x)); float hs=textureLod(tDisp,vec3(cuv(e,0),0.),lh).z*uAmp.x+(i<2?textureLod(tDisp,vec3(cuv(e,1),1.),max(0.,log2((.3+s*.3)*${N}./uL.y))).z*uAmp.y:0.); float up=max(hs-q.z,.05)/Lw.z; float dh=max(h0*0.+hs-q.z,.05);
      vec3 K=uKd*(1.+1.2*Hz); float wt=i==0?.55:i==1?.95:i==2?2.2:6.; vec3 ex=exp(-K*(s*1.05)); float fo=focus(e,s); foc+=fo*(i==0?.3:i==1?.4:i==2?.3:0.); float shd=i<3?shade(q+vec3(0.,0.,s*.0),uSun,1.+2.*s)*mix(1.,hull(q,uSun,s),1.):1.; vec3 su=fo*exp(-K*up)*shd,sk=exp(-K*dh*1.15)*mix(1.,hull(q,vec3(0.,0.,1.),s*1.6),.8); Lb+=wt*ex*(Es*mus*su+Esky*sk*.9); wsum+=wt*ex*exp(-K*s); } }
  float Tn=1.-fres(max(.05,dot(n,uSun))); float face=clamp(1.+(dot(n,uSun)/mus-1.)*min(1.,mus*1.4),.2,1.8); vec2 sa=normalize(uSun.xy+1e-4); float rel=-dot(d0.xy+d1.xy*.9+d2.xy*.5,sa); vec3 body=uBody*Lb/wsum*clamp(1.+(1.15*rel+.10*h0)*(1.-uBare),.42,1.8)*mix(1.,Tn,.5);
  vec3 Ed=Es*mus*sh*mix(1.,face,.6)+Esky; float k0=smoothstep(.02,.75,Hz); float hs2=.45+1.1*ns(Y/1.7).x; body=mix(body,body*.6+uMilk*(Es*mus*sh*foc+Esky)*vec3(.004,.052,.066),k0*hs2*.62);
  float crest=clamp((1.-J)*1.1-.12,0.,1.)*smoothstep(-.1,.9,h0); body+=uMilk*vec3(.012,.085,.080)*(Es*mus*(.6+.8*max(0.,face-1.))+Esky)*crest*crest*.8;
  // bubble plume: bright and blue-green, its red eaten by the water above and between the bubbles
  float pn2=.62+.76*ns(X/.9+T1.xy).z; float bil=textureLod(tLace,Y/7.7+.17,3.4).x*.6+textureLod(tLace,Y/3.1+.57,2.6).x*.4; float P=max(0.,Pl*(.55+1.0*bil+.3*pn2)-.22*(1.-bil)); float cov=1.-exp(-P*1.45); vec3 pc1=mix(mix(vec3(.016,.19,.29),vec3(.060,.40,.46),smoothstep(.1,.9,P)),vec3(.40,.70,.72),smoothstep(.8,2.2,P)); body=mix(body,pc1*(Es*mus*mix(.55,1.,sh)*mix(1.,foc,.55)*.95+Esky)*.62,cov*.80);
  // ---- light off the water
  float cv=max(dot(n,V),.05),F=fres(cv); vec3 R=reflect(-V,n); float occ=1.; if(R.z<.12){ occ=smoothstep(-.25,.12,R.z); } vec3 Ls=sky(R,2.+4.*clamp(sqrt(va)*2.4,0.,1.)); vec3 refl=F*Ls*mix(.35,1.,occ)*(uBare>.5?1.:1.25+.9*uRain);
  // the sun: every pixel holds a few facets, each with its own slope that turns with the ripples
  vec3 Hh=normalize(V+uSun); vec2 ms=-Hh.xy/Hh.z; float Fs=fres(max(.05,dot(V,Hh))),geo=1./(4.*max(cv,.15)*pow(Hh.z,4.)); float gl=0.; { vec2 dm=ms-m; float q=dot(dm,dm)/va; if(q<26.&&uSun.z>0.){ float sf=.00013+va*.006; float cs=.052; vec2 c=X/cs; vec2 c0=floor(c); for(int i=0;i<2;i++){ vec2 id=i==0?c0:floor(c*1.37+vec2(9.3,4.1))+77.; float r1=h21(id),r2=h21(id+311.),r3=h21(id+717.),r4=h21(id+1031.); float A=sqrt(-2.*log(max(r1,1e-4))),ph=6.2832*r2,om=4.+13.*r3; vec2 de=A*sqrt(va)*vec2(cos(ph+uTime*om),sin(ph*1.7+uTime*om*.83+r4*6.28))*1.0; vec2 u=dm-de; gl+=.5*(.35+1.3*r4)*exp(-dot(u,u)/(2.*sf))/(2.*PI*sf); } gl=mix(gl,exp(-q*.5)/(2.*PI*va),.12); } }
  vec3 sun=Fs*geo*gl*Es*PI*sh*uGlint; sun=min(sun,vec3(24.));
  vec3 L=body*(1.-F)+refl+sun;
  // ---- foam
  float comp=1./clamp(J,.45,1.6); float old=smoothstep(3.,16.,T1.z),tear=ns(X/1.9+vec2(3.,8.)).z*.6+ns(X/5.3+1.).x*.4; float De=clamp(D*mix(1.,comp,.6),0.,1.15)*mix(1.,smoothstep(.30,.62,tear)*1.35,.35+.55*old*(1.-smoothstep(.3,.6,D))); De=max(De,smoothstep(.12,.75,B)*(.55+.5*La)); float wd=.055+.10*clamp(log2(fp/.02)*.35,0.,1.); float Lf2=laceAt(Y*4.3+3.7,gx*4.3,gy*4.3,.5)-.5,Lm=laceAt(Y*1.9+1.3,gx*1.9,gy*1.9,.3)-.5; float edge=De-(1.-La)+(Lf2*.17+Lm*.15)*smoothstep(.02,.2,De)*(1.-.5*smoothstep(.2,.8,B)); float c=smoothstep(-wd,wd,edge)*smoothstep(.0,.05,De); 
  float thick=clamp(edge/.62+.04+.5*B,0.,1.); 
  if(c>.002){ float e=max(fp,.035); vec2 ex=vec2(e,0.); float hx=laceAt(Y+ex.xy,gx,gy,mL)-laceAt(Y-ex.xy,gx,gy,mL),hy=laceAt(Y+ex.yx,gx,gy,mL)-laceAt(Y-ex.yx,gx,gy,mL); float bx=ns((X+T1.xy)/.21+uTime*vec2(.3,.1)).x-ns((X+T1.xy)/.21+vec2(.2,0.)+uTime*vec2(.3,.1)).x,by=ns((X+T1.xy)/.21+uTime*vec2(.3,.1)).x-ns((X+T1.xy)/.21+vec2(0.,.2)+uTime*vec2(.3,.1)).x; vec2 fm=m*.9-vec2(hx,hy)*(.035+.06*thick)/(2.*e)*1.2+vec2(bx,by)*(1.6*smoothstep(.1,.8,B)+.55*thick); vec3 fn=normalize(vec3(-fm,1.)); float nl=clamp(dot(fn,uSun)*.82+.18*mus,0.,1.); vec3 alb=mix(vec3(.24,.32,.335),vec3(.66,.675,.68),thick)*(1.+.35*Lf2+.25*Lm); float ao=mix(.55,1.,clamp(.35+.9*thick-.55*length(fm)+.5*Lm,0.,1.)); vec3 Lf=alb*(Es*nl*mix(.12,1.,sh)+Esky*ao); L=mix(L,Lf,c*mix(.30,1.,smoothstep(.03,.42,thick))*mix(1.,.62,old*(1.-smoothstep(.2,.7,D)))); }
  // ---- the board
  { vec3 ro=vec3(uView.xy,uView.z),rd=-V; vec3 rel=ro-pc; float dn=dot(rd,pn); vec3 lro=vec3(dot(rel,pu),dot(rel,pv),dot(rel,pn)),lrd=vec3(dot(rd,pu),dot(rd,pv),dn); vec2 at0=lro.xy+lrd.xy*(-lro.z/lrd.z);
    if(uBare<.5&&abs(at0.x)<BS.x*.62&&abs(at0.y)<BS.y*.6){ vec2 sl=lrd.xy/lrd.z; vec2 q=at0; vec4 bn=vec4(0.); float hh=1.1,al=0.; for(int i=0;i<14;i++){ hh=1.1-.088*float(i); q=at0+sl*hh; vec2 u=buv(q); if(max(abs(q.x)/BS.x,abs(q.y)/BS.y)>.499) continue; bn=textureLod(tBn,u,0.); al=textureLod(tBc,u,0.).a; if(al>.3&&bh(bn)>hh-.02) break; } float h1=al>.3?bh(bn):.1; q=at0+sl*h1; vec2 u=buv(q); float bl=max(0.,log2(fp*267.)-.35); vec4 bc=vec4(0.); if(max(abs(q.x)/BS.x,abs(q.y)/BS.y)<.499){ bc=textureLod(tBc,u,bl); bn=textureLod(tBn,u,bl); }
      if(bc.a>.01){ h1=bh(bn); vec3 wp=pc+pu*q.x+pv*q.y+pn*h1; vec2 bnx=bn.xy*2.-1.; vec3 ln=vec3(bnx,sqrt(max(.02,1.-dot(bnx,bnx)))),wn=normalize(pu*ln.x+pv*ln.y+pn*ln.z); float dep=vP.z-wp.z; float self=0.; for(int i=0;i<3;i++){ vec2 j=vec2(float(i)-1.,float(i*i%3)-1.)*.022; self+=shade(wp+pn*.045+pu*j.x+pv*j.y,uSun,2.2)/3.; } float wet=smoothstep(-.10,-.01,dep); vec3 al3=pow(bc.rgb,vec3(1.15))*.72; al3*=mix(1.,.55,wet); vec3 Lo=al3*(Es*max(dot(wn,uSun),0.)*self+Esky*bn.a*(.6+.4*wn.z)+body*.35*(1.-wn.z)); vec3 hv=normalize(V+uSun); float sp=pow(max(dot(wn,hv),0.),mix(28.,160.,wet)); Lo+=Es*self*sp*mix(.10,1.2,wet)*.35+fres(max(dot(wn,V),.05))*sky(reflect(-V,wn),4.)*mix(.25,1.,wet)*bn.a;
        float under=smoothstep(-.012,.02,dep); vec3 Kt=vec3(.9,.16,.12); vec3 Lu=Lo*exp(-Kt*max(dep,0.)*2.)*.92+refl+body*(1.-exp(-3.*max(dep,0.))); L=mix(L,mix(Lo,mix(Lu,L,smoothstep(.05,.35,dep)),under),bc.a); } } }
  o=vec4(max(L,0.),1.); if(uDbg>.5) o.rgb=uDbg<1.5?body:uDbg<2.5?refl*4.:uDbg<3.5?vec3(cloud*.1):uDbg<4.5?vec3(clamp(face*.05,0.,1.)):uDbg<5.5?vec3(foc*.05):Lb/wsum*.1; }`
export const postFS = `
in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uRes; uniform vec4 uExp,uGrade; uniform vec3 uTint; uniform float uTime;
vec3 at(vec2 u,float l){ return textureLod(tC,u,l).rgb; }
vec3 soft(vec2 u,float l){ vec2 e=exp2(l)/uRes*.75; return .25*(at(u+e,l)+at(u-e,l)+at(u+vec2(e.x,-e.y),l)+at(u+vec2(-e.x,e.y),l)); }
vec3 curve(vec3 x){ float g=uExp.y; vec3 p=pow(max(x,0.),vec3(g)); return p/(p+pow(.18,g)*(1./.18-1.)); }
float h(vec2 p){ uvec2 q=uvec2(ivec2(p)); q=q*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n>>8)/16777216.; }
void main(){ vec2 e=1./uRes; vec3 c=at(vUv,0.); vec3 b=.25*(at(vUv+vec2(e.x,0.)*.8,0.)+at(vUv-vec2(e.x,0.)*.8,0.)+at(vUv+vec2(0.,e.y)*.8,0.)+at(vUv-vec2(0.,e.y)*.8,0.)); c=mix(c,b,.5);
  vec3 g=soft(vUv,2.)*.5+soft(vUv,3.5)*.3+soft(vUv,5.)*.2; c=mix(c,g,uExp.z); vec2 q=vUv-.5; c*=1.-uExp.w*dot(q,q)*1.6; if(uGrade.w>.5){ c=at(vUv,0.)*4.; o=vec4(mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)),1.); return; } c*=uExp.x*uTint; { float Y=max(dot(c,vec3(.25,.60,.15)),1e-5); vec3 a=curve(c),k=c/Y*curve(vec3(Y)).x; c=mix(a,min(k,vec3(1.2)),.55*(1.-smoothstep(.15,.8,Y))); } float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uGrade.x); c=c*(1.-uGrade.y)+uGrade.y*vec3(.012,.020,.030)*2.;
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); float t=floor(uTime*24.)*17.; vec3 r=vec3(h(gl_FragCoord.xy+t),h(gl_FragCoord.xy+t+91.),h(gl_FragCoord.xy+t+177.))-.5; c+=(r*.35+(r.x+r.y+r.z)*.25)*uGrade.z*(1.-.6*l); o=vec4(c,1.); }`
