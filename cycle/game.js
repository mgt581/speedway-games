{
const $=id=>document.getElementById(id), T3=THREE, PI=Math.PI, TAU=PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>{while(a>PI)a-=TAU;while(a<-PI)a+=TAU;return a};
const LAPS=4, PTS=[4,3,2,1];

/* ---------- Venues. L = straight, R = inside radius, W = width, in metres ---------- */
const VENUES=[
 {name:'Poole',place:'Baiter and Harbourside, Dorset',board:'POOLE',L:19,R:7,W:6.2,grip:9.7,shale:'#b5532e',fence:'#1555a5',sky:['#2f86d6','#cfeaf5'],sun:'#fff4dc',amb:.62,dir:.75,cloud:.6,grass:'#5f9e3f',tip:'Sea breeze, quick shale'},
 {name:'Wolverhampton',place:'Ashmore Park, Wednesfield',board:'WOLVERHAMPTON',L:17,R:7.5,W:6.4,grip:9.5,shale:'#a5431f',fence:'#17120c',sky:['#4a78b0','#ffd59a'],sun:'#ffd9a0',amb:.55,dir:.8,cloud:.5,grass:'#6a913a',tip:'Round bends, evening sun'},
 {name:'Birmingham',place:'Perry Barr, under lights',board:'BIRMINGHAM',L:22,R:6,W:6,grip:9.6,shale:'#b0502f',fence:'#7a1230',sky:['#060b1e','#2b2f58'],sun:'#dfe8ff',amb:.5,dir:.75,cloud:.1,grass:'#3b6b3c',night:1,tip:'Long straights, tight bends'},
 {name:'Horspath',place:'Oxfordshire countryside',board:'HORSPATH',L:15,R:8,W:6.8,grip:9.9,shale:'#bd6a3c',fence:'#0e4b38',sky:['#5aa9e0','#f3f1d2'],sun:'#fff0c8',amb:.62,dir:.75,cloud:.8,grass:'#7aa83c',tip:'Wide, sweeping and grippy'},
 {name:'Newport',place:'South Wales, after the rain',board:'NEWPORT',L:23,R:6,W:6,grip:8.5,shale:'#7f3822',fence:'#c26a00',sky:['#77879a','#c9d2d6'],sun:'#e6eef5',amb:.72,dir:.38,cloud:1,grass:'#4f8040',tip:'Damp shale, slides early'},
 {name:'Ipswich',place:'Suffolk, at sunset',board:'IPSWICH',L:20,R:7.8,W:6.6,grip:9.6,shale:'#b34c28',fence:'#123a8c',sky:['#3b3f7a','#ff9a6b'],sun:'#ffb27a',amb:.55,dir:.75,cloud:.6,grass:'#6b8f3c',tip:'The longest lap of the six'}];
const MODES=['Single heat','4-heat meeting','6-track tour'], SKILLS=['Club','League','Champion'];
const SK=[{p:.9,react:[.3,.65],grip:1.12},{p:.965,react:[.2,.45],grip:1.05},{p:1.02,react:[.1,.28],grip:1}];
const HELM=['#e0231c','#1c5fe0','#f6f6f6','#ffd21f'], NAMES=['You','Baz','Mitch','Tolly'];

/* ---------- Saved choices ---------- */
let save={v:0,m:0,k:0,cam:0,snd:1,best:{}};
try{save=Object.assign(save,JSON.parse(localStorage.getItem('cycle-speedway')||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem('cycle-speedway',JSON.stringify(save))}catch(e){}};

/* ---------- Track maths. Plane is x right, y up the map; riders go anticlockwise ---------- */
let V=VENUES[save.v]||VENUES[0], Rm, LEN;
const measure=()=>{Rm=V.R+V.W*.35;LEN=2*V.L+TAU*Rm};
function at(s,d){ // distance round the lap, distance out from the inside line
  s=((s%LEN)+LEN)%LEN; const h=V.L/2,q=PI*Rm,r=V.R+d;
  if(s<h)return{x:s,y:-r,a:0};
  if(s<h+q){const a=(s-h)/Rm-PI/2;return{x:h+r*Math.cos(a),y:r*Math.sin(a),a:a+PI/2}}
  if(s<h+q+V.L)return{x:h-(s-h-q),y:r,a:PI};
  if(s<h+2*q+V.L){const a=(s-h-q-V.L)/Rm+PI/2;return{x:-h+r*Math.cos(a),y:r*Math.sin(a),a:a+PI/2}}
  return{x:s-LEN,y:-r,a:0};
}
function where(x,y){
  const h=V.L/2,q=PI*Rm; let s,r,nx,ny;
  if(Math.abs(x)<=h){r=Math.abs(y);nx=0;ny=Math.sign(y);s=y<0?(x+LEN)%LEN:h+q+h-x}
  else if(x>h){r=Math.hypot(x-h,y);nx=(x-h)/r;ny=y/r;s=h+Rm*(Math.atan2(y,x-h)+PI/2)}
  else{r=Math.hypot(x+h,y);nx=(x+h)/r;ny=y/r;let a=Math.atan2(y,x+h);if(a<0)a+=TAU;s=h+q+V.L+Rm*(a-PI/2)}
  return{s,d:r-V.R,nx,ny,bend:Math.abs(x)>h};
}

/* ---------- Renderer ---------- */
const gl=new T3.WebGLRenderer({canvas:$('gl'),antialias:true});
gl.shadowMap.enabled=true;gl.shadowMap.type=T3.PCFSoftShadowMap;
const scene=new T3.Scene(), cam=new T3.PerspectiveCamera(58,1,.1,900);
const hemi=new T3.HemisphereLight('#fff','#8a7a60',.6), sun=new T3.DirectionalLight('#fff',.8);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-30,right:30,top:26,bottom:-26,near:10,far:140});sun.shadow.bias=-.0006;
scene.add(hemi,sun);
let low=false;
const fit=()=>{const w=innerWidth,h=innerHeight;gl.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?72:56;cam.updateProjectionMatrix()};
addEventListener('resize',fit);fit();
const lam=(c,o)=>new T3.MeshLambertMaterial(Object.assign({color:c},o));
const flat=(c,o)=>new T3.MeshBasicMaterial(Object.assign({color:c},o));
const cvs=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);t.anisotropy=8;return t};
let seed=1; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}, rr=(a,b)=>a+rnd()*(b-a);
const shade=(c,k)=>'#'+new T3.Color(c).multiplyScalar(k).getHexString();

