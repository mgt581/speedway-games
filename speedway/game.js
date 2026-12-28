{
const {PI,TAU,LAPS,clamp,lerp,wrap,VENUES,SKILLS,track,rider,think,move,bump}=SW;
const $=id=>document.getElementById(id),T3=THREE,PTS=[3,2,1,0];
const HELM=['#e0231c','#1c5fe0','#f6f6f6','#ffd21f'],HNAME=['red','blue','white','yellow'];
const MODES=['Single heat','Team match','Grand Prix'];
/* made-up riders, two for each club */
const CREW={poole:['Finch','Dorsey'],bellevue:['Ackers','Lomax'],ipswich:['Orwell','Keeble'],kingslynn:['Fenner','Wisby'],leicester:['Soar','Belgrave'],sheffield:['Hallam','Rivelin'],wolves:['Tetten','Penn']};
const CLUBS=VENUES.filter(v=>v.team);
const LOOK={
 poole:{sky:['#24568f','#f3c9a0'],sun:'#ffe0b8',amb:.62,dir:.72,cloud:.6,grass:'#4f8c3a',shale:'#b0512c',lit:1,dogs:1,tip:'Greyhound track outside, tight shale inside',st:[['home',1,11,1],['back',.8,6,1],['b1',.7,4,0]]},
 bellevue:{sky:['#5c7489','#d5dde0'],sun:'#eef3f8',amb:.74,dir:.5,cloud:1,grass:'#4a8a3d',shale:'#a9482a',tip:'Big, wide and fast',st:[['home',1.15,15,1],['back',1,7,0],['b1',.9,5,0],['b2',.9,5,0]]},
 ipswich:{sky:['#37407c','#ff9e6a'],sun:'#ffb682',amb:.58,dir:.75,cloud:.6,grass:'#648a3a',shale:'#b8562f',lit:1,tip:'Sunset over the heath',st:[['home',1,9,1],['back',1,7,0],['b2',.8,5,0]]},
 kingslynn:{sky:['#3f8fd4','#e6f1ee'],sun:'#fff3d6',amb:.64,dir:.75,cloud:.9,grass:'#6c9c3e',shale:'#b9623a',tip:'Long lap, huge Fenland sky',st:[['home',1,9,1],['back',.9,6,1],['b1',.8,4,0],['b2',.8,4,0]]},
 leicester:{sky:['#4f9bdc','#d9ecf5'],sun:'#fff4dc',amb:.62,dir:.78,cloud:.7,grass:'#5d9c40',shale:'#ad4d2b',tip:'Short straights, long sweeping bends',st:[['home',.9,9,1],['back',.9,5,0],['b1',.9,4,0],['b2',.9,4,0]]},
 sheffield:{sky:['#26386a','#c9a6b4'],sun:'#ffd9c4',amb:.6,dir:.62,cloud:.7,grass:'#4b8038',shale:'#a4492b',lit:1,dogs:1,tip:'The fastest straights of the lot',st:[['home',1,14,1],['back',.6,6,1],['b2',.8,5,0]]},
 wolves:{sky:['#4870a4','#ffcf8c'],sun:'#ffd79c',amb:.58,dir:.78,cloud:.5,grass:'#66903a',shale:'#a2431f',lit:1,dogs:1,tip:'The tightest lap: slide early',st:[['home',1,11,1],['back',.7,6,1]]},
 cardiff:{sky:['#05060f','#0d1024'],sun:'#e6ecff',amb:.62,dir:.7,cloud:0,grass:'#2f7d3d',shale:'#a84a2a',lit:1,night:1,bowl:1,tip:'Seventy metres of roof and a full house',st:[]}};
let save={v:0,team:0,m:0,k:0,cam:0,snd:1,best:{}};
try{save=Object.assign(save,JSON.parse(localStorage.getItem('speedway')||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem('speedway',JSON.stringify(save))}catch(e){}};
let V=VENUES[save.v]||VENUES[0],K=LOOK[V.id],T=track(V);

/* ---------- Renderer ---------- */
const gl=new T3.WebGLRenderer({canvas:$('gl'),antialias:true});gl.shadowMap.enabled=true;gl.shadowMap.type=T3.PCFSoftShadowMap;
const scene=new T3.Scene(),cam=new T3.PerspectiveCamera(60,1,.1,1400),hemi=new T3.HemisphereLight('#fff','#8a7a60',.6),sun=new T3.DirectionalLight('#fff',.8);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:10,far:200});sun.shadow.bias=-.0008;scene.add(hemi,sun,sun.target);
let low=false;
const fit=()=>{const w=innerWidth,h=innerHeight;gl.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?76:60;cam.updateProjectionMatrix()};addEventListener('resize',fit);fit();
const lam=(c,o)=>new T3.MeshLambertMaterial(Object.assign({color:c},o)),flat=(c,o)=>new T3.MeshBasicMaterial(Object.assign({color:c},o));
const cvs=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);t.anisotropy=8;return t};
const FONT='"Big Shoulders Display",Impact,sans-serif';
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)];
const shade=(c,k)=>{const q=new T3.Color(c).multiplyScalar(k);q.r=Math.min(1,q.r);q.g=Math.min(1,q.g);q.b=Math.min(1,q.b);return'#'+q.getHexString()};

/* ---------- Building blocks ---------- */
let world=null,tapes=null,crowd=[],skid=null;
const M4=new T3.Matrix4(),Q=new T3.Quaternion(),E3=new T3.Euler(),P3=new T3.Vector3(),S3=new T3.Vector3();
const box=new T3.BoxGeometry(1,1,1),cyl=new T3.CylinderGeometry(1,1,1,8),ball=new T3.IcosahedronGeometry(1,1),pebble=new T3.IcosahedronGeometry(1,0),spire=new T3.CylinderGeometry(.01,.72,1,4,1);
const keep=[box,cyl,ball,pebble,spire];
function inst(geo,mat,list,cast){if(!list.length)return null;const m=new T3.InstancedMesh(geo,mat,list.length);
  list.forEach((o,i)=>{Q.setFromEuler(E3.set(0,o[6]||0,0));M4.compose(P3.set(o[0],o[1],o[2]),Q,S3.set(o[3],o[4],o[5]));m.setMatrixAt(i,M4);if(o[7])m.setColorAt(i,new T3.Color(o[7]))});
  m.castShadow=!!cast;m.frustumCulled=false;world.add(m);return m}
