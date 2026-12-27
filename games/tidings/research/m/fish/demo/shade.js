// Shaders of this page. The vertex programs that bend the fish come from the game (deform.js); the light here is a small model of its own, after the same rules.
import { SPINE, BODY, FIN, EYE } from './deform.js'
const V = '#version 300 es\nprecision highp float; precision highp int;\n', F = V + 'precision highp sampler2D;\nout vec4 oC;\n'
const COMMON = `
uniform vec3 uEye,uSun; uniform float uAir,uTime,uFloor,uCa,uYaw; uniform vec2 uGo; uniform sampler2D tCa; uniform vec4 uBack[14];
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec2 world(vec2 p){ float c=cos(uYaw),s=sin(uYaw); return uGo+vec2(c*p.x+s*p.y,c*p.y-s*p.x); }
// light through the waves: two sizes of the same net, brighter where the surface gathers the sun
float caustic(vec3 p,float lod){ vec2 q=world(p.xz+uSun.xz/uSun.y*(1.6-p.y)); float a=textureLod(tCa,q/1.9,lod).r,b=textureLod(tCa,q.yx/1.13+.37,lod+.8).r; float c=mix(a,b,.45)*mix(1.,.55+.6*b,.5); c=3.6*(1.-exp(-c/3.6))*1.13; return mix(1.,.2+.8*c,uCa); }
const vec3 SUNW=vec3(1.06,1.26,1.08)*2.3,DEEP=vec3(.004,.050,.075),UPW=vec3(.13,.46,.50);
vec3 waterIn(vec3 d){ float u=d.y; vec3 c=mix(DEEP,vec3(.008,.105,.140),smoothstep(-.75,.35,u)); c=mix(c,UPW,smoothstep(.30,.95,u)*.8); return c+vec3(.05,.12,.10)*pow(max(dot(d,uSun),0.),6.); }
vec3 skyIn(vec3 d,float r){ float u=d.y; vec3 z=vec3(.055,.105,.165),h=vec3(.50,.315,.205),c=mix(h,z,smoothstep(-.02,.55+.3*r,max(u,0.))); float s=max(dot(d,uSun),0.); c+=vec3(1.,.60,.30)*(.60*pow(s,7.)+1.6*pow(s,mix(220.,24.,r))); vec3 sea=mix(vec3(.016,.034,.046),vec3(.20,.165,.14),pow(1.-clamp(-u,0.,1.),7.)); return mix(sea,c,smoothstep(-.03-.25*r,.03+.25*r,u)); }
vec3 around(vec3 d,float r){ return uAir>.5?skyIn(d,r):waterIn(d); }
vec3 veil(vec3 c,float d){ return uAir>.5?c:c*exp(-vec3(.34,.10,.085)*d)+vec3(.007,.082,.108)*(1.-exp(-vec3(.20,.17,.16)*d)); }
vec3 film(vec3 c){ c*=uAir>.5?.92:1.12; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float ggx(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; return a/(3.1416*d*d); }
`
const HEAD = `uniform mat4 uVP,modelMatrix; out vec3 vP,vN,vT,vX,vR; out vec2 vUv,vS; out vec4 vB; flat out int vId; out vec4 vAA; out vec2 vPh; in vec3 position,normal; in vec2 uv,aS;\n`
export const SKIN_V = V + HEAD + SPINE + BODY + `void main(){ vec3 p=position,n=normal,t; vR=position; fishDeform(p,n,t); vP=p; vN=n; vT=t; vX=gLat; vUv=uv; vS=aS; vB=aB; vId=0; vAA=aA; vPh=vec2(0.); gl_Position=uVP*vec4(p,1.); }`
export const FIN_V = V + HEAD + SPINE + FIN + `void main(){ vec3 p=position,n=normal,t; vR=position; fishDeform(p,n,t); vP=p; vN=n; vT=t; vX=gLat; vUv=uv; vS=aS; vB=aB; vId=int(aA.w+.5); vAA=vec4(aC.zw,aB.y,0.); vPh=vec2(aP.x,aP.y); gl_Position=uVP*vec4(p,1.); }`
export const EYE_V = V + HEAD + SPINE + EYE + `out vec3 eX,eY,eZ; void main(){ vec3 p=position,n=normal,t; vR=position; fishDeform(p,n,t); vP=p; vN=n; vT=t; vX=gLat; vUv=vec2(-uv.x,uv.y); vS=aS; vB=aB; vId=0; vAA=aA; vPh=vec2(0.); vec3 q_; vec4 r_; float f_; spineAt(aA.z,q_,r_,f_); vec3 a_=normalize(aB.xyz),y_=normalize(vec3(0.,1.,0.)-a_*a_.y),x_=-cross(a_,y_)*aA.w; eZ=qrot(r_,a_); eY=qrot(r_,y_); eX=qrot(r_,x_); gl_Position=uVP*vec4(p,1.); }`
const IN = 'in vec3 vP,vN,vT,vX,vR; in vec2 vUv,vS; in vec4 vB; flat in int vId; in vec4 vAA; in vec2 vPh;\n'
export const SKIN_F = F + COMMON + IN + `
uniform sampler2D tSkin; uniform vec4 uForm,uSilver,uScale; uniform vec3 uTint,uMouth; uniform float uShow,uWet,uBelly;
const vec3 W=vec3(.25,.6,.15);
vec3 photo(float t,float v,float l){ vec3 c=textureLod(tSkin,vec2(min(t/uForm.y,.965),v),l).rgb; return c*c; }
// one overlapping scale: how far inside its edge, where in it, and a number of its own (as in the game)
float scale(vec2 s,out vec2 d,out vec4 h){ float R=.678,row=floor(s.y),bx=1e9; vec2 id=vec2(0.);
for(int j=0;j<2;j++){ float r=j==0?row:row+(fract(s.y)<.5?-1.:1.),y=(s.y-r-.5)*.92,w=R*R-y*y; if(w<=0.) continue; w=sqrt(w); float o=.5*mod(r,2.)+.5,x=ceil(s.x-w-o)+o; if(x-s.x<w&&x<bx){ bx=x; id=vec2(x,r+.5); } }
d=(s-id)*vec2(1.,.92); vec4 q=fract((id*1.31).xyxy*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); h=fract((q.xxyz+q.yzzw)*q.zywx); return R-length(d); }
void main(){
float t=vB.w,v=vUv.y<.5?vUv.y*2.:2.-2.*vUv.y,flesh=smoothstep(.3,.75,vB.y),side=vR.x>=0.?1.:-1.;
vec3 N=normalize(vN),T=normalize(vT-N*dot(vT,N)),B=cross(N,T)*side,E=normalize(uEye-vP),L=normalize(vX)*side; if(!gl_FrontFacing) N=-N;
vec2 px=fwidth(vec2(t/uForm.y*1536.,v*480.)); float lod=log2(max(max(px.x,px.y),1e-3));
vec3 al=photo(t,v,max(lod,0.)),lo=photo(t,v,4.); float rel=(dot(al,W)+.012)/(dot(lo,W)+.012);
vec2 e=vec2(2.5/1536.*uForm.y,2.5/480.)*max(1.,exp2(lod)*.5),g=vec2(dot(photo(t+e.x,v,max(lod,1.))-photo(t-e.x,v,max(lod,1.)),W),dot(photo(t,v+e.y,max(lod,1.))-photo(t,v-e.y,max(lod,1.)),W))/(dot(lo,W)+.03);
vec2 slope=-clamp(g,-1.2,1.2)*vec2(.20,.20)*step(.5,uShow);
float sil=smoothstep(uSilver.x,uSilver.y,v)*mix(.45,1.,smoothstep(.05,.30,dot(lo,W)))*clamp(.4+.6*rel,.5,1.15)*uSilver.z*mix(1.,uBelly,smoothstep(.66,.98,v)); sil=clamp(sil,0.,1.);
// the scales: each one a little plate with its own tilt
vec2 d; vec4 h; float big=smoothstep(130.,40.,uScale.x)*step(.02,uScale.z),spx=max(fwidth(vS.x),fwidth(vS.y)),on=step(uForm.z+.01,t)*(1.-smoothstep(.35,.9,spx))*(1.-flesh)*step(1.5,uShow)*step(.02,uScale.z),in_=scale(vS,d,h),k=clamp(uScale.z*3.,.25,1.);
slope+=(((vec2(h.x+h.z,h.y+h.w)-1.)*vec2(.10,.075)-d*vec2(.17,.22))*k)*on; float rim=smoothstep(.10,.0,in_)*on*k; al*=mix(1.,1.+.34*(h.w-.45),on*k)*(1.-.34*rim); sil*=(1.+.5*(h.z-.6)*on*k)*(1.-.4*rim);
float ao=mix(.55,1.,vB.x)*mix(1.,clamp(rel,.45,1.1),.4*step(.5,uShow));
al=mix(al,uMouth*mix(.10,.75,smoothstep(.2,.95,vB.x)),flesh); sil*=1.-flesh;
if(uShow<.5){ al=vec3(.40,.43,.43); sil=0.; al=mix(al,vec3(.16,.08,.07),flesh); }
vec3 n=normalize(N-T*slope.x-B*slope.y),m=normalize(mix(n,L+(n-N)*1.2,.55*sil*smoothstep(.02,.5,dot(N,L))));  // silver plates stand upright, whatever the roundness of the body
float wet=uAir>.5?uWet:1.,rough=mix(.52,.26,wet)+.1*clamp(1.-rel,-.3,.6);
if(uAir>.5&&uShow>.5){ float l=dot(al,W); al=mix(mix(vec3(l),al,.72)*.86+.012,pow(al,vec3(1.18))*1.0,wet); sil*=mix(.55,1.,wet); }
float nl=max(dot(n,uSun),0.),w0=smoothstep(-.03,.26,dot(N,uSun)),nv=clamp(dot(n,E),0.,1.); vec3 H=normalize(uSun+E),col;
if(uShow<1.5&&uShow>.5){ col=al*(1.1+.6*N.y+.6*w0*nl); }
else if(uAir<.5){
  float ca=caustic(vP,max(log2(length(fwidth(vP))*170.),1.2)); vec3 S=SUNW*ca*w0;
  vec3 am=mix(vec3(.030,.120,.135),vec3(.20,.56,.60),smoothstep(-.9,.95,n.y));
  col=al*(1.-.82*sil)*(S*nl*.42+am*ao)+vec3(.02,.06,.06)*al;
  vec3 f0=mix(vec3(1.),min(al/max(dot(al,W),.04),vec3(1.7)),.45)*uTint,R=reflect(-E,m); col+=sil*f0*ao*(waterIn(R)*1.25+S*(.10*max(dot(m,uSun),0.)+.10*ggx(max(dot(m,H),0.),.42)));
} else {
  vec3 K=vec3(3.3,2.35,1.55)*w0,am=mix(vec3(.10,.10,.11),vec3(.34,.40,.50),smoothstep(-.8,.9,n.y)); col=al*(1.-.8*sil)*(K*nl*.40+am*ao*.95);
  vec3 R=reflect(-E,m),f0=mix(vec3(1.),min(al/max(dot(al,W),.04),vec3(1.7)),.5)*uTint; col+=sil*f0*ao*(skyIn(R,rough+.25)*.62+K*.10*ggx(max(dot(m,H),0.),rough+.12));
  // the film of water: one smooth coat that covers the scales; dry skin has none
  float n1=noise(vec2(t*60.,v*22.)),n2=noise(vec2(t*190.+7.,v*70.)); vec3 c=normalize(N-(T*slope.x+B*slope.y)*mix(.45,.22,wet)-T*(n1-.5)*.10*wet-B*(n2-.5)*.12*wet); float fr=.024+.80*pow(1.-clamp(dot(c,E),0.,1.),5.);
  float glow=smoothstep(.34,.62,n1*.6+n2*.4); col+=wet*ao*(fr*skyIn(reflect(-E,c),.05)+K*(.024*min(ggx(max(dot(c,H),0.),.16),60.)*1.7+.10*glow*exp(-pow(max(0.,acos(min(dot(c,H),1.)))/.16,2.)))); col+=(1.-wet)*K*.04*ggx(max(dot(n,H),0.),.5)*.35;
}
oC=vec4(film(veil(col,distance(uEye,vP))),1.); }`
export const FIN_F = F + COMMON + IN + `
uniform sampler2D tFin,tSkin; uniform vec4 uForm,uSilver; uniform float uShow,uWet,uWire; uniform vec4 uK[12];
void main(){
vec4 c=vPh.x>-.5&&vPh.y>=0.?texture(tFin,vPh):vec4(.2,.12,.1,1.); float h=vAA.z; c.rgb*=c.rgb; vec4 k=uK[vId]; // k: part (2 = tail), how much light goes through
float rays=vUv.x,w=fwidth(rays); vec3 N=normalize(vN),E=normalize(uEye-vP);
float a=c.a; if(uWire>.5){ float f=abs(fract(rays)-.5),r=1.-smoothstep(.6,1.6,f/max(w,1e-4)),e=(1.-smoothstep(.0,1.5,abs(c.a-.5)/max(fwidth(c.a),1e-3)))*step(.02,c.a),b=1.-smoothstep(.0,1.4,abs(h-.02)/max(fwidth(h),1e-4)); if(c.a<.3) discard; oC=vec4(.80,.93,.93,max(max(r*.55*(1.-smoothstep(.35,.8,w)),e*.95),b*.6)+.07); return; }
float rt=k.x>1.5?1.-smoothstep(.02,.045,vR.z+uForm.w-uForm.y):0.; if(max(a,rt)<.45) discard; a=max(a,rt); vec3 al=c.a<.3?vec3(.10,.045,.03):c.rgb;
if(k.x>1.5&&vR.z+uForm.w<uForm.y+.05){ vec3 sk=textureLod(tSkin,vec2(.95,clamp(.42-vR.y*4.,.16,.60)),1.).rgb; al=mix(sk*sk*.8,al,smoothstep(-.02,.05,vR.z+uForm.w-uForm.y)); }
if(uShow<.5) al=vec3(.40,.43,.43);
float up=dot(N,uSun),front=max(up,0.),back=max(-up,0.); vec3 col; float thin=smoothstep(.0,.35,h)*k.y,lum=dot(al,vec3(.3,.5,.2)); vec3 gl=mix(al,pow(max(al,vec3(1e-3)),vec3(.62)),.8);
if(uShow<1.5&&uShow>.5) col=al*1.5;
else if(uAir<.5){ float ca=caustic(vP,1.6); vec3 am=mix(vec3(.030,.120,.135),vec3(.20,.56,.60),smoothstep(-.9,.95,N.y)); col=al*(SUNW*ca*front*.40+am)+gl*thin*SUNW*ca*back*.34; }
else { vec3 K=vec3(3.3,2.35,1.55),am=mix(vec3(.10,.10,.11),vec3(.34,.40,.50),smoothstep(-.8,.9,N.y)); col=al*(K*front*.40+am)+gl*thin*K*(back*.42+.25*pow(max(dot(-E,uSun),0.),5.)); vec3 H=normalize(uSun+E); float fr=.02+.5*pow(1.-clamp(dot(N,E),0.,1.),5.); col+=uWet*(fr*skyIn(reflect(-E,N),.2)+K*.02*ggx(max(dot(N,H),0.),.28)); }
oC=vec4(film(veil(col,distance(uEye,vP))),smoothstep(.4,.75,a)); }`
export const EYE_F = F + COMMON + IN + `
in vec3 eX,eY,eZ; uniform vec4 uE[4]; uniform float uShow,uWet;
void main(){ vec3 N=normalize(vN),E=normalize(uEye-vP),X=normalize(eX),Y=normalize(eY),Z=normalize(eZ),r=refract(-E,N,1./1.336); vec3 l=vec3(dot(r,X),dot(r,Y),dot(r,Z)); float R=length(vUv); vec2 ip=vUv+l.xy*max(.40-.45*R*R,0.)/max(-l.z,.22)*.75; float ir=length(ip),pr=uE[0].w*.93,q=clamp((ir-pr)/(.93-pr),0.,1.),an=atan(ip.y,ip.x),w=fwidth(ir)+.01;
vec3 a=mix(uE[0].rgb*1.7,uE[1].rgb,smoothstep(.0,.35,q)); a=mix(a,uE[2].rgb,smoothstep(.5,1.,q)); a*=1.+.5*(noise(vec2(an*7.,ir*9.))-.5)+.4*(noise(vec2(an*19.,ir*5.))-.5); a*=mix(1.1,.35,smoothstep(-.3,.8,ip.y)); a+=uE[0].rgb*1.4*exp(-pow((ir-pr-.03)/.022,2.)); float pup=smoothstep(pr+w,pr-w,ir); a=mix(a,uE[3].rgb,pup); a*=1.-.85*smoothstep(.80,1.02,R);
if(uShow<.5) a=vec3(.40,.43,.43)*(1.-.75*pup);
vec3 am=uAir>.5?mix(vec3(.12),vec3(.34,.40,.50),.5+.5*N.y):mix(vec3(.05,.16,.18),vec3(.20,.56,.60),.5+.5*N.y),S=uAir>.5?vec3(3.3,2.35,1.55):SUNW*caustic(vP,1.5); vec3 col=a*(am+S*max(dot(N,uSun),0.)*.42)*1.25; vec3 H=normalize(uSun+E); float fr=uAir>.5?.036+.7*pow(1.-max(dot(N,E),0.),5.):.006;
col+=fr*around(reflect(-E,N),.05)+S*(uAir>.5?.022:.007)*min(ggx(max(dot(normalize(N+Z*.25),H),0.),.075),60.); oC=vec4(film(veil(col,distance(uEye,vP))),1.); }`
export const BG_V = V + 'out vec2 q; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,.99999,1.); }'
export const BG_F = F + COMMON + `
in vec2 q; uniform mat4 uInv; uniform float uGrid;
void main(){ vec4 p=uInv*vec4(q,1.,1.); vec3 d=normalize(p.xyz/p.w-uEye),c;
if(uAir>.5){ c=skyIn(d,.35); if(d.y<0.){ float z=-1.3/min(d.y,-.004); vec2 w=(uEye.xz+d.xz*z)*vec2(3.,3.); float f=exp(-z*.10); c=mix(c,c*(.72+.62*noise(w+uTime*.6)),f*.75); } }
else { c=waterIn(d);
  // shafts: the same net of light, looked through along the ray
  float s=0.,far=5.; for(int i=0;i<12;i++){ float k=(float(i)+.35+.3*hash(gl_FragCoord.xy))/12.*far; vec3 x=uEye+d*k; if(x.y<uFloor||x.y>1.5) continue; s+=(caustic(x,5.)-.95)*exp(-k*.30); } c+=vec3(.045,.115,.105)*s*.34*smoothstep(-.6,.5,d.y+.35);
  float z=(uFloor-uEye.y)/d.y; if(z>0.){ vec3 x=uEye+d*z; vec2 w=world(x.xz); float lod=max(log2(z*z/abs(uEye.y-uFloor)*.0022*170.),0.),n=noise(w*3.1)*.6+noise(w*9.)*.3+noise(w*41.)*.25*exp(-z*.6),rp=sin(w.y*17.+3.*noise(w*1.7)+2.*noise(w*4.))*exp(-z*.35);
    vec3 sd=vec3(.235,.225,.165)*(.60+.50*n+.10*rp); float ca=caustic(x,lod),sh=1.; vec2 o=x.xz+uSun.xz/uSun.y*(0.-uFloor); for(int i=0;i<13;i++){ vec4 a=uBack[i],b=uBack[i+1]; vec2 ab=b.xy-a.xy,m=o-a.xy; float t=clamp(dot(m,ab)/dot(ab,ab),0.,1.),r=mix(a.z,b.z,t); sh=min(sh,smoothstep(r*.55,r*1.5+.05,length(m-ab*t))); }
    vec3 g=sd*(SUNW*(1.+(ca-1.)*.85)*.36*mix(.25,1.,sh)+vec3(.13,.40,.43)*mix(.72,1.,sh)); if(uGrid>0.){ vec2 f=abs(fract(w*2.-.5)-.5)/fwidth(w*2.); g+=vec3(.25,.4,.4)*uGrid*(1.-min(min(f.x,f.y),1.))*exp(-z*.5); } c=mix(c,veil(g,z),1.-smoothstep(1.6,7.,z)); } }
c+=(hash(gl_FragCoord.xy+uTime)-.5)*.004; oC=vec4(film(c),1.); }`
// ribbons for the drawn body: rest place a → b, bent by the same spine
export const LINE_V = V + SPINE + `uniform mat4 uVP; uniform vec2 uRes; uniform float uLift; in vec3 a,b; in vec4 k; out vec4 vK; out float vE;
vec3 bent(vec3 r){ vec3 p; vec4 q; float f; spineAt(r.z,p,q,f); return p+qrot(q,vec3(r.xy*(1.+uLift),0.)); }
void main(){ vec4 A=uVP*vec4(bent(a),1.),B=uVP*vec4(bent(b),1.); vec2 d=normalize((B.xy/B.w-A.xy/A.w)*uRes+1e-5),n=vec2(-d.y,d.x); int i=gl_VertexID; vec4 p=(i==0||i==2||i==3)?A:B; float s=(i<2||i==4)?1.:-1.; vE=s; p.xy+=(n*s*(k.y*.5+.6)+d*((i==0||i==2||i==3)?-.4:.4))/uRes*2.*p.w; p.z-=.0004*p.w; vK=k; gl_Position=p; }`
export const LINE_F = F + 'in vec4 vK; in float vE; uniform vec3 uInk,uMark; uniform float uFade; void main(){ float w=vK.y*.5+.6; oC=vec4(mix(uInk,uMark,clamp(vK.x,0.,1.)),(1.-smoothstep(w-1.1,w,abs(vE)*w))*vK.z*uFade); }'
// the net of light: a grid whose points are pushed along the slope of the surface; brightness = area before / area after
export const CA_V = V + `uniform float uT; uniform float uAmp; out vec2 a,b; const float M=170.;
void main(){ int q=gl_VertexID/6,c=gl_VertexID%6; vec2 i=vec2(q%170,q/170)+vec2(c==1||c==4||c==5?1.:0.,c==2||c==3||c==5?1.:0.); vec2 u=(i/M)*1.3-.15,s=vec2(0.);
for(int n=0;n<15;n++){ float f=float(n),an=f*2.399+.4*sin(f*7.),r=1.6+f*.62; vec2 k=floor(vec2(cos(an),sin(an))*r+.5); float l=length(k); if(l<.5) continue; float w=sqrt(l)*1.75; s+=k/l*cos(6.2832*dot(k,u)-uT*w+f*1.7)*pow(l,-.35); }
a=u; b=u+s*.0100*uAmp; gl_Position=vec4(b*2.-1.,0.,1.); }`
export const CA_F = F + 'in vec2 a,b; uniform float uS; void main(){ vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b); float A=abs(ax.x*ay.y-ax.y*ay.x),B=abs(bx.x*by.y-bx.y*by.x); oC=vec4(min(A/max(B,1e-9),5.)*uS); }'