/* ---------- World ---------- */
let world=null, tapes=null, crowd=null, crowdPos=[], skid=null, boats=[];
const M4=new T3.Matrix4(),Q=new T3.Quaternion(),E3=new T3.Euler(),P3=new T3.Vector3(),S3=new T3.Vector3();
function inst(geo,mat,list,cast){ // list: [x,y,z,sx,sy,sz,ry,colour]
  const m=new T3.InstancedMesh(geo,mat,list.length);
  list.forEach((o,i)=>{Q.setFromEuler(E3.set(0,o[6]||0,0));M4.compose(P3.set(o[0],o[1],o[2]),Q,S3.set(o[3],o[4],o[5]));m.setMatrixAt(i,M4);if(o[7])m.setColorAt(i,new T3.Color(o[7]))});
  m.castShadow=!!cast;m.frustumCulled=false;world.add(m);return m;
}
const box=new T3.BoxGeometry(1,1,1), cyl=new T3.CylinderGeometry(1,1,1,8), ball=new T3.IcosahedronGeometry(1,1), roof=new T3.CylinderGeometry(.01,.72,1,4,1);
function ribbon(d,y0,y1,mat,rep){
  const p=[],uv=[],ix=[],n=160;let u=0,l=null;
  for(let i=0;i<=n;i++){const a=at(i/n*LEN-.001*(i===n),d);if(l)u+=Math.hypot(a.x-l.x,a.y-l.y);l=a;p.push(a.x,y0,-a.y,a.x,y1,-a.y);uv.push(-u/rep,0,-u/rep,1);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
  const m=new T3.Mesh(g,mat);world.add(m);return m;
}
function trees(list,cols){
  inst(cyl,lam('#5a4028'),list.map(t=>[t[0],t[2]*.2,t[1],.16*t[2]*.4,t[2]*.4,.16*t[2]*.4]),1);
  const a=[];list.forEach(t=>{const c=cols[Math.floor(rnd()*cols.length)];for(let i=0;i<3;i++)a.push([t[0]+rr(-.2,.2)*t[2],t[2]*(.5+i*.16),t[1]+rr(-.2,.2)*t[2],t[2]*rr(.24,.34),t[2]*rr(.22,.3),t[2]*rr(.24,.34),rnd()*6,c])});
  inst(ball,lam('#fff'),a,1);
}
function houses(list,brick){
  inst(box,lam('#fff'),list.map(h=>[h[0],2.5,h[1],h[2],5,6,0,brick[Math.floor(rnd()*brick.length)]]));
  const g=new T3.CylinderGeometry(.0,1,1,3,1);
  const prism=new T3.BufferGeometry();const v=[[-.5,0,.5],[.5,0,.5],[.5,1,0],[-.5,1,0],[-.5,0,-.5],[.5,0,-.5]],f=[0,1,2,0,2,3,5,4,3,5,3,2,1,5,2,4,0,3];
  prism.setAttribute('position',new T3.Float32BufferAttribute(f.flatMap(i=>v[i]),3));prism.computeVertexNormals();g.dispose();
  inst(prism,lam('#6b3a2c'),list.map(h=>[h[0],5,h[1],h[2]+.5,2.6,7]));
  const w=[],d=[];list.forEach(h=>{for(const x of[-.27,.27])for(const y of[1.5,3.8])w.push([h[0]+x*h[2],y,h[1]+3.03,1.4,1.2,.1]);d.push([h[0],1.1,h[1]+3.04,1,2.2,.1,0,['#a11d1d','#1d4a8a','#f2f2ea','#20603a'][Math.floor(rnd()*4)]])});
  inst(box,flat(V.night?'#ffd98a':'#cfe4ee'),w);inst(box,lam('#fff'),d);
  inst(box,lam('#7a3b28'),list.map(h=>[h[0]+h[2]*.4,7.6,h[1],.9,1.8,.9]));
}
function hills(col,n,z,r,h){const a=[];for(let i=0;i<n;i++)a.push([lerp(-260,260,i/(n-1))+rr(-20,20),-2,z+rr(-14,14),r*rr(.8,1.3),h*rr(.6,1.2),r*.5,0]);const m=inst(new T3.SphereGeometry(1,20,10),lam(col),a);return m}
const SCENES={
 Poole(){
  const sea=new T3.Mesh(new T3.PlaneGeometry(900,300),flat('#3f9cc4'));sea.rotation.x=-PI/2;sea.position.set(0,.03,-184);world.add(sea);
  const g=[];for(let i=0;i<120;i++)g.push([rr(-250,250),.06,rr(-300,-38),rr(2,9),.02,.14]);inst(box,flat('#a9dcec'),g);
  inst(box,lam('#b9b2a2'),[[0,.3,-33.4,900,.7,1.2]]);
  hills('#4d7f52',7,-300,70,13); // wooded island across the harbour
  for(let i=0;i<14;i++){const b=new T3.Group(),k=rr(.8,1.4),hc=['#fff','#fff','#17406f','#b32222'][i%4];
   const hull=new T3.Mesh(new T3.CylinderGeometry(1,.55,1,12),lam(hc));hull.scale.set(3.2,1.1,1.05);hull.position.y=.55;
   const mast=new T3.Mesh(cyl,lam('#eee'));mast.scale.set(.06,9,.06);mast.position.y=5.4;b.add(hull,mast);
   if(i%3){const sh=new T3.Shape([new T3.Vector2(0,0),new T3.Vector2(2.8,0),new T3.Vector2(0,7)]);const s=new T3.Mesh(new T3.ShapeGeometry(sh),lam(['#fff','#ffeecb','#f0532d'][i%3],{side:2}));s.position.set(.12,1.9,0);const j=s.clone();j.scale.set(-.75,.8,1);j.position.x=-.12;b.add(s,j)}
   b.scale.setScalar(k);b.position.set(lerp(-95,95,i/13)+rr(-4,4),0,-rr(44,100));b.rotation.y=rr(-.5,.5);world.add(b);boats.push(b)}
  trees(ring(16,34,52,0),['#4f8a3e','#5c9a44']);
 },
 Wolverhampton(){
  const l=[];for(let i=-7;i<=7;i++)if(i)l.push([i*8.4,-46,8.2]);houses(l,['#a8573d','#b5674a','#994c36']);
  inst(box,lam('#c9c0ae'),[[-34,11,-86,12,22,10],[38,14,-98,12,28,10]]);
  const w=[];for(const[x,z,n]of[[-34,-80.9,6],[38,-92.9,8]])for(let y=0;y<n;y++)for(let i=0;i<4;i++)w.push([x-4+i*2.7,2.6+y*3.3,z,1.6,1.5,.1]);inst(box,flat('#ffe3a6'),w);
  trees(ring(30,30,48,1),['#56813a','#7c8f33','#b98a2e']);
 },
 Birmingham(){
  const b=[],w=[];for(let i=0;i<34;i++){const x=lerp(-190,190,i/33)+rr(-3,3),h=rr(10,38),z=-rr(120,175),k=rr(8,14);b.push([x,h/2,z,k,h,10,0,['#1b2140','#232a50','#151a34'][i%3]]);for(let j=0;j<h/2;j++)w.push([x+rr(-.4,.4)*k,rr(2,h-1),z+5.1,.9,.8,.1])}
  inst(box,flat('#fff'),b);inst(box,flat('#ffd98a'),w);
  inst(cyl,flat('#2c3563'),[[-28,24,-115,8,48,8]]);const r=[];for(let y=0;y<14;y++)r.push([-28,4+y*3.2,-115,8.1,.7,8.1]);inst(cyl,flat('#e9c987'),r); // round tower
  inst(box,flat('#2c3563'),[[34,34,-125,7,68,7]]);inst(box,flat('#ff4a3a'),[[34,69,-125,1,1.4,1]]);
  trees(ring(22,30,50,1),['#21472c','#2b5734']);
 },
 Horspath(){
  hills('#8db451',7,-150,62,20);hills('#6f9d55',7,-210,80,34);
  const h=[];for(let i=0;i<9;i++)h.push([lerp(-120,120,i/8),.8,-60-(i%3)*18,26,1.7,1.4,rr(-.2,.2)]);inst(box,lam('#4c7a30'),h);
  const s=[];for(let i=0;i<26;i++)s.push([rr(-70,70),.75,-rr(48,92),.75,.55,.5,rnd()*6]);inst(ball,lam('#fbf7ea'),s);inst(ball,lam('#2b2622'),s.map(o=>[o[0]+Math.cos(o[6])*.75,.95,o[2]-Math.sin(o[6])*.75,.25,.28,.22]));
  inst(box,lam('#cdbf98'),[[-44,3,-104,14,6,8],[-34,7,-104,6,14,6]]);inst(roof,lam('#6d6458'),[[-34,18,-104,6,8,6,PI/4]]);
  trees(ring(34,31,56,1),['#4f8a35','#659a3b','#3f7a34']);
 },
 Newport(){
  hills('#56705a',8,-230,75,44);
  const s='#5c7f93',a=[]; // transporter bridge: two lattice towers and a high boom
  for(const x of[-48,48]){for(const dx of[-4,4])for(const dz of[-3,3])a.push([x+dx*.6,25,-112+dz*.6,.8,50,.8]);for(let y=4;y<50;y+=6)a.push([x,y,-112,5.6,.5,4.2])}
  for(const y of[40,43.5])a.push([0,y,-112,150,.6,1.2]);for(let x=-72;x<=72;x+=6)a.push([x,41.7,-112,.4,3.6,.6]);
  a.push([14,7,-112,11,3,6]);for(const x of[9.5,18.5])a.push([x,24,-112,.15,32,.15]);inst(box,lam(s),a);
  const riv=new T3.Mesh(new T3.PlaneGeometry(900,60),flat('#8b9496'));riv.rotation.x=-PI/2;riv.position.set(0,.04,-112);world.add(riv);
  const l=[];for(let i=-7;i<=7;i++)if(i%4)l.push([i*8.4,-56,8.2]);houses(l,['#8d8a86','#a59c90','#b9b0a0']);
  trees(ring(24,30,46,1),['#3f6b3a','#4b7840']);
  const pud=[];for(let i=0;i<12;i++){const p=at(rnd()*LEN,V.W*rr(.55,.9));pud.push([p.x,.028,-p.y,rr(.3,.9),.004,rr(.2,.5),rnd()*3])}inst(cyl,flat('#a3a9ad'),pud);
 },
 Ipswich(){
  const riv=new T3.Mesh(new T3.PlaneGeometry(900,110),flat('#e08a74'));riv.rotation.x=-PI/2;riv.position.set(0,.04,-140);world.add(riv);
  const a=[[0,25,-130,420,3,7]];for(let x=-190;x<=190;x+=38)a.push([x,12,-130,3,24,6]);inst(box,lam('#b98f8c'),a); // long river bridge
  hills('#5b5a4e',8,-250,70,12);
  const g=[];for(let i=0;i<50;i++)g.push([rr(-180,180),.07,-rr(88,190),rr(3,9),.02,.2]);inst(box,flat('#ffc9a0'),g);
  trees(ring(32,31,56,1),['#4d6b33','#6a7433','#80672f']);
 }};
function ring(n,r0,r1,north){const a=[];for(let i=0;i<n*3&&a.length<n;i++){const t=rnd()*TAU,r=rr(r0,r1),x=Math.cos(t)*r*1.25,z=Math.sin(t)*r;if(z<(north?-40:-20)||(z<-15&&Math.abs(x)<30))continue;a.push([x,z,rr(6,11)])}return a}

function build(){
  measure();seed=77+VENUES.indexOf(V)*13;boats=[];
  if(world){scene.remove(world);world.traverse(o=>{if(o.isMesh){if(![box,cyl,ball,roof].includes(o.geometry))o.geometry.dispose();if(o.material.map)o.material.map.dispose();o.material.dispose()}})}
  world=new T3.Group();scene.add(world);
  scene.fog=new T3.Fog(V.sky[1],90,V.night?420:460);
  hemi.intensity=V.amb;hemi.color.set(V.night?'#c4d0ff':'#fff');sun.intensity=V.dir;sun.color.set(V.sun);sun.position.set(-32,V.night?70:46,30);
  const sky=cvs(1024,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h/2);g.addColorStop(0,V.sky[0]);g.addColorStop(1,V.sky[1]);c.fillStyle=g;c.fillRect(0,0,w,h);
   if(V.night){c.fillStyle='#fff';for(let i=0;i<260;i++){c.globalAlpha=rnd();c.fillRect(rnd()*w,rnd()*h*.42,1.3,1.3)}c.globalAlpha=1}
   for(let i=0;i<V.cloud*22;i++){const x=rnd()*w,y=h*rr(.27,.44),s=rr(10,30);for(let k=0;k<7;k++){c.globalAlpha=.22;c.fillStyle=k<3?'#fff':V.sky[1];c.beginPath();c.ellipse(x+(k-3)*s*.7,y-Math.sin(k/6*PI)*s*.35,s,s*.35,0,0,TAU);c.fill()}}});
  world.add(new T3.Mesh(new T3.SphereGeometry(600,32,20),flat('#fff',{map:sky,side:1,fog:false})));
  const mow=cvs(256,256,(c)=>{c.fillStyle=V.grass;c.fillRect(0,0,256,256);c.fillStyle=shade(V.grass,.92);c.fillRect(0,0,128,256);for(let i=0;i<2600;i++){c.fillStyle=rnd()<.5?shade(V.grass,.84):shade(V.grass,1.1);c.fillRect(rnd()*256,rnd()*256,1.5,3)}});
  mow.wrapS=mow.wrapT=1000;mow.repeat.set(140,140);
  const lawn=new T3.Mesh(new T3.PlaneGeometry(1000,1000),lam('#fff',{map:mow}));lawn.rotation.x=-PI/2;lawn.receiveShadow=true;world.add(lawn);

  /* shale, painted flat then laid on the grass */
  const OX=V.L+2*(V.R+V.W+1), OY=2*(V.R+V.W+1), K=2048/OX;
  const oval=(c,r)=>{c.beginPath();c.arc((OX/2+V.L/2)*K,OY/2*K,r*K,-PI/2,PI/2);c.arc((OX/2-V.L/2)*K,OY/2*K,r*K,PI/2,PI*1.5);c.closePath()};
  const dirt=cvs(2048,Math.round(OY*K),(c,w,h)=>{
   oval(c,V.R+V.W+.25);c.fillStyle=V.shale;c.fill();c.save();c.clip();
   for(let i=0;i<30000;i++){c.fillStyle=rnd()<.5?shade(V.shale,rr(.75,.95)):shade(V.shale,rr(1.05,1.3));c.globalAlpha=.5;const s=rr(1,3.4);c.fillRect(rnd()*w,rnd()*h,s,s)}
   c.globalAlpha=.09;for(let i=0;i<46;i++){oval(c,V.R+V.W*rr(.06,.96));c.lineWidth=rr(2,16);c.strokeStyle=rnd()<.6?shade(V.shale,.45):shade(V.shale,1.45);c.stroke()}
   c.globalAlpha=1;c.restore();
   oval(c,V.R-.05);c.globalCompositeOperation='destination-out';c.fill();c.globalCompositeOperation='source-over';
   oval(c,V.R);c.lineWidth=.13*K;c.strokeStyle='#fff';c.stroke();
   const lx=OX/2*K,top=(OY/2+V.R)*K,g=V.W/4*K;c.fillStyle='#fff';c.fillRect(lx,top,.14*K,V.W*K);
   for(let i=0;i<=4;i++)c.fillRect(lx-1.5*K,top+i*g-(i?.05*K:0),1.5*K,.05*K);
   c.save();c.font='900 '+.8*K+'px "Big Shoulders Display",Impact,sans-serif';c.textAlign='center';c.textBaseline='middle';c.globalAlpha=.85;for(let i=0;i<4;i++){c.save();c.translate(lx-2.1*K,top+(i+.5)*g);c.rotate(PI/2);c.fillText(i+1,0,0);c.restore()}c.restore();
  });
  const slab=(tex,y,o)=>{const m=new T3.Mesh(new T3.PlaneGeometry(OX,OY),lam('#fff',Object.assign({map:tex,transparent:true},o)));m.rotation.x=-PI/2;m.position.y=y;m.receiveShadow=true;world.add(m);return m};
  slab(dirt,.012).renderOrder=1;
  const sc=document.createElement('canvas');sc.width=1024;sc.height=Math.round(1024*OY/OX);const st=new T3.CanvasTexture(sc);
  slab(st,.02,{depthWrite:false}).renderOrder=2;skid={c:sc.getContext('2d'),t:st,k:1024/OX,ox:OX/2,oy:OY/2,dirty:0};skid.c.strokeStyle=shade(V.shale,.4);skid.c.lineCap='round';

  /* fence boards */
  const ad=cvs(2048,128,(c,w,h)=>{const n=[V.board,'CYCLE SPEEDWAY','FOUR LAPS',V.board];n.forEach((t,i)=>{c.fillStyle=i%2?'#f4f1e8':V.fence;c.fillRect(i*512,0,512,h);c.fillStyle=i%2?V.fence:'#fff';c.font='900 78px "Big Shoulders Display",Impact,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,i*512+256,70,470)})});ad.wrapS=1000;
  ribbon(V.W+.12,0,.95,lam('#fff',{map:ad,side:2}),20).castShadow=true;ribbon(V.W+.2,0,.97,lam(shade(V.fence,.8),{side:2}),1);
  ribbon(V.W+.16,.95,1.02,lam('#fff',{side:2}),1);

  /* crowd, clubhouse, lights, starting gate */
  crowdPos=[];const cols=['#d8332a','#2a62c9','#f2f2f2','#f5c61d','#2f8f55','#333a48','#e07ba0','#6f4ea3'],skin=['#f0c8a5','#c98f66','#8a5a3a','#e8b48e'];
  for(let i=0;i<190;i++){const s=rnd()*LEN,p=at(s,V.W+rr(.8,2.6));crowdPos.push({x:p.x,z:-p.y,h:rr(.85,1.1),f:rnd()*6,c:cols[i%8],s:skin[i%4]})}
  const bodyG=new T3.CylinderGeometry(.17,.22,1.25,7), headG=new T3.SphereGeometry(.15,8,6);
  crowd=[inst(bodyG,lam('#fff'),crowdPos.map(p=>[p.x,.62,p.z,1,p.h,1,0,p.c]),1),inst(headG,lam('#fff'),crowdPos.map(p=>[p.x,1.42*p.h,p.z,1,1,1,0,p.s]))];
  const cz=V.R+V.W+8;
  inst(box,lam('#fff'),[[-13,1.5,cz,11,3,4.4,0,'#efe9db'],[-13,3.15,cz,12,.35,5.6,0,V.fence],[-13,1.1,cz-2.25,1.2,2.2,.1,0,V.fence]],1);
  inst(box,flat(V.night?'#ffe2a0':'#bcd9e6'),[[-16.4,1.7,cz-2.25,2,1.1,.1],[-9.6,1.7,cz-2.25,2,1.1,.1]]);
  const po=[];for(const x of[-1,1])for(const z of[-1,1])po.push([x*(V.L/2+V.R*.8+3),z*(V.R+V.W+2.4)]);
  inst(cyl,lam('#c3c9ce'),po.map(p=>[p[0],5.5,p[1],.1,11,.1]),1);inst(box,V.night?flat('#fffbe8'):lam('#e9edf0'),po.map(p=>[p[0],11,p[1],2.2,.9,.3]));
  if(V.night){const gt=cvs(128,128,(c)=>{const g=c.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#ffffffcc');g.addColorStop(.3,'#dfe8ff44');g.addColorStop(1,'#dfe8ff00');c.fillStyle=g;c.fillRect(0,0,128,128)});po.forEach(p=>{const s=new T3.Sprite(new T3.SpriteMaterial({map:gt,depthWrite:false,blending:2}));s.position.set(p[0],11,p[1]);s.scale.setScalar(9);world.add(s)})}
  inst(cyl,lam('#fff'),[[.35,.9,V.R-.25,.045,1.8,.045],[.35,.9,V.R+V.W+.05,.045,1.8,.045]],1);
  tapes=new T3.Group();for(const y of[0,.4]){const m=new T3.Mesh(box,flat('#fff'));m.scale.set(.03,.05,V.W+.3);m.position.set(.35,.65+y,V.R+V.W/2-.1);tapes.add(m)}world.add(tapes);
  inst(box,lam('#fff'),[[2.2,.85,V.R-1.6,.34,.75,.5,0,'#f7f7f7'],[2.2,.25,V.R-1.6,.28,.6,.4,0,'#20242c']],1);inst(headG,lam('#f0c8a5'),[[2.2,1.4,V.R-1.6,1,1,1]]);inst(cyl,lam('#c8231c'),[[2.2,1.53,V.R-1.6,.17,.07,.17]]);
  SCENES[V.name]();
}

/* ---------- Bike and rider. Local +x is forward ---------- */
const UP=new T3.Vector3(0,1,0),va=new T3.Vector3(),vb=new T3.Vector3();
const limb=(m,a,b)=>{va.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=va.length();m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.scale.y=l;m.quaternion.setFromUnitVectors(UP,va.normalize())};
function joint(a,b,l1,l2,bx,by,bz){ // knee or elbow, bending toward (bx,by,bz)
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.min(Math.hypot(dx,dy,dz),l1+l2-.002),u=[dx/d,dy/d,dz/d],k=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-k*k));
  const t=bx*u[0]+by*u[1]+bz*u[2];let p=[bx-t*u[0],by-t*u[1],bz-t*u[2]];const n=Math.hypot(...p)||1;
  return[a[0]+u[0]*k+p[0]/n*h,a[1]+u[1]*k+p[1]/n*h,a[2]+u[2]*k+p[2]/n*h];
}
function makeBike(col,kit){
  const g=new T3.Group();g.rotation.order='YXZ';const body=new T3.Group();g.add(body);
  const add=(m,p=body)=>{m.castShadow=true;p.add(m);return m};
  const steel=lam('#d9dee2'),paint=lam(col),black=lam('#17171a'),tube=(r,a,b,m,p)=>{const o=add(new T3.Mesh(new T3.CylinderGeometry(r,r,1,8),m),p);limb(o,a,b);return o};
  const RW=.34, wheel=p=>{const w=new T3.Group();
   add(new T3.Mesh(new T3.TorusGeometry(RW-.013,.013,7,44),black),w);           // skinny tyre
   add(new T3.Mesh(new T3.TorusGeometry(RW-.032,.008,5,40),steel),w);
   const v=[];for(let i=0;i<28;i++){const a=i/28*TAU,z=i%2?.03:-.03;v.push(Math.cos(a+.5*(i%4<2?1:-1))*.022,Math.sin(a+.5*(i%4<2?1:-1))*.022,z,Math.cos(a)*(RW-.035),Math.sin(a)*(RW-.035),0)}
   const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(v,3));w.add(new T3.LineSegments(b,new T3.LineBasicMaterial({color:'#e8ecef',transparent:true,opacity:.75})));
   const hub=add(new T3.Mesh(new T3.CylinderGeometry(.022,.022,.09,8),steel),w);hub.rotation.x=PI/2;p.add(w);return w};
  const rear=[-.5,RW,0],bb=[-.06,.3,0],seat=[-.2,.8,0],ht=[.32,.82,0],hb=[.36,.68,0];
  const rw=wheel(body);rw.position.set(...rear);
  tube(.017,bb,seat,paint);tube(.017,seat,ht,paint);tube(.02,bb,hb,paint);tube(.024,hb,ht,paint);
  for(const z of[-.05,.05]){tube(.009,[rear[0],rear[1],z],[bb[0],bb[1],z*.7],paint);tube(.008,[rear[0],rear[1],z],[seat[0],seat[1]-.06,z*.3],paint)}
  tube(.012,seat,[-.225,.9,0],steel);const sad=add(new T3.Mesh(box,black));sad.scale.set(.25,.045,.12);sad.position.set(-.22,.92,0);
  const front=new T3.Group();front.position.set(ht[0],0,0);body.add(front);
  for(const z of[-.045,.045])tube(.01,[.2,RW,z],[.05,.68,z*.7],steel,front);
  tube(.015,[.05,.68,0],[-.03,.98,0],steel,front);
  for(const z of[-1,1]){tube(.012,[-.03,.98,0],[.02,1.14,z*.2],steel,front);tube(.012,[.02,1.14,z*.2],[-.1,1.12,z*.36],steel,front);tube(.018,[-.04,1.13,z*.27],[-.13,1.12,z*.39],black,front)}
  const fw=wheel(front);fw.position.set(.2,RW,0);
  const crank=new T3.Group();crank.position.set(...bb);body.add(crank);const cr=add(new T3.Mesh(new T3.TorusGeometry(.075,.008,5,24),steel),crank);cr.position.z=.06;
  tube(.01,[0,0,.08],[.165,0,.08],steel,crank);tube(.01,[0,0,-.08],[-.165,0,-.08],steel,crank);
  for(const s of[1,-1]){const p=add(new T3.Mesh(box,black),crank);p.scale.set(.09,.02,.08);p.position.set(.165*s,0,.13*s)}
  for(const y of[-.07,.07])tube(.005,[rear[0],rear[1]+y*.45,.06],[bb[0],bb[1]+y,.06],black);
  /* rider */
  const suit=lam(kit),skin=lam('#e9b892'),dark=lam('#1d2029'),L=(r,r2,m)=>add(new T3.Mesh(new T3.CylinderGeometry(r2,r,1,8),m));
  const R={torso:L(.13,.18,suit),bib:L(.135,.17,paint),th:[L(.055,.08,dark),L(.055,.08,dark)],sh:[L(.04,.055,dark),L(.04,.055,dark)],ua:[L(.04,.055,suit),L(.04,.055,suit)],fa:[L(.032,.04,suit),L(.032,.04,suit)],ft:[],hd:[]};
  R.bib.scale.set(1.04,1,1.04);
  for(let i=0;i<2;i++){const f=add(new T3.Mesh(box,lam('#f4f4f4')));f.scale.set(.25,.075,.09);R.ft.push(f);const h=add(new T3.Mesh(new T3.SphereGeometry(.05,8,6),black));R.hd.push(h)}
  const head=new T3.Group();body.add(head);R.head=head;add(new T3.Mesh(new T3.SphereGeometry(.105,12,10),skin),head);
  const hel=add(new T3.Mesh(new T3.SphereGeometry(.145,16,10,0,TAU,0,PI*.56),paint),head);hel.position.y=.025;const pk=add(new T3.Mesh(box,paint),head);pk.scale.set(.12,.018,.19);pk.position.set(.16,.035,0);
  const st=add(new T3.Mesh(box,black),head);st.scale.set(.3,.03,.03);st.position.y=.17;
  scene.add(g);
  return{g,front,rw,fw,crank,R,ang:rnd()*6,roll:0,lean:0,foot:0};
}
function pose(b,r,dt){
  const m=b.g;m.position.set(r.x,0,-r.y);m.rotation.y=r.h;
  const down=r.fall>0?clamp(Math.min((1.7-r.fall)*5,r.fall*3),0,1):0;
  b.lean=lerp(b.lean,clamp(Math.atan(r.lat/9.8)*.9,-.8,.8),1-Math.exp(-dt*9));
  m.rotation.x=-b.lean-down*1.35*(r.fs||1);
  b.roll-=r.f*dt/.34;b.rw.rotation.z=b.fw.rotation.z=b.roll;b.front.rotation.y=clamp(r.st*.32-r.l*.12,-.6,.6);
  if(r.pedal)b.ang-=Math.max(r.f,1.6)*dt/.34/2.1;b.crank.rotation.z=b.ang;
  const slide=!r.pedal||r.brake;b.foot=lerp(b.foot,(b.lean>.36&&slide)||r.brake||(phase==='gate'||phase==='intro')&&r.f<.2?1:0,1-Math.exp(-dt*11));
  const R=b.R,sp=r.sprint?1:0,bob=Math.sin(b.ang*2)*.012,up=.05+sp*.09,hip=[-.17+sp*.1,.98+up+bob,0],nk=[.17+sp*.06,1.43+sp*.03+bob,Math.sin(b.ang)*.025*(1+sp)];
  limb(R.torso,hip,nk);limb(R.bib,[lerp(hip[0],nk[0],.35),lerp(hip[1],nk[1],.35),0],[lerp(hip[0],nk[0],.88),lerp(hip[1],nk[1],.88),nk[2]*.8]);
  R.head.position.set(nk[0]+.1,nk[1]+.2,nk[2]);R.head.rotation.x=b.lean*.6;R.head.rotation.y=clamp(r.st*.35,-.4,.4);
  const c=Math.cos(b.ang)*.165,s=Math.sin(b.ang)*.165;
  for(let i=0;i<2;i++){const z=i?-1:1; // 0 right, 1 left (the inside leg trails on the shale)
   let f=[-.06+c*z,.36+s*z,.13*z];if(i)f=[lerp(f[0],.28,b.foot),lerp(f[1],.06+b.lean*.42,b.foot),lerp(f[2],-.46,b.foot)];
   const h=[hip[0],hip[1]-.02,.09*z],k=joint(h,f,.44,.45,1,.25,i?-.5*b.foot:0);limb(R.th[i],h,k);limb(R.sh[i],k,f);R.ft[i].position.set(f[0]+.05,f[1]-.015,f[2]);
   const fr=b.front.rotation.y,gx=-.09,gz=.33*z,hd=[.32+gx*Math.cos(fr)+gz*Math.sin(fr),1.14,-gx*Math.sin(fr)+gz*Math.cos(fr)],sh=[nk[0],nk[1]-.03,nk[2]+.18*z],e=joint(sh,hd,.27,.27,-.4,-.2,z);
   limb(R.ua[i],sh,e);limb(R.fa[i],e,hd);R.hd[i].position.set(...hd)}
}

/* ---------- Dust ---------- */
const DN=260,dp=new Float32Array(DN*3).fill(-9),dv=[],dg=new T3.BufferGeometry();let di=0;
dg.setAttribute('position',new T3.BufferAttribute(dp,3));for(let i=0;i<DN;i++)dv.push([0,0,0]);
const dustM=new T3.PointsMaterial({size:.085}),dust=new T3.Points(dg,dustM);dust.frustumCulled=false;scene.add(dust);
const puff=(x,y,vx,vy)=>{dp[di*3]=x;dp[di*3+1]=.05;dp[di*3+2]=-y;dv[di]=[vx+Math.random()-.5,1+Math.random()*1.3,-vy+Math.random()-.5];di=(di+1)%DN};
const dustStep=dt=>{for(let i=0;i<DN;i++)if(dp[i*3+1]>-5){const v=dv[i];v[1]-=6*dt;for(let k=0;k<3;k++)dp[i*3+k]+=v[k]*dt;if(dp[i*3+1]<0)dp[i*3+1]=-9}dg.attributes.position.needsUpdate=true};

/* ---------- Sound ---------- */
let AC=null,crowdG,skidG,rollG;
function sound(){
  if(AC){AC.resume();return}
  try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  const n=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const mk=(type,f,q)=>{const s=AC.createBufferSource();s.buffer=n;s.loop=true;const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const g=AC.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(AC.destination);s.start();return g};
  crowdG=mk('bandpass',720,.7);skidG=mk('bandpass',2300,.6);rollG=mk('lowpass',330,.5);
}
const beep=(f,t,v=.12,type='square')=>{if(!AC||!save.snd)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+t);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+t)};
const vol=(g,v)=>{if(AC)g.gain.setTargetAtTime(save.snd&&!paused?v:0,AC.currentTime,.09)};

/* ---------- Riders and race state ---------- */
const bikes=HELM.map((c,i)=>makeBike(c,['#f4f0e4','#20386e','#2b2d33','#2f7a4a'][i]));
let phase='menu',tm=0,riders=[],clock=0,paused=false,heat=0,plan=[],tot=[0,0,0,0],me=null,gateAt=0,msgT=0,done=[],endT=0,jumped=false,demo=true;
const key={left:0,right:0,pedal:0,brake:0,sprint:0};let touch=false;
function grid(rot){
  riders=NAMES.map((n,i)=>{const gate=(i+rot)%4,p=at(-.65,V.W*(gate+.5)/4),k=SK[save.k];
   return{i,n,gate,x:p.x,y:p.y,h:0,f:0,l:0,st:0,lat:0,prog:-.65,s:LEN-.65,e:1,fall:0,pedal:false,sprint:false,brake:false,go:-1,time:0,fin:false,
    pw:i||demo?(demo?.94:k.p)*(1+(i-2)*.012+(Math.random()-.5)*.03):1,react:lerp(k.react[0],k.react[1],Math.random()),line:.2+Math.random()*.16,wob:Math.random()*9}});
  me=riders[0];done=[];clock=0;jumped=false;
}
const isAI=r=>r.i>0||demo||r.fin;
function think(r,t){
  const w=where(r.x,r.y),v=r.f,apex=Math.sin(((w.s/(LEN/2))%1)*TAU+.4);
  let want=V.W*(r.line+.13*Math.max(0,Math.sin((w.s+LEN*.02)/LEN*2*TAU+PI/2)))+Math.sin(t*.8+r.wob)*.16;
  for(const o of riders)if(o!==r){let ds=o.prog-r.prog;ds-=Math.round(ds/LEN)*LEN;if(ds>.2&&ds<3.4){const od=where(o.x,o.y).d;if(Math.abs(od-want)<1){if(o.fall>0||o.f<v+.4)want=od>V.W*.45?od-1.15:od+1.15}}}
  want=clamp(want,.6,V.W-.8);
  const a=at(w.s+1.9+v*.24,want),dir=Math.atan2(a.y-r.y,a.x-r.x),vh=r.h-Math.atan2(r.l,Math.max(v,1))*-.4;
  r.st0=clamp(wrap(dir-vh)*3.1,-1,1);
  const near=at(w.s+2.5,0).a!==at(w.s,0).a||w.bend,safe=Math.sqrt(V.grip*.9*(V.R+want+1.1));
  r.pedal=!(near&&v>safe);r.brake=near&&v>safe+.8;
  const last=r.prog>LEN*(LAPS-1);r.sprint=!r.fin&&!near&&r.e>(last?.05:.45);
  if(r.fin){r.pedal=v<4.5;r.sprint=false}
}
function move(r,dt){
  if(r.fall>0){r.fall-=dt;r.f*=Math.exp(-dt*4);r.l=0;r.lat=0;r.pedal=false;r.st=0;if(r.fall<=0){r.f=1;const w=where(r.x,r.y);r.h=at(w.s,0).a}else return advance(r,dt)}
  const w=where(r.x,r.y),help=r===me&&!demo?SK[save.k].grip:1,G=V.grip*help*(w.d<0?.6:1);
  let st=r.st0||0;
  if(r===me&&!demo&&!r.fin&&save.k<2){ // steering help on the two easier levels
    const k=save.k?.16:.3,a=at(w.s+1.5+r.f*.2,clamp(w.d,.7,V.W-.9)),e=wrap(Math.atan2(a.y-r.y,a.x-r.x)-r.h);st=clamp(st+clamp(e*3,-1,1)*k,-1,1)}
  r.st=lerp(r.st,st,1-Math.exp(-dt*10));
  const spr=r.sprint&&r.pedal&&r.e>0,top=(spr?10.7:9)*r.pw,pull=(spr?6.2:4.6)*r.pw;
  if(r.pedal&&r.f<top)r.f+=pull*(1-Math.pow(r.f/top,2.2))*dt;
  r.f-=(.18+.012*r.f*r.f*.5+Math.abs(r.st)*.35+Math.abs(r.l)*.8+(r.brake?5:0)+(w.d<0&&r.f>3?7:0))*dt;r.f=Math.max(0,r.f);
  r.e=clamp(r.e+(spr?-.23:.085)*dt,0,1);if(r.e===0)r.sprint=false;
  const yaw=r.st*Math.min(2.7,1.24*G/Math.max(r.f,2))*clamp(r.f/1.2,r.pedal?.4:0,1),a=yaw*dt;r.h=wrap(r.h+a);
  const f=r.f*Math.cos(a)+r.l*Math.sin(a),l=r.l*Math.cos(a)-r.f*Math.sin(a),g=G*dt;
  r.f=f;const nl=Math.abs(l)<g?0:l-Math.sign(l)*g;r.lat=lerp(r.lat,(nl-l)/dt,.12);r.l=nl;
  advance(r,dt);
}
function advance(r,dt){
  const c=Math.cos(r.h),s=Math.sin(r.h);let vx=r.f*c-r.l*s,vy=r.f*s+r.l*c;r.x+=vx*dt;r.y+=vy*dt;
  const w=where(r.x,r.y),lim=V.W-.32,vn=vx*w.nx+vy*w.ny;
  const push=(d,k)=>{r.x-=w.nx*d;r.y-=w.ny*d;vx-=w.nx*vn*k;vy-=w.ny*vn*k;const q=1-Math.min(.5,Math.abs(vn)*.07);r.f=Math.max(0,(vx*c+vy*s)*q);r.l=(-vx*s+vy*c)*q};
  if(w.d>lim&&vn>=0){if(vn>5&&!r.fin&&!(r.fall>0))tumble(r,-1);else if(vn>1.2&&r===me&&phase==='race')beep(90,.12,.2,'sawtooth');push(w.d-lim,1.15)}
  if(w.d<-.35&&vn<0)push(w.d+.35,1.1);
  let ds=w.s-r.s;ds-=Math.round(ds/LEN)*LEN;r.prog+=ds;r.s=w.s;
}
function tumble(r,side){if(r.fall>0)return;r.fall=1.7;r.fs=side;for(let i=0;i<16;i++)puff(r.x,r.y,Math.cos(r.h)*r.f*.4,Math.sin(r.h)*r.f*.4);if(r===me&&!demo){say('Off!','Back on the bike');beep(70,.3,.3,'sawtooth')}}
function bump(){
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=riders[i],b=riders[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>.78||d<.001||a.fall>0||b.fall>0)continue;
   const nx=dx/d,ny=dy/d,p=(.78-d)*.5;a.x-=nx*p;a.y-=ny*p;b.x+=nx*p;b.y+=ny*p;
   const v=r=>[r.f*Math.cos(r.h)-r.l*Math.sin(r.h),r.f*Math.sin(r.h)+r.l*Math.cos(r.h)],A=v(a),B=v(b),rel=(A[0]-B[0])*nx+(A[1]-B[1])*ny;if(rel<=0)continue;
   if(rel>5.2){tumble(rel*0+a.f>b.f?a:b,1);continue}
   const im=rel*.6,put=(r,q)=>{r.f=Math.max(0,q[0]*Math.cos(r.h)+q[1]*Math.sin(r.h));r.l=-q[0]*Math.sin(r.h)+q[1]*Math.cos(r.h)};
   put(a,[A[0]-nx*im,A[1]-ny*im]);put(b,[B[0]+nx*im,B[1]+ny*im]);if((a===me||b===me)&&rel>.8)beep(140,.07,.12,'triangle')}
}
const say=(a,b='',t=1.5)=>{$('msg').textContent=a;$('sub').textContent=b;msgT=t};
function step(dt){
  tm+=dt;
  if(phase==='intro'&&tm>2.4){phase='gate';tm=0;gateAt=1.1+Math.random()*1.7;say('Riders ready',touch?'Tap Sprint when the tapes fly':'Press up arrow when the tapes fly',9)}
  else if(phase==='gate'&&tm>gateAt){phase='race';tm=0;tapes.position.y=0;say('Go!');beep(880,.35,.16);riders.forEach(r=>{if(isAI(r)){r.go=r.react}else if(jumped)r.go=.6});if(jumped)say('Too early','You sat up at the tapes')}
  if(phase==='race'||phase==='menu'||phase==='over'){
   clock+=dt;tapes.position.y=Math.min(1.3,tapes.position.y+dt*7);tapes.visible=clock<1.2;
   if(!demo&&me.go<0&&(key.pedal||key.sprint||touch&&clock>.7)){me.go=clock;if(clock<.28){me.f=1.7;say('Flying gate!')}}
   for(const r of riders){
    if(r.go<0||clock<r.go){r.st0=0;r.pedal=false;continue}
    if(isAI(r))think(r,clock);else{r.st0=key.left-key.right;r.sprint=!!key.sprint;r.pedal=!!(key.pedal||key.sprint||touch&&!key.brake);r.brake=!!key.brake;if(r.brake)r.pedal=false}
    move(r,dt);
    if(Math.abs(r.l)>.45&&r.f>3&&Math.random()<.35)puff(r.x-Math.cos(r.h)*.5,r.y-Math.sin(r.h)*.5,Math.cos(r.h)*1.5,Math.sin(r.h)*1.5);
    if(!r.fin&&!demo){const lap=Math.floor(r.prog/LEN);if(r===me&&lap>(r.lap||0)&&lap<LAPS){say(lap===LAPS-1?'Last lap':'Lap '+(lap+1),'',1.1);if(lap===LAPS-1)beep(1320,.6,.12,'triangle')}r.lap=Math.max(lap,r.lap||0);
     if(r.prog>=LEN*LAPS){r.fin=true;r.time=clock;done.push(r);if(r===me){const p=done.length;say(['Heat winner!','Second','Third','Fourth'][p-1],PTS[p-1]+(p===4?' point':' points'),4);endT=clock+4.5;phase='over'}}}
   }
   bump();if(phase==='over'&&(clock>endT))results();
  }
  if(msgT>0&&(msgT-=dt)<=0){$('msg').textContent=$('sub').textContent=''}
}
const order=()=>[...done,...riders.filter(r=>!done.includes(r)).sort((a,b)=>b.prog-a.prog)];

