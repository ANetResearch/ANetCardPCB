// What happens on the confirmation page once the address is on the list: confetti, and a letter that unfolds and is written out by hand.
// window.celebrate() is called by the script of pages.mjs; on the page of somebody who had confirmed before, this script calls it itself.
//
// Paper in the air: every piece is slowed down by the air and falls at its own even speed, turning over as it falls. Streamers are a
// chain of points that follow the first one. Some pieces come to rest on the upper edge of the letter. A pointer that moves fast blows
// pieces away, a tap anywhere lets off a small charge. The loop runs only while something moves; readers who ask for less motion get
// the letter at once and no confetti.
export const PARTY = `
(function(){
var d=document,w=window,root=d.documentElement,main=d.querySelector('main'),stage=d.querySelector('.stage'),letter=d.querySelector('.letter'),sheet=d.querySelector('.sheet'),air=d.querySelector('canvas');
if(!main||!letter||!sheet||!air)return;
var still=!w.matchMedia||matchMedia('(prefers-reduced-motion:reduce)').matches||!w.requestAnimationFrame||!sheet.animate,c=air.getContext&&air.getContext('2d');
var INK=[['#8D3751','#B8657F'],['#E93024','#F4756B'],['#F0B23E','#D9952A'],['#FFFDF7','#E4DACB'],['#6F9A8D','#8FB5A9'],['#4E6C93','#7C98BC'],['#F3A6B4','#DB8595'],['#2A2830','#57525F']];
var FACE=['..#####..','.#######.','#########','##o###o##','#########','##o###o##','###ooo###','.#######.','....##...'],HEART=['.##.##.','#######','#######','.#####.','..###..','...#...'],PLUS=['.##.','####','####','.##.'];
var P=[],S=[],R=[],W=0,H=0,X=1,run=false,last=0,rain=0,box=null,wind={x:0,y:0,vx:0,vy:0,t:0},begun=false,skip=null;
function r(a,b){return a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function size(){W=w.innerWidth;H=w.innerHeight;X=Math.min(w.devicePixelRatio||1,2);air.width=Math.round(W*X);air.height=Math.round(H*X);go()}
function unit(){return Math.max(.72,Math.min(1.25,Math.min(W,H)/820))}
function piece(x,y,vx,vy){
var u=unit(),k=Math.random(),q=pick(INK);
return{x:x,y:y,vx:vx,vy:vy,k:r(4.2,6),fall:r(95,190)*u,w:(k<.62?r(7,12):r(5,8))*u,h:(k<.62?r(10,17):r(14,24))*u,art:k>.965?FACE:k>.925?HEART:k>.9?PLUS:null,dot:k<.12,
a:r(0,6.3),va:r(-5,5),t:r(0,6.3),vt:r(4,11)*(Math.random()<.5?-1:1),s:r(0,6.3),vs:r(1.4,3.4),sw:r(14,46)*u,f:q[0],b:q[1],rest:Math.random()<.5}}
function shot(x,y,angle,spread,reach,n){
for(var i=0;i<n;i++){var a=angle+r(-spread,spread),v=reach*(1-Math.pow(Math.random(),1.6)*.8)*5.2;P.push(piece(x,y,Math.cos(a)*v,Math.sin(a)*v))}}
function streamer(x,y,angle,reach){
var a=angle+r(-.35,.35),v=reach*r(.6,1)*4.4,pts=[];for(var i=0;i<22;i++)pts.push({x:x,y:y});
S.push({p:pts,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:r(0,6.3),fall:r(105,150)*unit(),step:r(6,8)*unit(),wd:r(3.6,5.6)*unit(),q:pick(INK)})}
function salvo(m){
var n=Math.round(m*Math.max(44,Math.min(150,W/10))),tall=H*.96,far=Math.max(tall,Math.min(W*.62,tall*1.5)),i;
shot(-8,H+8,-1.02,.44,far,n);shot(W+8,H+8,-2.12,.44,far,n);
for(i=0;i<Math.round(5*m);i++){streamer(-8,H+8,-1.1,tall*.9);streamer(W+8,H+8,-2.04,tall*.9)}go()}
function pop(x,y,n,reach){shot(x,y,-1.57,3.14,reach,n);go()}
function go(){if(!run&&c){run=true;last=0;requestAnimationFrame(frame)}}
function rested(z){c.setTransform(X*Math.cos(z.a),X*Math.sin(z.a),-X*Math.sin(z.a)*z.c,X*Math.cos(z.a)*z.c,X*(box.left+z.dx),X*(box.top+z.dy));paint(z,z.c>0)}
function paint(z,front){
c.fillStyle=front?z.f:z.b;
if(z.art){var g=z.art,s=Math.max(2,Math.round(z.w/(g===FACE?2.5:2.9))),ox=-g[0].length*s/2,oy=-g.length*s/2,i,j;
c.fillStyle=g===FACE?'#17151A':g===HEART?'#E93024':'#3A3840';
for(j=0;j<g.length;j++)for(i=0;i<g[j].length;i++)if(g[j].charAt(i)==='#')c.fillRect(ox+i*s,oy+j*s,s+.3,s+.3);
if(g===FACE){c.fillStyle='#fff';for(j=0;j<g.length;j++)for(i=0;i<g[j].length;i++)if(g[j].charAt(i)==='o')c.fillRect(ox+i*s,oy+j*s,s+.3,s+.3)}}
else if(z.dot){c.beginPath();c.arc(0,0,z.w*.55,0,6.3);c.fill()}
else c.fillRect(-z.w/2,-z.h/2,z.w,z.h)}
function frame(now){
var dt=Math.min(.034,last?(now-last)/1000:.016),i,j,z,e,top,g;last=now;
box=letter.hidden?null:sheet.getBoundingClientRect();
c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,air.width,air.height);
if(rain>0){rain-=dt;if(Math.random()<dt*W/46)P.push(piece(r(0,W),-20,r(-60,60),r(40,120)))}
wind.t-=dt;if(wind.t<0)wind.vx=wind.vy=0;
for(i=P.length-1;i>=0;i--){z=P[i];e=Math.exp(-z.k*dt);
z.vx*=e;z.vy=z.vy*e+z.fall*(1-e);
if(wind.vx||wind.vy){g=Math.pow(z.x-wind.x,2)+Math.pow(z.y-wind.y,2);if(g<19600){g=(1-g/19600)*dt*13;z.vx+=wind.vx*g;z.vy+=wind.vy*g}}
z.s+=z.vs*dt;top=z.y;z.x+=(z.vx+Math.cos(z.s)*z.sw)*dt;z.y+=(z.vy+Math.sin(z.s*2)*z.sw*.3)*dt;
z.t+=z.vt*dt;z.a+=z.va*dt*(.25+Math.min(1,Math.abs(z.vy)/500));
if(z.y>H+40&&z.vy>0){P.splice(i,1);continue}
if(z.rest&&begun&&box&&z.vy>0&&top<=box.top&&z.y>box.top&&z.x>box.left+6&&z.x<box.right-6&&R.length<30){
z.dx=z.x-box.left;z.dy=r(-2,1);z.c=(Math.random()<.5?-1:1)*r(.35,.6);z.a=r(-.35,.35);R.push(z);P.splice(i,1);continue}
g=Math.cos(z.t);if(Math.abs(g)<.08)g=.08;
c.setTransform(X*Math.cos(z.a),X*Math.sin(z.a),-X*Math.sin(z.a)*g,X*Math.cos(z.a)*g,X*z.x,X*z.y);paint(z,g>0)}
for(i=S.length-1;i>=0;i--){z=S[i];e=Math.exp(-4.4*dt);z.vx*=e;z.vy=z.vy*e+z.fall*(1-e);z.s+=dt*7;
g=z.p;g[0].x+=(z.vx+Math.cos(z.s)*60)*dt;g[0].y+=z.vy*dt;
for(j=1;j<g.length;j++){var x=g[j].x-g[j-1].x,y=g[j].y-g[j-1].y,l=Math.sqrt(x*x+y*y);if(l>z.step){g[j].x=g[j-1].x+x/l*z.step;g[j].y=g[j-1].y+y/l*z.step}}
if(g[g.length-1].y>H+60&&g[0].y>H+60){S.splice(i,1);continue}
c.setTransform(X,0,0,X,0,0);c.lineWidth=z.wd;c.lineCap='butt';
for(j=1;j<g.length;j++){var o=Math.sin(j*.95+z.s*.7)*z.wd*1.25,q=Math.sin((j-1)*.95+z.s*.7)*z.wd*1.25;
c.strokeStyle=Math.cos(j*.95+z.s*.7)>0?z.q[0]:z.q[1];c.beginPath();c.moveTo(g[j-1].x+q,g[j-1].y+q*.4);c.lineTo(g[j].x+o,g[j].y+o*.4);c.stroke()}}
if(box&&box.top>-30&&box.top<H+30)for(i=0;i<R.length;i++)rested(R[i]);
if(P.length||S.length||rain>0)requestAnimationFrame(frame);else run=false}
function write(){
var words=sheet.querySelectorAll('.w'),sign=sheet.querySelector('.sign'),t=0,i,n,end;
for(i=0;i<words.length;i++){n=words[i].textContent.length;words[i].style.setProperty('--t',Math.round(t)+'ms');words[i].style.setProperty('--d',Math.round(40+n*13)+'ms');
t+=20+n*8+(/[.,]$/.test(words[i].textContent)?50:0);if(words[i].hasAttribute('data-end'))t+=120}
sign.style.setProperty('--t',Math.round(t+120)+'ms');
sheet.classList.add('writing');
end=setTimeout(done,t+1250);
function done(){clearTimeout(end);skip=null;sheet.classList.remove('dry','writing');sheet.classList.add('sent');
setTimeout(function(){var b=sheet.querySelector('.post').getBoundingClientRect();if(b.top>0&&b.top<H)pop(b.left+b.width/2,b.top+b.height/2,26,170)},170)}
skip=done}
w.celebrate=function(){
if(begun)return;begun=true;
var day=d.querySelectorAll('.day'),now=new Date(),mm='January February March April May June July August September October November December'.split(' ')[now.getMonth()],i;
for(i=0;i<day.length;i++)day[i].textContent=day[i].hasAttribute('data-short')?now.getDate()+' '+mm.slice(0,3).toUpperCase():now.getDate()+' '+mm+' '+now.getFullYear();
var was=stage.getBoundingClientRect();
root.classList.add('open');letter.hidden=false;i=d.querySelector('.lights');if(i)i.hidden=false;
if(still||!c)return;
root.classList.add('lively');sheet.classList.add('dry');
var is=stage.getBoundingClientRect(),dx=was.left+was.width/2-is.left-is.width/2,dy=was.top-is.top;
if(Math.abs(dx)+Math.abs(dy)>2)stage.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:1100,easing:'cubic-bezier(.22,1,.36,1)'});
size();
var pic=stage.querySelector('img').getBoundingClientRect();
pop(is.left+is.width/2+dx,pic.top+pic.height*.42+dy,Math.round(W/20),Math.min(W,H)*.5);
setTimeout(function(){salvo(1)},140);setTimeout(function(){salvo(.7)},760);setTimeout(function(){salvo(.5);rain=3.2;go()},1500);
sheet.animate([{clipPath:'inset(34% 0 34% 0)',transform:'perspective(1400px) translateY(90px) rotateX(-38deg) scale(.94)',opacity:0,offset:0},{opacity:1,offset:.22},
{clipPath:'inset(34% 0 34% 0)',transform:'perspective(1400px) translateY(0) rotateX(0) scale(1)',offset:.5,easing:'cubic-bezier(.3,1.25,.5,1)'},{clipPath:'inset(0 0 0 0)',transform:'none',opacity:1,offset:1}],{duration:1500,delay:420,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'});
setTimeout(write,1750)};
addEventListener('resize',function(){if(begun&&!still)size()});
addEventListener('scroll',function(){if(R.length)go()},{passive:true});
addEventListener('pointermove',function(e){if(!begun||still||e.pointerType==='touch')return;wind.vx=Math.max(-900,Math.min(900,(e.movementX||0)*42));wind.vy=Math.max(-900,Math.min(900,(e.movementY||0)*42));wind.x=e.clientX;wind.y=e.clientY;wind.t=.09},{passive:true});
d.addEventListener('click',function(e){
if(!begun||still)return;
var t=e.target;while(t&&t!==d.body&&t.tagName!=='A'&&t.tagName!=='BUTTON')t=t.parentNode;
if(t&&t.tagName==='A')return;
if(t&&t.tagName==='BUTTON'){salvo(1);setTimeout(function(){salvo(.6)},320);return}
if(skip&&sheet.contains(e.target))return skip();
if(w.getSelection&&String(w.getSelection()))return;
pop(e.clientX,e.clientY,30,Math.min(W,H)*.3)});
if(main.hasAttribute('data-over'))w.celebrate();
})();
`;