function wall(d,y0,y1,mat,rep,s0=0,s1=T.LEN){const p=[],uv=[],ix=[],n=Math.ceil((s1-s0)/2);let u=0,l=null;
  for(let i=0;i<=n;i++){const a=T.at(lerp(s0,s1,i/n),d);if(l)u+=Math.hypot(a.x-l.x,a.y-l.y);l=a;p.push(a.x,y0,-a.y,a.x,y1,-a.y);uv.push(-u/rep,0,-u/rep,1);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const m=new T3.Mesh(g,mat);world.add(m);return m}
function strip(d0,d1,y,mat,rep,order=1){const p=[],uv=[],nm=[],ix=[],n=Math.ceil(T.LEN/1.5);
  for(let i=0;i<=n;i++){const s=T.LEN*i/n,a=T.at(s,d0),b=T.at(s,d1);p.push(a.x,y,-a.y,b.x,y,-b.y);nm.push(0,1,0,0,1,0);uv.push(i/n*Math.round(T.LEN/rep),0,i/n*Math.round(T.LEN/rep),1);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));g.setAttribute('normal',new T3.Float32BufferAttribute(nm,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(ix);const m=new T3.Mesh(g,mat);m.receiveShadow=true;m.renderOrder=order;world.add(m);return m}
/* a bank of seats that follows the track: rows of steps, people, and maybe a roof */
const people=[[],[]],steps=[],roofs=[],SKIN=['#f0c8a5','#c98f66','#8a5a3a','#e8b48e'];
function tier(s0,s1,d0,rows,o={}){const base=o.base||.5,rise=o.rise||.5,deep=.95,n=Math.ceil((s1-s0)/4.5),sl=(s1-s0)/n,gap=o.gap||1.05,c1=V.c1,c2=V.c2,coat=[c1,c1,c2,c2,'#d9d9d9','#2a3140','#39424f','#8a2f2a','#4b6a8a','#6a5a48'];
  for(let i=0;i<n;i++){const s=s0+(i+.5)*sl;for(let j=0;j<rows;j++){const d=d0+j*deep,p=T.at(s,d),k=T.toBend(s)===0?(V.R+d)/T.Rm:1,h=base+j*rise,low=o.float?h-1.2:0;steps.push([p.x,(h+low)/2,-p.y,sl*k+.08,h-low,deep,p.a,j%2?'#8b9098':'#7c828b'])}
    const db=d0+rows*deep,top=base+rows*rise,k=T.toBend(s)===0?(V.R+db)/T.Rm:1,b=T.at(s,db+.2);
    if(o.roof){const q=T.at(s,d0+rows*deep*.45);roofs.push([b.x,(top+3.4)/2,-b.y,sl*k+.1,top+3.4,.4,b.a,i%2?'#e7e9ec':'#dfe2e6']);roofs.push([q.x,top+3.6,-q.y,sl*k+.1,.35,rows*deep*1.12,q.a,V.c1]);const f=T.at(s,d0-.4);roofs.push([f.x,top+3.5,-f.y,sl*(T.toBend(s)===0?(V.R+d0)/T.Rm:1)+.1,.9,.2,f.a,V.c2==='#17171a'?'#f2f2f2':V.c2])}
    const f=T.at(s,d0-.6);roofs.push([f.x,base/2+.35,-f.y,sl*(T.toBend(s)===0?(V.R+d0)/T.Rm:1)+.1,base+.7,.12,f.a,V.c1])}
  for(let j=0;j<rows;j++){const d=d0+j*deep,k=T.toBend((s0+s1)/2)===0?(V.R+d)/T.Rm:1,g=gap/k;for(let s=s0+rnd();s<s1;s+=g){if(rnd()<(o.empty||.22))continue;const p=T.at(s,d+rr(-.15,.15));people[rnd()<.5?0:1].push([p.x,base+j*rise,-p.y,rr(.88,1.08),p.a,pick(coat),pick(SKIN)])}}}
function trees(list,cols,pine){inst(cyl,lam('#5a4028'),list.map(t=>[t[0],t[2]*.2,t[1],.05*t[2],t[2]*.4,.05*t[2]]));const a=[];
  list.forEach(t=>{const c=pick(cols);for(let i=0;i<3;i++)a.push(pine?[t[0],t[2]*(.42+i*.22),t[1],t[2]*(.3-i*.07),t[2]*.34,t[2]*(.3-i*.07),rnd()*6,c]:[t[0]+rr(-.2,.2)*t[2],t[2]*(.5+i*.16),t[1]+rr(-.2,.2)*t[2],t[2]*rr(.24,.34),t[2]*rr(.22,.3),t[2]*rr(.24,.34),rnd()*6,c])});inst(pine?spire:ball,lam('#fff'),a)}
function houses(list,brick){inst(box,lam('#fff'),list.map(h=>[h[0],(h[3]||0)+2.5,h[1],h[2],5,6,0,pick(brick)]));const g=new T3.BufferGeometry(),v=[[-.5,0,.5],[.5,0,.5],[.5,1,0],[-.5,1,0],[-.5,0,-.5],[.5,0,-.5]],f=[0,1,2,0,2,3,5,4,3,5,3,2,1,5,2,4,0,3];
  g.setAttribute('position',new T3.Float32BufferAttribute(f.flatMap(i=>v[i]),3));g.computeVertexNormals();inst(g,lam('#6b3a2c'),list.map(h=>[h[0],(h[3]||0)+5,h[1],h[2]+.5,2.6,7]));const w=[];list.forEach(h=>{for(const x of[-.27,.27])for(const y of[1.5,3.8])w.push([h[0]+x*h[2],(h[3]||0)+y,h[1]+3.03,1.4,1.2,.1])});inst(box,flat(K.lit?'#ffd98a':'#cfe4ee'),w)}
const hills=(col,n,z,r,h)=>{const a=[];for(let i=0;i<n;i++)a.push([lerp(-480,480,i/(n-1))+rr(-20,20),-2,z+rr(-14,14),r*rr(.8,1.3),h*rr(.6,1.2),r*.5,0]);inst(new T3.SphereGeometry(1,20,10),lam(col),a)};
const blocks=(n,z,hs,cols,win)=>{const b=[],w=[];for(let i=0;i<n;i++){const x=lerp(-300,300,i/(n-1))+rr(-5,5),h=rr(hs[0],hs[1]),k=rr(10,18),zz=z-rr(0,60);b.push([x,h/2,zz,k,h,12,0,pick(cols)]);for(let y=2;y<h-1;y+=3.4)w.push([x,y,zz+6.05,k*.82,1.1,.1])}inst(box,lam('#fff'),b);inst(box,flat(win),w)};
/* something to recognise beyond each ground */
const BEYOND={
 poole(z){const sea=new T3.Mesh(new T3.PlaneGeometry(1400,260),flat('#4f8fb8'));sea.rotation.x=-PI/2;sea.position.set(0,.05,z-250);world.add(sea);hills('#4d6f58',9,z-400,110,20);
  const l=[];for(let i=-13;i<=13;i++)l.push([i*9,z-22,8.6]);houses(l,['#c9b8a0','#b5674a','#e6dfd0']);
  for(const s of[-1,1]){const sh=new T3.Shape([new T3.Vector2(0,0),new T3.Vector2(34*s,0),new T3.Vector2(26*s,46)]),m=new T3.Mesh(new T3.ShapeGeometry(sh),lam('#f4f6f8',{side:2}));m.position.set(60+s*4,5,z-190);world.add(m)}inst(box,lam('#dfe3e6'),[[60,5,z-190,220,2.2,9]])}, // twin-sail lifting bridge
 bellevue(z){blocks(38,z-150,[14,62],['#6f7f90','#8796a5','#5d6c7c','#a08a7c'],'#d9e6ee');inst(box,lam('#7e93a6'),[[70,60,z-190,18,120,10],[96,46,z-196,16,92,10]]);trees(ring(30,z),['#4b7a3d','#5b8a45'])},
 ipswich(z){inst(box,lam('#b59692'),[[0,26,z-190,620,3,8],...Array.from({length:15},(_,i)=>[-300+i*43,13,z-190,3.4,26,7])]);const g=new T3.Mesh(new T3.PlaneGeometry(1400,130),flat('#e29077'));g.rotation.x=-PI/2;g.position.set(0,.05,z-190);world.add(g);trees(ring(80,z),['#33502f','#3d5a33','#2c4529'],1)},
 kingslynn(z){inst(box,lam('#d3c5a3'),[[-60,16,z-150,9,32,9],[-42,16,z-150,9,32,9],[-51,7,z-158,34,14,14]]);const b=[],p=[];for(let i=0;i<7;i++){const x=40+i*38,h=40;p.push([x,h/2,z-230-i*9,.9,h,.9]);for(let j=0;j<3;j++)b.push([x,h,z-229-i*9,j])}inst(cyl,lam('#fff'),p);b.forEach(q=>{const m=new T3.Mesh(box,lam('#fff'));m.scale.set(1.1,19,.3);const a=q[3]*TAU/3+q[0];m.rotation.z=a;m.position.set(q[0]-Math.sin(a)*9.5,q[1]+Math.cos(a)*9.5,q[2]);world.add(m)});const f=[];for(let i=0;i<16;i++)f.push([rr(-300,300),.06,z-rr(60,260),rr(60,130),.05,rr(14,34),0,pick(['#c9b553','#87a045','#a7b04e','#6f8f3c'])]);inst(box,lam('#fff'),f);trees(ring(18,z),['#5b8f3c','#6d9a43'])},
 leicester(z){inst(cyl,flat('#cfe3ef'),Array.from({length:7},(_,i)=>[-50,5+i*6,z-120,9-i*.7,5.4,9-i*.7]));inst(cyl,lam('#f2f2f2'),[[-50,22,z-120,2,44,2]]);const l=[];for(let i=-13;i<=13;i++)l.push([i*9.4,z-26,8.6]);houses(l,['#b5533c','#c06a4d','#a24a35']);trees(ring(46,z),['#4e8f3a','#62a043','#79a83e'])}, // glass rocket tower
 sheffield(z){hills('#4c6048',9,z-330,120,70);hills('#5b7050',9,z-250,90,40);const l=[];for(let r=0;r<4;r++)for(let i=-15;i<=15;i++)if(rnd()<.85)l.push([i*9.6+r*3,z-34-r*22,8.6,r*4.5]);houses(l,['#9a5442','#86705c','#a8634b']);trees(ring(20,z),['#3f6b38','#4d7a3c'])},
 wolves(z){inst(cyl,lam('#a5563d'),[[-70,26,z-120,3,52,3],[-52,21,z-130,2.6,42,2.6],[64,24,z-140,3,48,3]]);inst(box,lam('#8c5a45'),[[-60,8,z-110,60,16,22],[58,9,z-128,70,18,24]]);const f=[];for(let i=0;i<9;i++)f.push([-86+i*6.5,17,z-110,5.4,5,22]);inst(spire,lam('#5d6670'),f);const l=[];for(let i=-13;i<=13;i++)l.push([i*8.6,z-24,8.2]);houses(l,['#a8573d','#b5674a','#994c36'])},
 cardiff(){}};
function ring(n,z){const a=[];for(let i=0;i<n*4&&a.length<n;i++){const t=rnd()*TAU,R=rr(1.05,1.5),x=Math.cos(t)*(V.L/2+V.R+V.W+30)*R,y=Math.sin(t)*(V.R+V.W+30)*R;if(y<z+26&&y>z-60&&Math.abs(x)<130)continue;a.push([x,y,rr(8,15)])}return a}

function build(){
  seed=91+VENUES.indexOf(V)*17;if(world){scene.remove(world);world.traverse(o=>{if(o.isMesh||o.isSprite){if(o.isMesh&&!keep.includes(o.geometry))o.geometry.dispose();if(o.material.map)o.material.map.dispose();o.material.dispose()}})}
  world=new T3.Group();scene.add(world);people[0].length=people[1].length=steps.length=roofs.length=0;
  scene.fog=new T3.Fog(K.sky[1],160,K.night?900:760);hemi.intensity=K.amb;hemi.color.set(K.night?'#cfd8ff':'#fff');sun.intensity=K.dir;sun.color.set(K.sun);
  const sky=cvs(1024,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h/2);g.addColorStop(0,K.sky[0]);g.addColorStop(1,K.sky[1]);c.fillStyle=g;c.fillRect(0,0,w,h);for(let i=0;i<K.cloud*22;i++){const x=rnd()*w,y=h*rr(.27,.45),s=rr(10,30);for(let k=0;k<7;k++){c.globalAlpha=.2;c.fillStyle=k<3?'#fff':K.sky[1];c.beginPath();c.ellipse(x+(k-3)*s*.7,y-Math.sin(k/6*PI)*s*.35,s,s*.35,0,0,TAU);c.fill()}}});
  world.add(new T3.Mesh(new T3.SphereGeometry(1000,32,20),flat('#fff',{map:sky,side:1,fog:false})));
  const mow=cvs(256,256,c=>{c.fillStyle=K.grass;c.fillRect(0,0,256,256);c.fillStyle=shade(K.grass,.88);c.fillRect(0,0,128,256);for(let i=0;i<2600;i++){c.fillStyle=rnd()<.5?shade(K.grass,.8):shade(K.grass,1.12);c.fillRect(rnd()*256,rnd()*256,1.5,3)}});mow.wrapS=mow.wrapT=1000;mow.repeat.set(170,170);
  const lawn=new T3.Mesh(new T3.PlaneGeometry(1600,1600),lam('#fff',{map:mow}));lawn.rotation.x=-PI/2;lawn.receiveShadow=true;world.add(lawn);
  const out=V.W+(K.dogs?9.5:4),far=-(V.R+out+22);
  if(K.bowl||K.dogs||1)strip(V.W+.2,out+1,.008,lam(K.bowl?'#23262f':'#7d8086'),8,0);
  /* shale: streaks run round the lap, darker on the racing line, loose stuff piled wide */
  const dirt=cvs(1024,1024,(c,w,h)=>{c.fillStyle=K.shale;c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,h,0,0);g.addColorStop(0,'#0000');g.addColorStop(.3,'#2a0d0555');g.addColorStop(.55,'#0000');g.addColorStop(.86,'#ffb98a33');g.addColorStop(1,'#ffb98a55');c.fillStyle=g;c.fillRect(0,0,w,h);
   for(let i=0;i<34000;i++){c.globalAlpha=.5;c.fillStyle=shade(K.shale,rnd()<.5?rr(.7,.93):rr(1.06,1.35));const s=rr(1,3.6);c.fillRect(rnd()*w,rnd()*h,s*1.5,s)}
   for(let i=0;i<70;i++){const y=rnd()*h;c.globalAlpha=.1;c.fillStyle=shade(K.shale,rnd()<.65?.45:1.5);c.fillRect(0,y,w,rr(1,9))}});dirt.wrapS=1000;
  strip(0,V.W+.25,.014,lam('#fff',{map:dirt}),12);strip(-.09,.09,.022,lam('#fff'),4,2);
  if(K.dogs){const sand=cvs(256,256,c=>{c.fillStyle='#d9c08e';c.fillRect(0,0,256,256);for(let i=0;i<5000;i++){c.fillStyle=rnd()<.5?'#cbb07c':'#e6d1a4';c.fillRect(rnd()*256,rnd()*256,2,2)}});sand.wrapS=1000;strip(V.W+1.4,V.W+7.4,.013,lam('#fff',{map:sand}),6);wall(V.W+7.7,0,.75,lam('#fff',{side:2}),1)}
  const line=[];for(let i=0;i<=4;i++)line.push([-1,.028,V.R+V.W*i/4,2,.01,.07]);line.push([.1,.028,V.R+V.W/2,.16,.01,V.W]);inst(box,lam('#fff'),line);
  /* tyre marks are drawn on as the heat goes on */
  const OX=V.L+2*(V.R+V.W+1),OY=2*(V.R+V.W+1),sc=document.createElement('canvas');sc.width=2048;sc.height=Math.round(2048*OY/OX);const st=new T3.CanvasTexture(sc),sm=new T3.Mesh(new T3.PlaneGeometry(OX,OY),lam('#fff',{map:st,transparent:true,depthWrite:false}));sm.rotation.x=-PI/2;sm.position.y=.034;sm.renderOrder=3;sm.receiveShadow=true;world.add(sm);
  skid={c:sc.getContext('2d'),t:st,k:2048/OX,ox:OX/2,oy:OY/2,dirty:0};skid.c.strokeStyle=shade(K.shale,.38);skid.c.lineCap='round';
  /* club name mown into the centre green */
  const word=cvs(1024,256,(c,w,h)=>{c.fillStyle='#fff';c.font='900 210px '+FONT;c.textAlign='center';c.textBaseline='middle';c.globalAlpha=.85;c.fillText((V.team||'Grand Prix').toUpperCase(),w/2,h/2+8,w-20)});
  const wm=new T3.Mesh(new T3.PlaneGeometry(64,16),lam('#fff',{map:word,transparent:true}));wm.rotation.x=-PI/2;wm.position.set(0,.03,2);wm.renderOrder=2;wm.receiveShadow=true;world.add(wm);
  /* boards on the straights, air fence round the bends */
  const h=V.L/2,q=PI*T.Rm,ad=cvs(2048,128,(c,w,hh)=>{[V.name.toUpperCase(),(V.team||'GRAND PRIX').toUpperCase(),'SPEEDWAY',(V.team||'GRAND PRIX').toUpperCase()].forEach((t,i)=>{c.fillStyle=i%2?(V.c2==='#ffffff'?'#f4f4f4':V.c2):V.c1;c.fillRect(i*512,0,512,hh);c.fillStyle=i%2?(V.c2==='#17171a'?'#fff':V.c1):'#fff';c.font='900 84px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText(t,i*512+256,70,470)})});ad.wrapS=1000;
  const air=cvs(512,128,(c,w,hh)=>{for(let i=0;i<4;i++){c.fillStyle=i%2?'#f2f3f5':V.c1;c.fillRect(i*128,0,128,hh);const g=c.createLinearGradient(i*128,0,i*128+128,0);g.addColorStop(0,'#0006');g.addColorStop(.2,'#0000');g.addColorStop(.8,'#0000');g.addColorStop(1,'#0006');c.fillStyle=g;c.fillRect(i*128,0,128,hh)}});air.wrapS=1000;
  wall(V.W+.15,0,1.15,lam('#fff',{map:ad,side:2}),24,-h,h);wall(V.W+.15,0,1.15,lam('#fff',{map:ad,side:2}),24,h+q,h+q+V.L);
  wall(V.W+.15,0,1.35,lam('#fff',{map:air,side:2}),10,h,h+q);wall(V.W+.15,0,1.35,lam('#fff',{map:air,side:2}),10,h+q+V.L,h+2*q+V.L);
  const po=[];for(let s=0;s<T.LEN;s+=5){const p=T.at(s,V.W+.4);po.push([p.x,1.5,-p.y,.05,3,.05])}inst(cyl,lam('#b9bfc6'),po);wall(V.W+.4,1.2,3,flat('#dfe6ee',{transparent:true,opacity:.1,side:2,depthWrite:false}),4);
  /* stands and crowd */
  const span={home:[0,V.L],back:[h+q+h,V.L],b1:[h+q/2,q],b2:[h+q*1.5+V.L,q]};
  if(K.bowl){tier(0,T.LEN,V.W+4,14,{gap:1.7,rise:.5});tier(0,T.LEN,V.W+17.5,12,{gap:1.9,base:10,rise:.72,float:1,empty:.16});
   strip(V.W+10,V.W+32,27,lam('#1a1d2b',{side:2}),10,0);const li=[];for(let s=0;s<T.LEN;s+=9){const p=T.at(s,V.W+10);li.push([p.x,26.4,-p.y,4.6,.7,.7,p.a])}inst(box,flat('#fffbe8'),li);wall(V.W+29,0,27,lam('#12141f',{side:2}),10);
   const bm=[];for(let x=-6;x<=6;x++)bm.push([x*11,28,0,.8,1.6,2*(V.R+V.W+12)]);for(let z=-4;z<=4;z++)bm.push([0,28.6,z*9,V.L+2*(V.R+V.W+10),1.2,.6]);inst(box,flat('#262a3d'),bm)}
  else for(const[w,f,rows,roof]of K.st){const[c,l]=span[w];tier(c-l*f/2,c+l*f/2,out+1.4,rows,{roof})}
  inst(box,lam('#fff'),steps).receiveShadow=true;inst(box,lam('#fff'),roofs);
  crowd=people.map(a=>{const g=new T3.Group(),w0=world;world=g;inst(box,lam('#fff'),a.map(p=>[p[0],p[1]+.5*p[3],p[2],.44,p[3],.32,p[4],p[5]]));inst(pebble,lam('#fff'),a.map(p=>[p[0],p[1]+1.16*p[3],p[2],.17,.19,.17,0,p[6]]));world=w0;world.add(g);return g});
  /* floodlights, score board, start gate, tractor */
  if(!K.bowl){const pl=[],lamp=[],bar=[];for(const x of[-1,0,1])for(const z of[-1,1]){if(!x&&z>0)continue;const p=[x*(V.L/2+V.R*.72+(K.dogs?8:4)),z*(V.R+V.W+(K.dogs?10:6)+(x?-V.R*.12:0))];if(!x)p[1]-=K.st.some(s=>s[0]==='back')?12:0;pl.push([p[0],11,p[1],.28,22,.28]);bar.push([p[0],22,p[1],5,3,.3,Math.atan2(-p[0],-p[1])]);for(let i=0;i<8;i++){const a=Math.atan2(-p[0],-p[1]),u=(i%4-1.5)*1.15;lamp.push([p[0]+Math.cos(a)*u+Math.sin(a)*.25,21.4+(i>3?1.2:0),p[1]-Math.sin(a)*u+Math.cos(a)*.25,.85,.85,.2,a])}}
   inst(cyl,lam('#9aa2ab'),pl);inst(box,lam('#5a626c'),bar);inst(box,flat(K.lit?'#fffbe6':'#eef2f5'),lamp);
   if(K.lit){const gt=cvs(128,128,c=>{const g=c.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#ffffffcc');g.addColorStop(.3,'#fff2cc44');g.addColorStop(1,'#fff2cc00');c.fillStyle=g;c.fillRect(0,0,128,128)});bar.forEach(p=>{const s=new T3.Sprite(new T3.SpriteMaterial({map:gt,depthWrite:false,blending:2,fog:false}));s.position.set(p[0],22,p[2]);s.scale.setScalar(20);world.add(s)})}}
  const sb=cvs(512,256,(c,w,hh)=>{c.fillStyle='#0b0d12';c.fillRect(0,0,w,hh);c.fillStyle=V.c1;c.fillRect(0,0,w,70);c.fillStyle='#fff';c.font='900 56px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText(V.name.toUpperCase(),w/2,38,w-30);c.fillStyle='#ffce3a';c.font='900 96px '+FONT;c.fillText(V.team?V.team.toUpperCase():'GRAND PRIX',w/2,165,w-40)});
  const sp=T.at(h+q/2,K.bowl?V.W+15:out+12),sbm=new T3.Mesh(new T3.PlaneGeometry(16,8),flat('#fff',{map:sb}));sbm.position.set(sp.x,K.bowl?13:9.5,-sp.y);sbm.lookAt(0,4,0);world.add(sbm);if(!K.bowl)inst(box,lam('#3a4048'),[[sp.x+.6,3,-sp.y-4,.5,8,.5],[sp.x+.6,3,-sp.y+4,.5,8,.5]]);
  inst(cyl,lam('#fff'),[[.4,1.2,V.R-.3,.07,2.4,.07],[.4,1.2,V.R+V.W+.05,.07,2.4,.07]],1);tapes=new T3.Group();for(const y of[0,.4,.8]){const m=new T3.Mesh(box,flat('#fff'));m.scale.set(.04,.06,V.W+.3);m.position.set(.4,.55+y,V.R+V.W/2-.1);tapes.add(m)}world.add(tapes);
  inst(box,lam('#fff'),[[3.4,.9,V.R-2.4,.34,.8,.5,0,'#ff7a1a'],[3.4,.25,V.R-2.4,.28,.6,.4,0,'#20242c']],1);inst(ball,lam('#f0c8a5'),[[3.4,1.5,V.R-2.4,.15,.17,.15]]);
  const tx=-V.L*.38;inst(box,lam('#fff'),[[tx,1.1,-8,2.6,.9,1.1,.3,'#c22a20'],[tx-1,1.9,-8.3,1.1,1.5,1.2,.3,'#c22a20'],[tx-4.4,.7,-9.3,3.4,.5,2.4,.3,'#3a4048']],1);const wh=new T3.InstancedMesh(new T3.CylinderGeometry(1,1,1,16).rotateX(PI/2),lam('#17171a'),4);[[-1,.75,.75],[-1,-.75,.75],[1.1,.65,.45],[1.1,-.65,.45]].forEach((w,i)=>{M4.compose(P3.set(tx+w[0],w[2],-8+w[1]),Q.identity(),S3.set(w[2],w[2],.35));wh.setMatrixAt(i,M4)});wh.castShadow=true;world.add(wh);
  BEYOND[V.id](far);
}

/* ---------- Motorbike and rider. Local +x is forward ---------- */
const UP=new T3.Vector3(0,1,0),va=new T3.Vector3();
const limb=(m,a,b)=>{va.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=va.length();m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);m.scale.y=l;m.quaternion.setFromUnitVectors(UP,va.normalize())};
function joint(a,b,l1,l2,bx,by,bz){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.min(Math.hypot(dx,dy,dz),l1+l2-.002),u=[dx/d,dy/d,dz/d],k=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-k*k)),t=bx*u[0]+by*u[1]+bz*u[2],p=[bx-t*u[0],by-t*u[1],bz-t*u[2]],n=Math.hypot(...p)||1;return[a[0]+u[0]*k+p[0]/n*h,a[1]+u[1]*k+p[1]/n*h,a[2]+u[2]*k+p[2]/n*h]}
const REAR=.35,FRONT=.37;
function makeBike(){
  const g=new T3.Group();g.rotation.order='YXZ';const body=new T3.Group();g.add(body);
  const add=(m,p=body)=>{m.castShadow=true;p.add(m);return m},steel=lam('#d4dade'),dull=lam('#7d858d'),black=lam('#17171a'),helm=lam('#fff'),c1=lam('#fff'),c2=lam('#fff'),skin=lam('#e9b892');
  const tube=(r,a,b,m,p)=>{const o=add(new T3.Mesh(new T3.CylinderGeometry(r,r,1,8),m),p);limb(o,a,b);return o},cube=(x,y,z,sx,sy,sz,m,p,rz)=>{const o=add(new T3.Mesh(box,m),p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);if(rz)o.rotation.z=rz;return o};
  const wheel=(p,R,w)=>{const o=new T3.Group();add(new T3.Mesh(new T3.TorusGeometry(R-w,w,8,36),black),o);add(new T3.Mesh(new T3.TorusGeometry(R-w*2.1,.014,6,36),steel),o);const v=[];for(let i=0;i<28;i++){const a=i/28*TAU,z=i%2?.05:-.05;v.push(Math.cos(a+.4)*.04,Math.sin(a+.4)*.04,z,Math.cos(a)*(R-w*2),Math.sin(a)*(R-w*2),0)}const b=new T3.BufferGeometry();b.setAttribute('position',new T3.Float32BufferAttribute(v,3));o.add(new T3.LineSegments(b,new T3.LineBasicMaterial({color:'#e8ecef',transparent:true,opacity:.75})));const hub=add(new T3.Mesh(new T3.CylinderGeometry(.045,.045,.13,10),steel),o);hub.rotation.x=PI/2;p.add(o);return o};
  const rw=wheel(body,REAR,.048);rw.position.set(-.62,REAR,0);
  for(const z of[-.1,.1]){tube(.018,[-.62,REAR,z],[-.05,.36,z],steel);tube(.015,[-.62,REAR,z],[-.3,.74,z*.6],steel)}
  tube(.022,[-.05,.34,0],[.42,.4,0],steel);tube(.024,[.42,.4,0],[.5,.92,0],steel);tube(.024,[-.3,.74,0],[.5,.92,0],steel);
  cube(.16,.42,0,.34,.26,.2,dull);cube(.2,.62,0,.2,.28,.19,dull,body,-.18);for(let i=0;i<4;i++)cube(.19+i*.006,.55+i*.06,0,.27,.018,.25,steel,body,-.18); // upright single, finned
  cube(-.08,.42,.09,.2,.2,.08,black);tube(.035,[.3,.7,.1],[.36,.42,.15],steel);tube(.04,[.36,.42,.15],[-.2,.3,.17],steel);tube(.055,[-.2,.3,.17],[-.72,.36,.19],steel); // exhaust
  const tank=add(new T3.Mesh(new T3.SphereGeometry(1,14,10),c1));tank.scale.set(.25,.12,.13);tank.position.set(.24,.9,0);tank.rotation.z=.2;cube(-.2,.84,0,.42,.05,.17,black);
  const guard=add(new T3.Mesh(new T3.TorusGeometry(REAR+.05,.07,4,14,PI*.62),c1));guard.scale.z=1.3;guard.position.set(-.62,REAR,0);guard.rotation.z=PI*.36;cube(-.86,.72,0,.03,.2,.22,c2,body,.5);
  const front=new T3.Group();front.position.set(.5,0,0);body.add(front);for(const z of[-.09,.09])tube(.02,[.24,FRONT,z],[0,.98,z],steel,front);const fw=wheel(front,FRONT,.036);fw.position.set(.24,FRONT,0);
  cube(.17,.8,0,.03,.26,.22,c2,front,-.35);const fg=add(new T3.Mesh(new T3.TorusGeometry(FRONT+.035,.045,4,10,PI*.4),c1),front);fg.position.set(.24,FRONT,0);fg.rotation.z=PI*.4;
  for(const z of[-1,1]){tube(.015,[0,1,0],[-.06,1.12,z*.22],black,front);tube(.015,[-.06,1.12,z*.22],[-.2,1.08,z*.43],black,front);tube(.022,[-.13,1.1,z*.33],[-.22,1.07,z*.46],black,front)}
  const L=(r,r2,m)=>add(new T3.Mesh(new T3.CylinderGeometry(r2,r,1,9),m)),R={torso:L(.15,.2,c1),bib:L(.165,.205,c2),th:[L(.065,.095,c1),L(.065,.095,c1)],sh:[L(.055,.065,c2),L(.055,.065,c2)],ua:[L(.05,.065,c1),L(.05,.065,c1)],fa:[L(.042,.05,c2),L(.042,.05,c2)],ft:[],hd:[]};
  for(let i=0;i<2;i++){const f=add(new T3.Mesh(box,i?steel:black));f.scale.set(.29,.09,.11);R.ft.push(f);R.hd.push(add(new T3.Mesh(new T3.SphereGeometry(.058,8,6),black)))}
  const head=new T3.Group();body.add(head);R.head=head;add(new T3.Mesh(new T3.SphereGeometry(.165,16,12),helm),head);const vis=add(new T3.Mesh(new T3.SphereGeometry(.15,12,8),black),head);vis.scale.set(.8,.5,.86);vis.position.set(.06,.01,0);cube(.17,.1,0,.16,.02,.2,helm,head,.12);cube(.1,-.1,0,.16,.09,.2,helm,head);
  scene.add(g);return{g,body,front,rw,fw,R,mats:{helm,c1,c2},roll:0,lean:0,pit:0,out:0,kx:null};
}
function dress(b,h,c1,c2){b.mats.helm.color.set(h);b.mats.c1.color.set(c1);b.mats.c2.color.set(c2==='#17171a'?'#26262b':c2)}
function pose(b,r,dt){
  const m=b.g,ease=k=>1-Math.exp(-dt*k),down=r.fall>0?clamp(Math.min((2-r.fall)*5,r.fall*3),0,1):0,wait=phase==='gate'||phase==='intro';
  m.position.set(r.x,0,-r.y);m.rotation.y=r.h;b.lean=lerp(b.lean,clamp(Math.atan(r.lat/9.8)*.8,-.75,.75),ease(9));m.rotation.x=-b.lean-down*1.35*(r.fs||1);
  b.pit=lerp(b.pit,r.gas&&!r.slide&&r.f>1&&r.f<13?.14:0,ease(5));b.body.rotation.z=b.pit;b.body.position.y=b.pit*.45+(wait?Math.sin(performance.now()*.09+r.i)*.004:0);
  b.roll-=r.f*dt/FRONT;b.fw.rotation.z=b.roll;b.rw.rotation.z=b.roll*(r.slide?1.6:1);b.front.rotation.y=clamp(-r.slip*.95+r.st*.12,-.75,.5);
  const off=r.slip>.16||b.lean>.45||wait&&r.f<.3;b.out=lerp(b.out,off?1:0,ease(10));const o=b.out,R=b.R,tuck=clamp((r.f-20)/9,0,1)*(1-o);
  const hip=[-.2+o*.12,1,-.05*o],nk=[.12+tuck*.14+o*.06,1.46-tuck*.12,-.1*o];limb(R.torso,hip,nk);limb(R.bib,[lerp(hip[0],nk[0],.3),lerp(hip[1],nk[1],.3),lerp(hip[2],nk[2],.3)],[lerp(hip[0],nk[0],.93),lerp(hip[1],nk[1],.93),lerp(hip[2],nk[2],.93)]);
  R.head.position.set(nk[0]+.1,nk[1]+.2,nk[2]);R.head.rotation.x=b.lean*.7;R.head.rotation.y=clamp(r.st*.3-r.slip*.35,-.6,.5);R.head.rotation.z=-b.pit;const fr=b.front.rotation.y;
  for(let i=0;i<2;i++){const z=i?-1:1;let f=[-.08,.36,.2*z];if(i)f=[lerp(f[0],.42,o),lerp(f[1],.05+Math.max(0,b.lean)*.5,o),lerp(f[2],-.55,o)]; // inside leg trails its steel shoe
   const h=[hip[0],hip[1]-.03,hip[2]+.1*z],k=joint(h,f,.46,.47,1,.3,i?-.4*o:.15);limb(R.th[i],h,k);limb(R.sh[i],k,f);R.ft[i].position.set(f[0]+.06,f[1]-.01,f[2]);
   const gx=-.18,gz=.4*z,hd=[.5+gx*Math.cos(fr)+gz*Math.sin(fr),1.09,-gx*Math.sin(fr)+gz*Math.cos(fr)],s=[nk[0],nk[1]-.04,nk[2]+.2*z],e=joint(s,hd,.32,.32,-.3,.25,z);limb(R.ua[i],s,e);limb(R.fa[i],e,hd);R.hd[i].position.set(...hd)}
}

/* ---------- Flying shale ---------- */
const DN=2400,dp=new Float32Array(DN*3).fill(-9),dv=Array.from({length:DN},()=>[0,0,0]),dg=new T3.BufferGeometry();let di=0;dg.setAttribute('position',new T3.BufferAttribute(dp,3));
const dustM=new T3.PointsMaterial({size:.3,transparent:true,opacity:.8,depthWrite:false,map:cvs(32,32,c=>{const g=c.createRadialGradient(16,16,1,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(.45,'#ffffffd0');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,32,32)})}),dust=new T3.Points(dg,dustM);dust.frustumCulled=false;scene.add(dust);
const puff=(x,y,vx,vy,up)=>{dp[di*3]=x;dp[di*3+1]=.08;dp[di*3+2]=-y;dv[di]=[vx+(Math.random()-.5)*2.6,up*(.4+Math.random()),-vy+(Math.random()-.5)*2.6];di=(di+1)%DN};
const dustStep=dt=>{for(let i=0;i<DN;i++)if(dp[i*3+1]>-5){const v=dv[i];v[1]-=9*dt;for(let k=0;k<3;k++)dp[i*3+k]+=v[k]*dt;if(dp[i*3+1]<0)dp[i*3+1]=-9}dg.attributes.position.needsUpdate=true};

/* ---------- Sound: a big single-cylinder engine for you, a pack behind ---------- */
let AC=null,crowdG,skidG,mine,pack;
function sound(){if(AC){AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  const n=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const mk=(type,f,q)=>{const s=AC.createBufferSource();s.buffer=n;s.loop=true;const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const g=AC.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(AC.destination);s.start();return g};crowdG=mk('bandpass',720,.7);skidG=mk('bandpass',1500,.5);
  const eng=det=>{const g=AC.createGain(),lp=AC.createBiquadFilter(),sh=AC.createWaveShaper(),c=new Float32Array(257);for(let i=0;i<257;i++)c[i]=Math.tanh((i/128-1)*3);sh.curve=c;lp.type='lowpass';lp.frequency.value=900;g.gain.value=0;const os=[1,.5,2.01].map((k,i)=>{const o=AC.createOscillator(),a=AC.createGain();o.type=i?'square':'sawtooth';a.gain.value=[.6,.45,.16][i];o.connect(a);a.connect(sh);o.start();return[o,k*det]});sh.connect(lp);lp.connect(g);g.connect(AC.destination);return{set(f,v,cut){const t=AC.currentTime;os.forEach(([o,k])=>o.frequency.setTargetAtTime(f*k,t,.05));lp.frequency.setTargetAtTime(cut,t,.06);g.gain.setTargetAtTime(save.snd&&!paused?v:0,t,.07)}}};mine=eng(1);pack=eng(.93)}
const beep=(f,t,v=.12,type='square')=>{if(!AC||!save.snd)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+t);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+t)};
const vol=(g,v)=>g.gain.setTargetAtTime(save.snd&&!paused?v:0,AC.currentTime,.09);
function noise(){if(!AC)return;const on=!demo&&phase!=='menu'&&phase!=='result',v=me.f,rev=me.gas?1:.45;if(!on){mine.set(40,0,300);pack.set(40,0,300);vol(crowdG,0);vol(skidG,0);return}
  const wait=phase==='gate'||phase==='intro';mine.set(wait?52+Math.sin(performance.now()*.006)*9:46+v*2.3+(me.slide&&me.gas?20:0)+(me.boost>0?8:0),wait?.05:.045+.05*rev,wait?700:500+v*34+rev*700);
  let near=0,nv=0;riders.forEach(r=>{if(r!==me){const g=1/(1+Math.hypot(r.x-me.x,r.y-me.y)*.12);if(g>near){near=g;nv=r.f}}});pack.set(wait?47:44+nv*2.35,near*.06,600+near*700);
  vol(crowdG,(K.bowl?.09:.05)+.07*clamp(me.prog/(T.LEN*LAPS),0,1)+(phase==='over'?.12:0));vol(skidG,phase==='race'?clamp(Math.abs(me.slip)*.16,0,.12)*clamp(v/12,0,1):0)}

/* ---------- Race state ---------- */
const bikes=[0,1,2,3].map(makeBike);
let phase='menu',tm=0,riders=[],clock=0,paused=false,heat=0,plan=[],tot=[0,0,0,0],me=null,gateAt=0,msgT=0,done=[],endT=0,jumped=false,demo=true,field=[],sides=[0,0],match=null,shake=0;
const key={left:0,right:0,gas:0,shut:0,slide:0};let touch=false,padAxis=0;
/* who is riding: you, then a team-mate and two rivals, or three riders from other clubs */
function draw(){
  const mineC=CLUBS[save.team],at=VENUES[save.v];
  if(!demo&&save.m===1){const host=at.team&&at!==mineC?at:null,opp=host||CLUBS[(save.team+1+Math.floor(Math.random()*(CLUBS.length-1)))%CLUBS.length],home=!host;match={home:home?mineC:opp,away:home?opp:mineC,us:mineC,them:opp};
   const a=home?[0,1]:[2,3],b=home?[2,3]:[0,1];field=[{n:'You',club:mineC,h:a[0]},{n:CREW[mineC.id][0],club:mineC,h:a[1]},{n:CREW[opp.id][0],club:opp,h:b[0]},{n:CREW[opp.id][1],club:opp,h:b[1]}]}
  else{match=null;const o=CLUBS.filter(c=>c!==mineC).sort(()=>Math.random()-.5).slice(0,3);if(demo&&at.team){const i=o.indexOf(at);if(i<0&&at!==mineC)o[0]=at}field=[{n:demo?CREW[mineC.id][0]:'You',club:mineC,h:0},...o.map((c,i)=>({n:CREW[c.id][i%2],club:c,h:i+1}))]}
  field.forEach((f,i)=>dress(bikes[i],HELM[f.h],f.club.c1,f.club.c2));
}
function grid(rot){const S=SKILLS[save.k];riders=field.map((f,i)=>{const user=i===0&&!demo,mate=match&&i===1;return rider(T,i,(i+rot)%4,{pw:user?1:(demo?.97:S.p)+(mate?.004:0)+(Math.random()-.5)*.045,react:lerp(S.react[0],S.react[1],Math.random()),line:.2+Math.random()*.2,assist:user?S.assist:0,bonus:user?S.bonus:1,n:f.n})});me=riders[0];done=[];clock=0;jumped=false;bikes.forEach(b=>b.kx=null)}
const isAI=r=>r.i>0||demo||r.fin;
const say=(a,b='',t=1.5)=>{$('msg').textContent=a;$('sub').textContent=b;msgT=t};
function hit(kind,r,v){if(kind==='fall'){for(let i=0;i<40;i++)puff(r.x,r.y,Math.cos(r.h)*r.f*.4,Math.sin(r.h)*r.f*.4,3);if(r===me&&!demo){say('Down!','Picking the bike up');beep(70,.35,.3,'sawtooth');shake=.6}}else if(r===me&&!demo&&phase==='race'&&clock-(r.hitT||-9)>.35){r.hitT=clock;beep(kind==='fence'?85:130,.12,.16,'triangle');shake=.18}}
function step(dt){
  tm+=dt;
  if(phase==='intro'&&tm>2.6){phase='gate';tm=0;gateAt=1.2+Math.random()*1.8;say('Riders ready',touch?'Tap Slide when the tapes fly':'Press up arrow when the tapes fly',9)}
  else if(phase==='gate'&&tm>gateAt){phase='race';tm=0;tapes.position.y=0;say('Go!');beep(880,.35,.16);riders.forEach(r=>{if(isAI(r))r.go=r.react;else if(jumped)r.go=.7});if(jumped)say('Too early','You touched the tapes')}
  if(phase==='race'||phase==='menu'||phase==='over'){
   clock+=dt;tapes.position.y=Math.min(1.9,tapes.position.y+dt*9);tapes.visible=clock<1.2;
   if(!demo&&me.go<0&&(key.gas||key.slide||touch&&clock>.7)){me.go=clock;if(clock<.3){me.f=3.5;me.boost=.8;say('Flying gate!')}}
   for(const r of riders){
    if(r.go<0||clock<r.go){r.st0=0;r.gas=false;continue}
    if(isAI(r))think(r,T,riders,clock,dt);else{r.st0=clamp(key.left-key.right-padAxis,-1,1);r.shut=!!key.shut;r.slide=!!key.slide&&!r.shut;r.gas=!r.shut&&!!(key.gas||key.slide||touch)}
    move(r,T,dt,hit);
    if(r.f>9&&r.slip>.2&&r.gas&&Math.random()<(low?.5:1))for(let n=0;n<(low?1:3);n++){const c=Math.cos(r.h),s=Math.sin(r.h);puff(r.x-c*.75,r.y-s*.75,-c*r.f*.28+Math.sin(r.h)*r.slip*5,-s*r.f*.28-Math.cos(r.h)*r.slip*5,3.2+r.slip*4)}
    if(!r.fin&&!demo){const lap=Math.floor(r.prog/T.LEN);if(r===me&&lap>r.lap&&lap<LAPS){say(lap===LAPS-1?'Last lap':'Lap '+(lap+1),'',1.1);if(lap===LAPS-1)beep(1320,.6,.12,'triangle')}r.lap=Math.max(lap,r.lap);
     if(r.prog>=T.LEN*LAPS){r.fin=true;r.time=clock;done.push(r);if(r===me){const p=done.length;say(['Heat winner!','Second','Third','Fourth'][p-1],PTS[p-1]+(PTS[p-1]===1?' point':' points'),4);endT=clock+4.5;phase='over'}}}}
   bump(riders,hit);if(phase==='over'&&clock>endT)results();
   if(phase==='race'&&!demo&&clock>200){me.fin=true;me.time=clock;done.push(me);endT=clock;phase='over'}
  }
  if(msgT>0&&(msgT-=dt)<=0)$('msg').textContent=$('sub').textContent='';
}
const order=()=>[...done,...riders.filter(r=>!done.includes(r)).sort((a,b)=>b.prog-a.prog)];

/* ---------- Flow ---------- */
function setVenue(i){V=VENUES[i];K=LOOK[V.id];T=track(V);build();dustM.color.set(shade(K.shale,1.3));document.documentElement.style.setProperty('--club',V.c1)}
function toMenu(){demo=true;phase='menu';paused=false;tm=0;$('menu').hidden=false;$('hud').hidden=$('res').hidden=true;setVenue(save.v);draw();grid(0);riders.forEach(r=>r.go=r.react);camP=null;drawMenu()}
function begin(){sound();store();heat=0;tot=[0,0,0,0];sides=[0,0];demo=false;draw();
  plan=save.m===0?[[save.v,Math.floor(Math.random()*4)]]:save.m===1?[0,2,1,3,0].map(g=>[save.v,g]):VENUES.map((_,i)=>[(save.v+i)%8,(i*3+1)%4]);race()}
function race(){if(VENUES[plan[heat][0]]!==V||heat===0)setVenue(plan[heat][0]);grid(plan[heat][1]);phase='intro';tm=0;tapes.position.y=0;tapes.visible=true;paused=false;$('menu').hidden=$('res').hidden=true;$('hud').hidden=false;$('pad').hidden=!touch;$('bpause').textContent='Pause';document.activeElement.blur();camP=null;
  say(match?match.home.team+' v '+match.away.team:V.name,(plan.length>1?(save.m===2?'Round ':'Heat ')+(heat+1)+' of '+plan.length+'. ':'')+'Gate '+(me.gate+1)+', '+HNAME[field[0].h]+' helmet. '+K.tip+'.',9)}
function results(){phase='result';const o=order();o.forEach((r,i)=>{tot[r.i]+=PTS[i];if(match)sides[r.i<2?0:1]+=PTS[i]});const last=heat===plan.length-1,pos=o.indexOf(me)+1,k=V.id;let rec='';
  if(!save.best[k]||me.time<save.best[k]){rec=save.best[k]?' New personal best!':'';save.best[k]=+me.time.toFixed(2);store()}
  const t=[...riders].sort((a,b)=>tot[b.i]-tot[a.i]||o.indexOf(a)-o.indexOf(b)),many=plan.length>1,place=['You won the heat','Second place','Third place','Fourth place'][pos-1];
  $('rt').textContent=match?(last?(sides[0]>sides[1]?match.us.team+' win!':sides[0]<sides[1]?match.them.team+' win':'Match drawn'):place):last&&many?(t[0]===me?'Grand Prix champion!':field[t[0].i].n+' is champion'):place;
  $('rp').textContent=(match?match.us.team+' '+sides[0]+', '+match.them.team+' '+sides[1]+'. ':'')+V.name+' in '+me.time.toFixed(2)+' s, your best is '+save.best[k].toFixed(2)+'.'+rec;
  $('rtab').innerHTML='<tr><th>Rider</th><th>Time</th><th>Points</th>'+(many?'<th>Total</th>':'')+'</tr>'+o.map((r,i)=>`<tr class="${r===me?'me':''}"><td><i style="background:${HELM[field[r.i].h]}"></i>${r.n} <small>${field[r.i].club.team}</small></td><td>${r.fin?r.time.toFixed(2):'still riding'}</td><td>${PTS[i]}</td>${many?`<td>${tot[r.i]}</td>`:''}</tr>`).join('');
  $('next').textContent=last?'Race again':save.m===2?'Next round':'Next heat';$('res').hidden=false;$('next').focus()}
$('next').onclick=()=>{if(paused){pause(false);return}if(heat===plan.length-1)begin();else{heat++;race()}};$('quit').onclick=toMenu;$('start').onclick=begin;
function pause(p){if(!['race','gate','intro'].includes(phase))return;paused=p;$('res').hidden=!p;if(p){$('rt').textContent='Paused';$('rp').textContent=V.name;$('rtab').innerHTML='';$('next').textContent='Carry on';$('next').focus();for(const k in key)key[k]=0}else document.activeElement.blur()}
$('bpause').onclick=()=>pause(!paused);
const camLab=()=>{$('bcam').textContent=['View: chase','View: stand'][save.cam]},sndLab=()=>{$('bsnd').textContent=save.snd?'Sound on':'Sound off'};
const swapCam=()=>{save.cam=1-save.cam;camP=null;camLab();store();document.activeElement.blur()},swapSnd=()=>{save.snd=1-save.snd;sndLab();store();document.activeElement.blur()};$('bcam').onclick=swapCam;$('bsnd').onclick=swapSnd;
const list=(id,a,k,fn)=>{$(id).innerHTML=a.map((t,i)=>`<button class="${save[k]===i?'on':''}" aria-pressed="${save[k]===i}">${t}</button>`).join('');[...$(id).children].forEach((b,i)=>b.onclick=()=>{save[k]=i;store();fn();$(id).children[i].focus()})};
const sw=c=>`<i style="background:linear-gradient(135deg,${c.c1} 50%,${c.c2} 50%)"></i>`;
function drawMenu(){list('venues',VENUES.map(v=>`<b>${v.name}</b><span>${v.place}, ${v.len} m</span>`),'v',toMenu);list('team',CLUBS.map(c=>sw(c)+c.team),'team',()=>{draw();drawMenu()});list('mode',MODES,'m',drawMenu);list('skill',SKILLS.map(s=>s.name),'k',drawMenu);camLab();sndLab();
  const c=CLUBS[save.team],at=VENUES[save.v];$('what').textContent=[`One heat at ${at.name} for the ${c.team} against three other clubs.`,at.team&&at!==c?`${c.team} away to the ${at.team}: five heats, two riders each.`:`${c.team} ${at===c?'at home':'at '+at.name}: five heats, two riders each.`,`Eight rounds, all eight tracks, starting at ${at.name}.`][save.m]}

/* ---------- Controls ---------- */
const MAP={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'shut',KeyS:'shut',Space:'slide',ShiftLeft:'slide',ShiftRight:'slide'};
const press=(k,v)=>{if(v&&!key[k]&&phase==='gate'&&(k==='gas'||k==='slide')&&!jumped){jumped=true;say('Too early!','Wait for the tapes',9)}key[k]=v};
addEventListener('keydown',e=>{if(phase==='menu'||phase==='result'||paused){if((e.code==='Escape'||e.code==='KeyP')&&paused)pause(false);return}const k=MAP[e.code];if(k){e.preventDefault();if(!e.repeat)press(k,1)}else if(e.repeat)return;else if(e.code==='KeyC')swapCam();else if(e.code==='KeyM')swapSnd();else if(e.code==='KeyP'||e.code==='Escape')pause(true)});
addEventListener('keyup',e=>{const k=MAP[e.code];if(k)key[k]=0});addEventListener('blur',()=>{for(const k in key)key[k]=0});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touch){touch=true;$('pad').hidden=false}},true);
document.querySelectorAll('#pad button').forEach(b=>{const k=b.dataset.k;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k,1)};b.onpointerup=b.onpointercancel=()=>{key[k]=0};b.oncontextmenu=e=>e.preventDefault()});
let was={};function gamepad(){const p=navigator.getGamepads&&[...navigator.getGamepads()].find(g=>g&&g.connected);if(!p){padAxis=0;return}const b=i=>p.buttons[i]&&p.buttons[i].value>.3,now={gas:b(7),slide:b(0)||b(5),shut:b(6),left:b(14),right:b(15),cam:b(3),st:b(9)};padAxis=Math.abs(p.axes[0])>.15?p.axes[0]:0;
  for(const k of['gas','slide','shut','left','right'])if(now[k]!==!!was[k])press(k,now[k]?1:0);if(now.cam&&!was.cam)swapCam();if(now.st&&!was.st)pause(!paused);if(now.slide&&!was.slide){if(phase==='menu')begin();else if(phase==='result'||paused)$('next').click()}was=now}