/* ---------- Flow ---------- */
function setVenue(i){save.v=i;V=VENUES[i];build();dustM.color.set(shade(V.shale,1.2))}
function toMenu(){demo=true;phase='menu';paused=false;$('menu').hidden=false;$('hud').hidden=$('res').hidden=true;setVenue(save.v);grid(0);riders.forEach(r=>r.go=r.react);drawMenu()}
function begin(){sound();store();heat=0;tot=[0,0,0,0];
  plan=save.m===0?[[save.v,Math.floor(Math.random()*4)]]:save.m===1?[0,1,2,3].map(g=>[save.v,g]):VENUES.map((_,i)=>[(save.v+i)%6,i%4]);race()}
function race(){demo=false;const home=save.v;if(VENUES[plan[heat][0]]!==V||heat===0)setVenue(plan[heat][0]);save.v=home;
  grid(plan[heat][1]);phase='intro';tm=0;tapes.position.y=0;tapes.visible=true;paused=false;$('menu').hidden=$('res').hidden=true;$('hud').hidden=false;$('pad').hidden=!touch;$('bpause').textContent='Pause';document.activeElement.blur();camP=null;
  say(V.name,(plan.length>1?'Heat '+(heat+1)+' of '+plan.length+'. ':'')+'You are off gate '+(me.gate+1)+'. '+V.tip,9)}
