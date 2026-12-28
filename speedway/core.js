/* Speedway: tracks, riding model and rivals. No drawing in here, so it can be tested on its own. */
(function(root){
const PI=Math.PI,TAU=PI*2,LAPS=4;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>{while(a>PI)a-=TAU;while(a<-PI)a+=TAU;return a};
/* len = listed lap length in metres, measured one metre out from the inside line. L = straight, W = width. */
const VENUES=[
 {id:'poole',name:'Poole',team:'Pirates',place:'Wimborne Road, Dorset',len:299,L:62,W:12,grip:11.2,c1:'#1667c7',c2:'#ffffff'},
 {id:'bellevue',name:'Belle Vue',team:'Aces',place:'Gorton, Manchester',len:347,L:70,W:13.5,grip:11.6,c1:'#d3202b',c2:'#17171a'},
 {id:'ipswich',name:'Ipswich',team:'Witches',place:'Foxhall Heath, Suffolk',len:285,L:60,W:12,grip:11.2,c1:'#12439c',c2:'#ffd21f'},
 {id:'kingslynn',name:"King's Lynn",team:'Stars',place:'Saddlebow Road, Norfolk',len:342,L:72,W:12.5,grip:11.5,c1:'#1f4fd0',c2:'#f4c21b'},
 {id:'leicester',name:'Leicester',team:'Lions',place:'Beaumont Park',len:300,L:58,W:12.5,grip:11,c1:'#d8281f',c2:'#ffcf24'},
 {id:'sheffield',name:'Sheffield',team:'Tigers',place:'Owlerton, South Yorkshire',len:361,L:82,W:13,grip:11.7,c1:'#1b57b8',c2:'#ffdf2e'},
 {id:'wolves',name:'Wolverhampton',team:'Wolves',place:'Monmore Green, as it was',len:264,L:58,W:11.5,grip:10.8,c1:'#f0a818',c2:'#17171a'},
 {id:'cardiff',name:'Cardiff',team:null,place:'Grand Prix night, roof shut',len:277,L:58,W:12.5,grip:10.9,c1:'#7b1fd0',c2:'#ffffff'}];
VENUES.forEach(v=>v.R=(v.len-2*v.L)/TAU-1);
const SKILLS=[{name:'Club',p:.93,react:[.3,.6],assist:.5,bonus:1.05},{name:'League',p:1.01,react:[.2,.42],assist:.3,bonus:1.02},{name:'World class',p:1.07,react:[.1,.26],assist:.12,bonus:1}];
function track(V){
  const Rm=V.R+V.W*.35,LEN=2*V.L+TAU*Rm,h=V.L/2,q=PI*Rm;
  function at(s,d){s=((s%LEN)+LEN)%LEN;const r=V.R+d;
    if(s<h)return{x:s,y:-r,a:0};
    if(s<h+q){const a=(s-h)/Rm-PI/2;return{x:h+r*Math.cos(a),y:r*Math.sin(a),a:a+PI/2}}
    if(s<h+q+V.L)return{x:h-(s-h-q),y:r,a:PI};
    if(s<h+2*q+V.L){const a=(s-h-q-V.L)/Rm+PI/2;return{x:-h+r*Math.cos(a),y:r*Math.sin(a),a:a+PI/2}}
    return{x:s-LEN,y:-r,a:0}}
  function where(x,y){let s,r,nx,ny;
    if(Math.abs(x)<=h){r=Math.abs(y);nx=0;ny=Math.sign(y)||-1;s=y<0?(x+LEN)%LEN:h+q+h-x}
    else if(x>h){r=Math.hypot(x-h,y)||.01;nx=(x-h)/r;ny=y/r;s=h+Rm*(Math.atan2(y,x-h)+PI/2)}
    else{r=Math.hypot(x+h,y)||.01;nx=(x+h)/r;ny=y/r;let a=Math.atan2(y,x+h);if(a<0)a+=TAU;s=h+q+V.L+Rm*(a-PI/2)}
    return{s,d:r-V.R,nx,ny,bend:Math.abs(x)>h}}
  /* metres until the next bend starts (0 inside one) */
  const toBend=s=>{s=((s%LEN)+LEN)%LEN;if(s<h)return h-s;if(s<h+q)return 0;if(s<h+q+V.L)return h+q+V.L-s;if(s<h+2*q+V.L)return 0;return LEN-s+h};
  /* metres left in this bend (0 on a straight) */
  const bendLeft=s=>{s=((s%LEN)+LEN)%LEN;if(s>=h&&s<h+q)return h+q-s;if(s>=h+q+V.L&&s<h+2*q+V.L)return h+2*q+V.L-s;return 0};
  return{V,LEN,Rm,at,where,toBend,bendLeft};
}
const rider=(T,i,gate,o)=>{const p=T.at(-.9,T.V.W*(gate+.5)/4);return Object.assign({i,gate,x:p.x,y:p.y,h:0,f:0,l:0,st:0,st0:0,slip:0,lat:0,prog:-.9,s:T.LEN-.9,drive:0,boost:0,fall:0,
  gas:false,slide:false,shut:false,go:-1,time:0,fin:false,lap:0,pw:1,react:.3,line:.3,wob:Math.random()*9,assist:0,bonus:1},o)};
/* sideways pull (m/s2) at a given slide angle, and the bar needed to get a wanted pull */
const pullIn=(V,b,v,p)=>V.grip*Math.tanh(v*Math.sin(b)/7)*Math.cos(b)+p*Math.sin(b);
function bar(V,need,v,slide){const m=slide?.72:.4,p=slide?9.6:5,n=Math.abs(need);let lo=0,hi=m;if(pullIn(V,m,v,p)<=n)return Math.sign(need);for(let i=0;i<7;i++){const c=(lo+hi)/2;if(pullIn(V,c,v,p)<n)lo=c;else hi=c}return Math.sign(need)*hi/m}
/* steer for a line: d metres out, following the shape of the track */
function guide(r,T,want,v){
  const w=T.where(r.x,r.y),a=T.at(w.s+v*.06,want),ahead=T.at(w.s+v*.2,want),V=T.V,s2=w.s+v*.2,bend=T.toBend(s2)===0;
  const course=r.h+Math.atan2(r.l,Math.max(r.f,2)),k=(bend?1/(V.R+want):0)+.0065*clamp(w.d-want,-4,4)+.13*clamp(wrap(a.a-course),-.5,.5);
  return bar(V,v*v*k,Math.max(v,6),r.slide)}
/* A rival: picks a line, looks up the track, and power-slides the bends. */
function think(r,T,all,t,dt){
  const V=T.V,w=T.where(r.x,r.y),v=Math.hypot(r.f,r.l),left=T.bendLeft(w.s),to=T.toBend(w.s);
  let want=V.W*r.line+Math.sin(t*.7+r.wob)*.35;
  if(!w.bend&&to<30)want+=V.W*.12;                     // set up wide
  if(w.bend&&left<T.Rm*1.2)want+=V.W*.1;              // drift out on the exit
  for(const o of all)if(o!==r){let ds=o.prog-r.prog;ds-=Math.round(ds/T.LEN)*T.LEN;if(ds>-.5&&ds<9){const od=T.where(o.x,o.y).d;if(Math.abs(od-want)<1.9&&(o.fall>0||o.f<v+.6))want=od>V.W*.5?od-2.1:od+2.1}}
  want=clamp(want,1,V.W-2.8);r.want=r.want==null?w.d:r.want+clamp(want-r.want,-3.2*dt,3.2*dt);
  r.slide=(w.bend?left>v*.25:to<v*.22)&&v>11;r.st0=guide(r,T,r.want,v);
  const cap=Math.sqrt(pullIn(V,.66,20,9.6)*(V.R+r.want));
  r.shut=(w.bend||to<v*.35)&&v>cap+1.5;r.gas=!r.shut;
  if(r.fin){r.gas=v<11;r.shut=v>13;r.slide=false}
}
function move(r,T,dt,hit){
  const V=T.V,w=T.where(r.x,r.y);
  if(r.fall>0){r.fall-=dt;const k=Math.exp(-dt*2.2);r.f*=k;r.l*=k;r.gas=false;r.st=0;r.slip=0;r.lat=0;
    if(r.fall<=0){const p=T.at(w.s,clamp(w.d,1.4,V.W-1.6));r.x=p.x;r.y=p.y;r.h=p.a;r.f=8;r.l=0;r.safe=2.5}
    else return advance(r,T,dt,hit)}
  const grass=w.d<-.1,G=V.grip*r.bonus*(grass?.55:1),v=Math.hypot(r.f,r.l);
  let st=r.st0;r.safe=Math.max(0,(r.safe||0)-dt);
  const cap=Math.sqrt(pullIn(V,.66,20,9.6)*(V.R+clamp(w.d,1,V.W)));
  if(r.assist>.2&&!r.fin&&(w.bend||T.toBend(w.s)<v*.3)&&v>cap+3)r.gas=false,r.shut=true; // eases off for you if you arrive too hot
  if(r.assist&&!r.fin){ // a guiding hand, strongest at the edges of the track
    const c=guide(r,T,clamp(w.d,2,V.W-3),v);
    const edge=(w.d<2.2&&st>c)||(w.d>V.W-2.6&&st<c&&st>=0)?1.8:1;st=lerp(st,c,Math.min(.95,r.assist*edge))}
  r.st=lerp(r.st,st,1-Math.exp(-dt*11));
  const most=r.slide?.72:r.shut?.34:.4,target=r.st*most*clamp(v/9,.25,1);
  const b=Math.atan2(-r.l,Math.max(r.f,.01)); // slide angle, positive when hung out to the left
  /* engine */
  const top=32.5*r.pw+(r.boost>0?2.2:0);let pull=0;
  if(r.gas)pull=(11.5*r.pw+(r.boost>0?3.4:0))*(1-Math.pow(Math.min(1,v/top),1.7));
  if(r.gas&&r.slide)pull=w.bend||T.toBend(w.s)<v*.35?Math.max(pull,9.6*r.pw):pull*.4; // sliding down a straight only spins the wheel
  const side=-G*Math.tanh(r.l/7);
  let turn=(side*Math.cos(b)+pull*Math.sin(b))/Math.max(v,5);
  const yaw=turn+(target-b)*5.2+(v<5?r.st*.5*clamp(v/2,0,1):0);
  r.f+=(pull-.22-.0021*v*v-(r.shut?5.2:0)-(grass&&v>9?5:0))*dt;r.l+=side*dt;
  const a=yaw*dt,f=r.f*Math.cos(a)+r.l*Math.sin(a),l=r.l*Math.cos(a)-r.f*Math.sin(a);
  r.h=wrap(r.h+a);r.f=Math.max(0,f);r.l=l;r.slip=b;r.lat=lerp(r.lat,side,.1);
  /* a clean slide stores drive, which comes back as a kick out of the bend */
  const good=r.slide&&r.gas&&w.bend&&Math.abs(b)>.24&&v>12;
  if(good)r.drive=clamp(r.drive+dt*.42,0,1);
  if(!r.slide&&r.drive>.15&&r.gas&&!r.shut){r.boost=r.drive*1.5;r.drive=0}
  r.boost=Math.max(0,r.boost-dt);
  advance(r,T,dt,hit);
}
function advance(r,T,dt,hit){
  const V=T.V,c=Math.cos(r.h),s=Math.sin(r.h);let vx=r.f*c-r.l*s,vy=r.f*s+r.l*c;r.x+=vx*dt;r.y+=vy*dt;
  const w=T.where(r.x,r.y),lim=V.W-.6,vn=vx*w.nx+vy*w.ny;
  const push=(d,k)=>{r.x-=w.nx*d;r.y-=w.ny*d;vx-=w.nx*vn*k;vy-=w.ny*vn*k;const q=1-Math.min(.4,Math.abs(vn)*.035);r.f=Math.max(0,(vx*c+vy*s)*q);r.l=(-vx*s+vy*c)*q};
  if(w.d>lim&&vn>=0){if(vn>12&&!(r.safe>0)&&!r.fin&&!(r.fall>0))tumble(r,-1,hit);else if(vn>2&&hit)hit('fence',r,vn);push(w.d-lim,1.12)}
  if(w.d<-3&&vn<0)push(w.d+3,1.1);
  let ds=w.s-r.s;ds-=Math.round(ds/T.LEN)*T.LEN;r.prog+=ds;r.s=w.s;
}
function tumble(r,side,hit){if(r.fall>0)return;r.fall=2;r.fs=side;r.drive=r.boost=0;if(hit)hit('fall',r,1)}
function bump(all,hit){
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],b=all[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>1.35||d<.001||a.fall>0||b.fall>0)continue;
    const nx=dx/d,ny=dy/d,p=(1.35-d)*.5;a.x-=nx*p;a.y-=ny*p;b.x+=nx*p;b.y+=ny*p;
    const v=r=>[r.f*Math.cos(r.h)-r.l*Math.sin(r.h),r.f*Math.sin(r.h)+r.l*Math.cos(r.h)],A=v(a),B=v(b),rel=(A[0]-B[0])*nx+(A[1]-B[1])*ny;if(rel<=0)continue;
    if(rel>12&&!(a.safe>0)&&!(b.safe>0)){tumble(a.f>b.f?a:b,1,hit);continue}
    const im=rel*.6,put=(r,q)=>{r.f=Math.max(0,q[0]*Math.cos(r.h)+q[1]*Math.sin(r.h));r.l=-q[0]*Math.sin(r.h)+q[1]*Math.cos(r.h)};
    put(a,[A[0]-nx*im,A[1]-ny*im]);put(b,[B[0]+nx*im,B[1]+ny*im]);if(rel>1&&hit)hit('bump',a,rel,b)}
}
const api={pullIn,guide,PI,TAU,LAPS,clamp,lerp,wrap,VENUES,SKILLS,track,rider,think,move,bump,tumble};
if(typeof module!=='undefined')module.exports=api;else root.SW=api;
})(typeof window==='undefined'?globalThis:window);