/* ---------- Camera, display, loop ---------- */
let camP=null,camL=new T3.Vector3(),camA=0;const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function camera(dt,t){const want=new T3.Vector3(),look=new T3.Vector3();
  if(phase==='menu'){const a=still?.2:Math.sin(t*.09)*.75+.15;want.set(Math.sin(a)*(V.L*.62),11,V.R+V.W+(K.bowl?3:2));look.set(Math.sin(a)*8,innerWidth<innerHeight?-2:-5,-2)}
  else if(save.cam&&phase!=='intro'){want.set(me.x*.55,13,V.R+V.W+(K.dogs?9:3.5));look.set(me.x*.9,0,-me.y*.85)}
  else{const w=T.where(me.x,me.y),tang=T.at(w.s+5,0).a,course=me.h+Math.atan2(me.l,Math.max(me.f,3)),mix=course+wrap(tang-course)*.55;if(!camP)camA=mix;camA+=wrap(mix-camA)*(1-Math.exp(-dt*5));const s=phase==='intro'&&!still?Math.max(0,1-tm/2.5):0,a=camA+PI-s*2.4,d=4.9+s*5+me.f*.06;want.set(me.x+Math.cos(a)*d,2.55+s*2+me.f*.02,-(me.y+Math.sin(a)*d));look.set(me.x+Math.cos(camA)*4*(1-s),1.05,-(me.y+Math.sin(camA)*4*(1-s)))}
  if(!camP){camP=want.clone();camL.copy(look)}const k=1-Math.exp(-dt*(phase==='menu'?3:12));camP.lerp(want,k);camL.lerp(look,k);cam.position.copy(camP);if(shake>0&&!still){shake-=dt;cam.position.y+=Math.sin(t*70)*shake*.12}cam.lookAt(camL);
  bikes.forEach((b,i)=>b.g.visible=i===0||Math.hypot(b.g.position.x-camP.x,b.g.position.z-camP.z)>1.9);
  const f=phase==='menu'?{x:0,y:0}:me;sun.target.position.set(f.x,0,-f.y);sun.position.set(f.x-38,K.night?95:62,-f.y+36)}