function results(){phase='result';const o=order();o.forEach((r,i)=>tot[r.i]+=PTS[i]);const last=heat===plan.length-1,pos=o.indexOf(me)+1,k=V.name;
  let rec='';if(!save.best[k]||me.time<save.best[k]){rec=save.best[k]?' New personal best.':'';save.best[k]=+me.time.toFixed(2);store()}
  const t=[...riders].sort((a,b)=>tot[b.i]-tot[a.i]||o.indexOf(a)-o.indexOf(b)),many=plan.length>1;
  $('rt').textContent=last&&many?(t[0]===me?'You win the '+(save.m===1?'meeting':'tour'):NAMES[t[0].i]+' wins the '+(save.m===1?'meeting':'tour')):['You won the heat','Second place','Third place','Fourth place'][pos-1];
  $('rp').textContent=V.name+', '+me.time.toFixed(2)+' seconds. Your best here is '+save.best[k].toFixed(2)+'.'+rec;
  $('rtab').innerHTML='<tr><th>Rider</th><th>Time</th><th>Points</th>'+(many?'<th>Total</th>':'')+'</tr>'+o.map((r,i)=>`<tr class="${r===me?'me':''}"><td><i style="background:${HELM[r.i]}"></i>${r.n}</td><td>${r.fin?r.time.toFixed(2):'still riding'}</td><td>${PTS[i]}</td>${many?`<td>${tot[r.i]}</td>`:''}</tr>`).join('');
  $('next').textContent=last?'Race again':'Next heat';$('res').hidden=false;$('next').focus()}