function hud(){
  $('lap').textContent='Lap '+clamp(Math.floor(me.prog/T.LEN)+1,1,LAPS)+'/'+LAPS;$('clock').textContent=(phase==='race'||phase==='over'?(me.fin?me.time:clock):0).toFixed(1)+' s'+(match?', '+match.us.team+' '+sides[0]+' '+match.them.team+' '+sides[1]:'');
  $('spd').textContent=Math.round(Math.hypot(me.f,me.l)*2.237)+' mph';$('bar').style.transform='scaleX('+(me.boost>0?clamp(me.boost/1.5,0,1):me.drive).toFixed(3)+')';$('bar').style.background=me.boost>0?'#ff5a1f':'';$('dl').textContent=me.boost>0?'Drive! ':'Slide to build drive';
  $('order').innerHTML=order().map((r,i)=>`<div class="${r===me?'me':''}"><b>${i+1}</b><i style="background:${HELM[field[r.i].h]}"></i>${r.n}</div>`).join('');
  const c=$('map').getContext('2d'),k=Math.min(280/(V.L+2*(V.R+V.W)),170/(2*(V.R+V.W)));c.clearRect(0,0,300,180);c.lineWidth=V.W*k;c.strokeStyle='#0f1220cc';const r=(V.R+V.W/2)*k,h=V.L/2*k;c.beginPath();c.arc(150+h,90,r,-PI/2,PI/2);c.arc(150-h,90,r,PI/2,PI*1.5);c.closePath();c.stroke();c.fillStyle='#fff';c.fillRect(149,90+V.R*k,3,V.W*k);
  [...riders].reverse().forEach(r=>{c.fillStyle=HELM[field[r.i].h];c.beginPath();c.arc(150+r.x*k,90-r.y*k,r===me?10:7,0,TAU);c.fill();if(r===me){c.lineWidth=3;c.strokeStyle='#fff';c.stroke()}})}