$('next').onclick=()=>{if(paused){pause(false);return}if(heat===plan.length-1)begin();else{heat++;race()}};
$('quit').onclick=toMenu;$('start').onclick=begin;
function pause(p){if(!['race','gate','intro'].includes(phase))return;paused=p;$('res').hidden=!p;if(p){$('rt').textContent='Paused';$('rp').textContent=V.name;$('rtab').innerHTML='';$('next').textContent='Carry on';$('next').focus();for(const k in key)key[k]=0}else document.activeElement.blur()}
$('bpause').onclick=()=>pause(!paused);
const camLab=()=>{$('bcam').textContent=['View: chase','View: stand'][save.cam]},sndLab=()=>{$('bsnd').textContent=save.snd?'Sound on':'Sound off'};
const swapCam=()=>{save.cam=1-save.cam;camP=null;camLab();store();document.activeElement.blur()},swapSnd=()=>{save.snd=1-save.snd;sndLab();store();document.activeElement.blur()};
$('bcam').onclick=swapCam;$('bsnd').onclick=swapSnd;
const seg=(id,a,k)=>{$(id).innerHTML=a.map((t,i)=>`<button class="${save[k]===i?'on':''}" aria-pressed="${save[k]===i}">${t}</button>`).join('');[...$(id).children].forEach((b,i)=>b.onclick=()=>{save[k]=i;store();drawMenu();$(id).children[i].focus()})};
function drawMenu(){$('venues').innerHTML=VENUES.map((v,i)=>`<button class="${save.v===i?'on':''}" aria-pressed="${save.v===i}"><b>${v.name}</b><span>${v.place}</span></button>`).join('');
  [...$('venues').children].forEach((b,i)=>b.onclick=()=>{save.v=i;store();toMenu();$('venues').children[i].focus()});seg('mode',MODES,'m');seg('skill',SKILLS,'k');camLab();sndLab()}