function scuff(){riders.forEach((r,i)=>{const b=bikes[i],x=(r.x-Math.cos(r.h)*.6+skid.ox)*skid.k,y=(skid.oy-(r.y-Math.sin(r.h)*.6))*skid.k;if(b.kx!=null&&r.f>1&&!(r.fall>0)&&Math.hypot(x-b.kx,y-b.ky)<60){const hard=r.slip>.2;skid.c.globalAlpha=hard?.2:.05;skid.c.lineWidth=hard?3.4:1.4;skid.c.beginPath();skid.c.moveTo(b.kx,b.ky);skid.c.lineTo(x,y);skid.c.stroke();skid.dirty++}b.kx=x;b.ky=y});if(skid.dirty>(low?120:40)){skid.t.needsUpdate=true;skid.dirty=0}}
let lastT=0,acc=0,frame=0,slow=0;
function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-lastT)/1000||0);lastT=now;const t=now/1000;frame++;gamepad();
  if(!low&&(slow=dt>.026?slow+1:Math.max(0,slow-2))>90){low=true;if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}sun.shadow.mapSize.set(1024,1024);fit()}
  if(!paused&&phase!=='result'){acc+=dt;while(acc>=1/120){step(1/120);acc-=1/120}riders.forEach((r,i)=>pose(bikes[i],r,dt));dustStep(dt);if(phase!=='gate'&&phase!=='intro')scuff();
   if(!still)crowd.forEach((g,i)=>g.position.y=Math.max(0,Math.sin(t*6.5+i*2.4))*(phase==='race'||phase==='over'?.14:.03));if(!$('hud').hidden&&frame%3===0)hud()}
  if(phase!=='result')camera(dt,t);if(frame%3===0)noise();gl.render(scene,cam)}
window.shaleSpeedway={step,key,press,get s(){return{phase,clock,riders,me,T,V,paused,field,match,sides,plan,heat}},gl,go(o){Object.assign(save,o)},toMenu,begin,guide:SW.guide};
toMenu();if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('900 40px "Big Shoulders Display"'),document.fonts.load('600 16px Barlow')]).then(()=>{if(phase==='menu')toMenu()}).catch(()=>{});
requestAnimationFrame(tick);
}