/* ---------- Controls ---------- */
const MAP={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'pedal',KeyW:'pedal',ArrowDown:'brake',KeyS:'brake',Space:'sprint',ShiftLeft:'sprint',ShiftRight:'sprint'};
const press=(k,v)=>{if(v&&!key[k]&&phase==='gate'&&(k==='pedal'||k==='sprint')&&!jumped){jumped=true;say('Too early!','Wait for the tapes',9)}key[k]=v};
addEventListener('keydown',e=>{if(phase==='menu'||phase==='result'||paused){if((e.code==='Escape'||e.code==='KeyP')&&paused)pause(false);return}
  const k=MAP[e.code];if(k){e.preventDefault();if(!e.repeat)press(k,1)}else if(e.repeat)return;else if(e.code==='KeyC')swapCam();else if(e.code==='KeyM')swapSnd();else if(e.code==='KeyP'||e.code==='Escape')pause(true)});
addEventListener('keyup',e=>{const k=MAP[e.code];if(k)key[k]=0});
addEventListener('blur',()=>{for(const k in key)key[k]=0});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touch){touch=true;$('pad').hidden=false}},true);
document.querySelectorAll('#pad button').forEach(b=>{const k=b.dataset.k;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k,1)};b.onpointerup=b.onpointercancel=()=>{key[k]=0};b.oncontextmenu=e=>e.preventDefault()});

/* ---------- Camera, heads-up display, loop ---------- */
let camP=null,camL=new T3.Vector3(),camA=0,mapT=0;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function camera(dt,t){
  const want=new T3.Vector3(),look=new T3.Vector3();
  if(phase==='menu'){const a=still?-.35:Math.sin(t*.11)*.6-.2,r=V.R+V.W+V.L*.42;want.set(Math.sin(a)*r,5.2,Math.cos(a)*r);look.set(0,innerWidth<innerHeight?-1:-1.6,-2)}
  else if(save.cam&&phase!=='intro'){want.set(me.x*.35,9.5,V.R+V.W+10.5);look.set(me.x*.8,0,-me.y*.75)}
  else{const w=where(me.x,me.y),tang=at(w.s+1.8,0).a,mix=me.h+wrap(tang-me.h)*.55;if(!camP)camA=mix;camA+=wrap(mix-camA)*(1-Math.exp(-dt*5));
   const sw=phase==='intro'&&!still?Math.max(0,1-tm/2.3):0,a=camA+PI-sw*2.2,d=4.5+sw*3+me.f*.07;want.set(me.x+Math.cos(a)*d,2.95+sw*1.2,-(me.y+Math.sin(a)*d));look.set(me.x+Math.cos(camA)*2.6*(1-sw),.95,-(me.y+Math.sin(camA)*2.6*(1-sw)))}
  if(!camP){camP=want.clone();camL.copy(look)}
  const k=1-Math.exp(-dt*(phase==='menu'?3:10));camP.lerp(want,k);camL.lerp(look,k);cam.position.copy(camP);cam.lookAt(camL);bikes.forEach((b,i)=>b.g.visible=i===0||Math.hypot(b.g.position.x-camP.x,b.g.position.z-camP.z)>1.5);
}
function hud(){
  $('lap').textContent='Lap '+clamp(Math.floor(me.prog/LEN)+1,1,LAPS)+'/'+LAPS;$('clock').textContent=(phase==='race'||phase==='over'?(me.fin?me.time:clock):0).toFixed(1)+' s';
  $('spd').textContent=Math.round(me.f*2.237)+' mph';$('bar').style.transform='scaleX('+me.e.toFixed(3)+')';$('bar').style.background=me.e<.2?'#ff5a3c':'';
  $('order').innerHTML=order().map((r,i)=>`<div><b>${i+1}</b><i style="background:${HELM[r.i]}"></i>${r.n}</div>`).join('');
  const c=$('map').getContext('2d'),k=Math.min(280/(V.L+2*(V.R+V.W)),170/(2*(V.R+V.W)));c.clearRect(0,0,300,180);c.lineWidth=V.W*k;c.strokeStyle='#3b130bcc';const r=(V.R+V.W/2)*k,h=V.L/2*k;
  c.beginPath();c.arc(150+h,90,r,-PI/2,PI/2);c.arc(150-h,90,r,PI/2,PI*1.5);c.closePath();c.stroke();c.fillStyle='#fff';c.fillRect(149,90+V.R*k,3,V.W*k);
  [...riders].reverse().forEach(r=>{c.fillStyle=HELM[r.i];c.beginPath();c.arc(150+r.x*k,90-r.y*k,r===me?10:7,0,TAU);c.fill();if(r===me){c.lineWidth=3;c.strokeStyle='#fff';c.stroke()}});
}
function scuff(){
  for(const r of riders){const x=(r.x-Math.cos(r.h)*.5+skid.ox)*skid.k,y=(skid.oy-(r.y-Math.sin(r.h)*.5))*skid.k;
   if(r.kx!=null&&r.f>1&&!(r.fall>0)&&Math.hypot(x-r.kx,y-r.ky)<60){const hard=Math.abs(r.l)>.35;skid.c.globalAlpha=hard?.4:.07;skid.c.lineWidth=hard?2.4:1;skid.c.beginPath();skid.c.moveTo(r.kx,r.ky);skid.c.lineTo(x,y);skid.c.stroke();skid.dirty++}r.kx=x;r.ky=y}
  if(skid.dirty>24){skid.t.needsUpdate=true;skid.dirty=0}
}
let lastT=0,acc=0,frame=0,slow=0;const cm=new T3.Matrix4();
function tick(now){
  requestAnimationFrame(tick);const dt=Math.min(.05,(now-lastT)/1000||0);lastT=now;const t=now/1000;frame++;
  if(!low&&(slow=dt>.026?slow+1:Math.max(0,slow-2))>90){low=true;sun.shadow.map&&sun.shadow.map.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(1024,1024);fit()} // slower devices
  if(!paused&&phase!=='result'){acc+=dt;while(acc>=1/120){step(1/120);acc-=1/120;}
   riders.forEach((r,i)=>pose(bikes[i],r,dt));dustStep(dt);if(phase!=='gate'&&phase!=='intro')scuff();
   if(!still){const ex=phase==='race'||phase==='over'?.16:.04;if(frame%2===0){crowdPos.forEach((p,i)=>{const y=Math.max(0,Math.sin(t*7+p.f))*ex;crowd[0].setMatrixAt(i,cm.makeScale(1,p.h,1).setPosition(p.x,.62+y,p.z));crowd[1].setMatrixAt(i,cm.identity().setPosition(p.x,1.42*p.h+y,p.z))});crowd[0].instanceMatrix.needsUpdate=crowd[1].instanceMatrix.needsUpdate=true}
    boats.forEach((b,i)=>{b.rotation.z=Math.sin(t*.9+i)*.035;b.position.y=Math.sin(t*1.1+i*2)*.08})}
   if(!$('hud').hidden&&frame%3===0)hud()}
  if(phase!=='result')camera(dt,t);
  if(AC){const on=!demo&&(phase==='race'||phase==='over');vol(crowdG,on?.05+.07*clamp(me.prog/(LEN*LAPS),0,1)+(phase==='over'?.1:0):phase==='menu'?0:.03);vol(skidG,on?clamp(Math.abs(me.l)*.07,0,.14):0);vol(rollG,on?me.f*.012:0)}
  gl.render(scene,cam);
}
window.cycleSpeedway={step,key,press,get s(){return{phase,clock,riders,me,LEN,V,paused}},where,at};
toMenu();if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('900 40px "Big Shoulders Display"'),document.fonts.load('600 16px Barlow')]).then(()=>{if(phase==='menu')toMenu()}).catch(()=>{});
requestAnimationFrame(tick);
}
