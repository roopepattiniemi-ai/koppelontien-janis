// v0.9: riistaeläimet, linnut, heinikko, kivääri + kiikarit (viewmodel ja overlayt). GLB jos löytyy, muuten varamuoto.
import * as THREE from 'three';
import { inBounds, BOUND, clampB } from '/logic/bounds.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asetaHanskat } from './hahmo.js';
import { Critter } from '/logic/wild.js';
import { metsoPyrahtaa } from '/logic/metso.js';
import { Hirvi } from '/logic/hirvi.js';
import { Lumihirvio, lumihirvioPaikka } from '/logic/lumihirvio.js';
import { Ufo, ufoAlku } from '/logic/ufo.js';
import { sarviAsetus, sarviSiementa } from '/logic/sarvet.js';
const G='/grafiikka/';const loader=new GLTFLoader();
export const missing=[];window.__puuttuvat=missing;
const vc=s=>s.traverse(o=>{if(o.isMesh){if(o.geometry.attributes.color)o.material.vertexColors=true;o.material.flatShading=true;}});
// lataa mallin ryhmään; varamuoto näkyy kunnes/jos GLB ei aukea. userData.n = nimetyt nodet
export function loadModel(path,fb,onLoad){const g=new THREE.Group();g.add(fb);g.userData.n={};
  loader.load(G+path,gl=>{vc(gl.scene);g.clear();g.add(gl.scene);gl.scene.traverse(o=>{if(o.name)g.userData.n[o.name]=o;});
    if(gl.animations&&gl.animations.length){const mixer=new THREE.AnimationMixer(gl.scene);g.userData.mixer=mixer;g.userData.clips={};for(const c of gl.animations)g.userData.clips[c.name]=mixer.clipAction(c);}
    onLoad&&onLoad(gl.scene,g);},undefined,()=>{if(!missing.includes(path))missing.push(path);});return g;}
function soitaKlippi(g,nimi){const c=g?.userData?.clips;if(!c||!c[nimi]||g.userData.klippi===nimi)return;const kerran=nimi==='kuolema'||nimi==='syo'||nimi==='karjaisu';
  for(const a of Object.values(c))a.stop();const act=c[nimi];act.reset();act.setLoop(kerran?THREE.LoopOnce:THREE.LoopRepeat,kerran?1:Infinity);act.clampWhenFinished=kerran;act.play();g.userData.klippi=nimi;}
const lam=c=>new THREE.MeshLambertMaterial({color:c});
const boxM=(w,h,d,c,y=h/2,z=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lam(c));m.position.set(0,y,z);return m;};
const fbGroup=(...ms)=>{const g=new THREE.Group();ms.forEach(m=>g.add(m));return g;};
const FB={kettu:()=>fbGroup(boxM(0.18,0.2,0.55,0xc0581c,0.3),boxM(0.12,0.12,0.15,0xc0581c,0.42,0.3)),
  peura:()=>fbGroup(boxM(0.35,0.45,1.1,0x8a6a4a,0.95),boxM(0.15,0.4,0.15,0x8a6a4a,1.25,0.5)),
  orava:()=>fbGroup(boxM(0.08,0.1,0.2,0xa0522d,0.06),boxM(0.06,0.14,0.06,0xa0522d,0.13,-0.1)),
  teeri:()=>fbGroup(boxM(0.18,0.18,0.45,0x1a1a22,0.2)),korppi:()=>fbGroup(boxM(0.15,0.15,0.5,0x111111,0.18)),
  metso:()=>fbGroup(boxM(0.28,0.32,0.7,0x2c2e33,0.32)),hirvi:()=>fbGroup(boxM(0.7,1.2,2.4,0x3e3028,1.2)),
  lumihirvio:()=>fbGroup(boxM(0.9,2.4,0.7,0xf4f7fb,1.3)),
  ufo:()=>{const g=fbGroup(boxM(6,0.5,6,0xa9b1bd,0));const k=new THREE.Mesh(new THREE.SphereGeometry(1.2,10,8),new THREE.MeshBasicMaterial({color:0xcfefff,transparent:true,opacity:0.35}));k.position.y=1.2;g.add(k);return g;},
  alien:()=>fbGroup(boxM(0.3,1.1,0.25,0x7ccb5a,0.55))};
function kaurisMalli(sarvet){const g=fbGroup(boxM(0.2,0.26,0.62,0x6d645c,0.56),boxM(0.1,0.14,0.16,0x5c554e,0.74,0.34),boxM(0.14,0.16,0.08,0xf2f0ea,0.58,-0.28));
  if(sarvet)for(const x of[-0.04,0.04]){const s=boxM(0.015,0.09,0.015,0xc4b08a,0.86,0.36);s.position.x=x;g.add(s);}return g;}
// ---------- animaatio ----------
function animQuad(n,{t,spd,kind}){if(!n)return;const run=spd>2.5,bound=kind==='kauris'&&spd>1,a=spd<0.05?0:run?(kind==='orava'?0.5:0.6):(kind==='peura'?0.25:0.3),f=run?spd*1.6:spd*5;
  const s=Math.sin(t*f),c=Math.sin(t*f+Math.PI);const L=(k,v)=>{if(n[k])n[k].rotation.x=v;};
  if(bound){L('jalka_ev',s*a);L('jalka_eo',s*a);L('jalka_tv',c*a);L('jalka_to',c*a);if(n.runko)n.runko.rotation.x=Math.abs(s)*0.12;}
  else if(run){L('jalka_ev',s*a);L('jalka_eo',Math.sin(t*f+0.2)*a);L('jalka_tv',c*a);L('jalka_to',Math.sin(t*f+Math.PI+0.2)*a);if(n.runko)n.runko.rotation.x=s*0.08;}
  else{L('jalka_ev',s*a);L('jalka_to',s*a);L('jalka_eo',c*a);L('jalka_tv',c*a);if(n.runko)n.runko.rotation.x=0;}
  if(n.paa)n.paa.rotation.x=spd<0.05?0.15*Math.sin(t*0.7):0.05*s;
  if(n.hanta)n.hanta.rotation.x=kind==='peura'&&run?0.8:kind==='kauris'&&bound?0.6:kind==='kettu'&&run?0.2:0.1*s;}
function animBird(n,{t,fly,kind,seed=0}){if(!n)return;const fv=n.siipi_v,fo=n.siipi_o;
  if(fly){const raskas=kind==='teeri'||kind==='metso',amp=raskas?0.6:0.45,hz=raskas?6:3,glide=kind==='korppi'&&Math.sin(t*0.5+seed)>0.3;const z=glide?0.1:Math.sin(t*hz*6.28+seed)*amp;
    for(const[w,sg]of[[fv,1],[fo,-1]])if(w){w.rotation.order='ZYX';w.rotation.y=-sg*Math.PI/2;w.rotation.z=sg*z;}
    for(const k of['jalka_v','jalka_o'])if(n[k])n[k].rotation.x=1.3;if(n.pyrsto)n.pyrsto.rotation.x=0;}
  else{for(const w of[fv,fo])if(w)w.rotation.set(0,0,0);for(const k of['jalka_v','jalka_o'])if(n[k])n[k].rotation.x=0.3;if(n.paa)n.paa.rotation.x=0.15*Math.max(0,Math.sin(t*1.3+seed));}}
// ---------- riista + linnut ----------
export const FLUSH={koira:15,ihminen:25};
export const COUNTS={kettu:2,peura:6,kauris:3,orava:8,teeriParvet:4,teeriParvessa:12,korppi:12,tiainen:24};
const sarviKirja={};let sarviJono=[];
loader.load(G+'mallit/elaimet/sarvet.glb',gl=>{vc(gl.scene);gl.scene.traverse(o=>{if(o.isMesh&&o.name)sarviKirja[o.name]=o;});const q=sarviJono;sarviJono=null;for(const fn of q)fn();},undefined,()=>{if(!missing.includes('mallit/elaimet/sarvet.glb'))missing.push('mallit/elaimet/sarvet.glb');});
function liitaSarvet(g,laji,seed){const n=g.userData.n||{},sv=n.sarvi_v,so=n.sarvi_o;if(!sv||!so)return;const cfg=sarviAsetus(laji,seed);const pohja=sarviKirja[cfg.pohja];if(!pohja)return;g.userData.sarvi=cfg;
  const kasaa=puoli=>{const juuri=new THREE.Group();const s=cfg.mittakaava*(puoli<0?1+cfg.epasym:1);juuri.scale.set(puoli<0?-s:s,s,s);juuri.rotation.z=puoli*cfg.kallistus;
    const base=pohja.clone();base.position.set(0,0,0);base.rotation.set(0,0,0);base.scale.set(1,1,1);juuri.add(base);
    const kohdat=pohja.userData.piikkikohdat||[];
    for(const p of cfg.piikit){const k=kohdat[p.i],pala=sarviKirja[p.pala];if(!k||!pala)continue;const t=pala.clone();const e=k.euler_xyz||[0,0,0],pos=k.p||[0,0,0];t.position.set(pos[0],pos[1],pos[2]);t.rotation.set((e[0]||0)+p.drx,e[1]||0,(e[2]||0)+p.drz);t.scale.setScalar(p.s);base.add(t);}
    return juuri;};
  sv.add(kasaa(1));so.add(kasaa(-1));}
function kunSarvet(fn){if(sarviJono)sarviJono.push(fn);else fn();}
export function setupWildlife(scene,{height,isForest,trees,rand=Math.random,play3d=()=>{},aiInterval=()=>0,tiePts=null,jahtiSeed=1,aukea=null,janikset=null}){
  const W={critters:[],birds:[],targets:[]};
  const spot=(ok,cx=0,cz=0,R=500)=>{for(let i=0;i<400;i++){const x=cx+(rand()*2-1)*R,z=cz+(rand()*2-1)*R;if(inBounds(x,z,20)&&ok(x,z))return{x,z};}return{x:cx,z:cz};};
  const add=(kind,n)=>{for(let i=0;i<n;i++){const p=spot((x,z)=>isForest(x,z)&&Math.hypot(x,z)>60),c=new Critter(kind,{...p,seed:(rand()*1e6)|0});const pukki=kind==='kauris'&&rand()<0.5;c.pukki=kind==='kauris'?pukki:kind==='peura';c.sarviSeed=sarviSiementa(jahtiSeed,(kind==='hirvi'?1:kind==='peura'?2:3)*1000+i);c.obj=loadModel('mallit/elaimet/'+(kind==='kauris'&&!pukki?'kauris_naaras':kind)+'.glb',kind==='kauris'?kaurisMalli(pukki):FB[kind](),()=>{if(kind==='kauris'&&pukki)kunSarvet(()=>liitaSarvet(c.obj,'kauris',c.sarviSeed));});scene.add(c.obj);c.tn=0;W.critters.push(c);
    if(kind!=='kettu')W.targets.push({kind,c,get alive(){return c.alive;},pos:()=>({x:c.x,y:height(c.x,c.z)+(kind==='peura'?0.9:kind==='kauris'?0.55:0.08),z:c.z}),r:kind==='peura'?0.45:kind==='kauris'?0.28:0.08,shoot:()=>c.shoot()});}};
  add('kettu',COUNTS.kettu);add('peura',COUNTS.peura);add('kauris',COUNTS.kauris);add('orava',COUNTS.orava);
  // linnut: teeriparvi koivussa, korpit kiertelevät, tiaiset (pienet varamuodot)
  const koivut=trees.filter(t=>t.model?.includes('koivu')||t.kind==='koivu');
  const perch=()=>{const t=koivut.length?koivut[(rand()*koivut.length)|0]:{x:spot(isForest).x,z:0};return{x:t.x+(rand()-.5)*2,z:t.z+(rand()-.5)*2,y:height(t.x,t.z)+5+rand()*3};};
  W.flocks=[];for(let f=0;f<COUNTS.teeriParvet;f++){let P0=perch();for(let k=0;k<30&&W.flocks.some(F=>Math.hypot(F.home.x-P0.x,F.home.z-P0.z)<300);k++)P0=perch();
  if(f%2===1){const g=spot(isForest);P0={x:g.x,z:g.z,y:height(g.x,g.z)};}// joka toinen parvi maassa / lumikiepissä
  const F={state:'istuu',t:0,target:null,home:P0,sndT:10+rand()*20,ground:f%2===1,single:rand()<0.5};W.flocks.push(F);for(let i=0;i<COUNTS.teeriParvessa;i++){const b={F,kind:'teeri',x:P0.x+(rand()-.5)*6,z:P0.z+(rand()-.5)*6,y:f%2===1?P0.y:P0.y+rand()*2,kieppi:f%2===1&&rand()<0.5,fly:false,alive:true,seed:rand()*9,vx:0,vy:0,vz:0,heading:rand()*6.28};
    b.obj=loadModel('mallit/elaimet/teeri.glb',FB.teeri());scene.add(b.obj);W.birds.push(b);}}
  W.flock=W.flocks[0];
  for(let i=0;i<COUNTS.korppi;i++){const b={kind:'korppi',cx:(rand()-.5)*800,cz:(rand()-.5)*800,R:60+rand()*80,y:35+rand()*20,ph:rand()*6.28,w:0.08+rand()*0.06,fly:true,alive:true,seed:rand()*9};b.obj=loadModel('mallit/elaimet/korppi.glb',FB.korppi());scene.add(b.obj);W.birds.push(b);}
  // tiaiset: vain ambienssiääniä ~12 koivulta, soivat kun pelaaja < 120 m
  W.tiaiset=[];for(let i=0;i<COUNTS.tiainen;i++){const t=koivut[(rand()*koivut.length)|0]||spot(isForest);W.tiaiset.push({x:t.x,z:t.z,y:height(t.x,t.z)+3,T:8+rand()*17});}
  if(typeof window!=='undefined')window.__tiainenSoitot=0;
  // metso: 2–3 metsässä, ei riistaa. Sama rand-virta molemmilla (huonesiemen).
  const nMetso=2+(rand()*2|0);
  const metsoLasku=(x,z)=>{for(let k=0;k<24;k++){const a=rand()*6.28,d=110+rand()*150,nx=clampB(x+Math.cos(a)*d),nz=clampB(z+Math.sin(a)*d);if(isForest(nx,nz))return{x:nx,z:nz,y:height(nx,nz)};}return{x:clampB(x+140),z:clampB(z),y:height(x,z)};};
  for(let i=0;i<nMetso;i++){const p=spot((x,z)=>isForest(x,z)&&Math.hypot(x,z)>70);const y=height(p.x,p.z);const b={kind:'metso',x:p.x,z:p.z,y,state:'istuu',fly:false,alive:true,seed:rand()*9,heading:rand()*6.28,sndT:12+rand()*25};
    b.obj=loadModel('mallit/elaimet/metso.glb',FB.metso());scene.add(b.obj);W.birds.push(b);}
  // hirvi: 1–2, vaeltaa ja ylittää joskus Koppelontien. Ei riistaa.
  const nHirvi=1+(rand()*2|0);W.tiePts=tiePts;
  const hirviPaikka=()=>{const pts=tiePts||[];for(let k=0;k<40&&pts.length;k++){const [ax,az]=pts[(rand()*pts.length)|0];const x=ax+(rand()-.5)*70,z=az+(rand()-.5)*70;if(inBounds(x,z,30)&&isForest(x,z))return{x,z};}return spot((x,z)=>isForest(x,z)&&Math.hypot(x,z)>80);};
  for(let i=0;i<nHirvi;i++){const p=hirviPaikka(),c=new Hirvi({...p,seed:(rand()*1e6)|0});c.pukki=true;c.sarviSeed=sarviSiementa(jahtiSeed,4000+i);c.obj=loadModel('mallit/elaimet/hirvi.glb',FB.hirvi(),()=>kunSarvet(()=>liitaSarvet(c.obj,'hirvi',c.sarviSeed)));scene.add(c.obj);c.tn=0;W.critters.push(c);
    W.targets.push({kind:'hirvi',c,get alive(){return c.alive;},pos:()=>({x:c.x,y:height(c.x,c.z)+1.35,z:c.z}),r:1.15,shoot:()=>c.shoot()});}
  const yp=lumihirvioPaikka(jahtiSeed,{isForest,inBounds,cabin:{x:0,z:0}});
  const yeti=new Lumihirvio({...yp,seed:(jahtiSeed^0x71E11)>>>0});yeti.obj=loadModel('mallit/elaimet/lumihirvio.glb',FB.lumihirvio());scene.add(yeti.obj);W.yeti=yeti;
  const ua=ufoAlku(jahtiSeed);const ufo=new Ufo({...ua,seed:jahtiSeed});ufo.obj=loadModel('mallit/elaimet/ufo.glb',FB.ufo());ufo.alien=loadModel('mallit/elaimet/alien.glb',FB.alien());ufo.alien.visible=false;scene.add(ufo.obj);scene.add(ufo.alien);
  const sadeMat=new THREE.MeshBasicMaterial({color:0xb7f3ff,transparent:true,opacity:0.28,depthWrite:false,side:THREE.DoubleSide});
  ufo.sadeKartio=new THREE.Mesh(new THREE.CylinderGeometry(0.4,3.2,1,16,1,true),sadeMat);ufo.sadeKartio.visible=false;ufo.sadeKartio.frustumCulled=false;scene.add(ufo.sadeKartio);W.ufo=ufo;
  for(const b of W.birds){if(b.kind==='metso')W.targets.push({kind:'metso',b,get alive(){return b.alive;},pos:()=>({x:b.x,y:(b.y||0)+0.4,z:b.z}),r:0.48,shoot:()=>{b.alive=false;b.fly=false;b.vy=0;b.state='kuollut';}});
    else W.targets.push({kind:b.kind,b,get alive(){return b.alive;},pos:()=>({x:b.obj.position.x,y:b.obj.position.y+0.15,z:b.obj.position.z}),r:0.2,shoot:()=>{b.alive=false;b.vy=0;}});}
  W.update=(dt,{t,player,dog,dogs,addTrack,vieras})=>{const threats=[player,dog];
    for(const c of W.critters){c._acc=(c._acc||0)+dt;if(!c.wounded&&c.kind!=='hirvi'&&c._acc<aiInterval(Math.hypot(c.x-player.x,c.z-player.z)))continue;const cdt=Math.min(c._acc,0.25);c._acc=0;const was=c.state;const uhkat=c.kind==='hirvi'?threats.concat(W.humans||[]):threats;c.update(cdt,{threats:uhkat,player,ok:(x,z)=>inBounds(x,z),vieras:!!vieras,tiePts:W.tiePts});
      if(c.kind==='hirvi'){const gy=height(c.x,c.z);if(c.speed>0.15){if(!c._askel)c._askel=play3d('sfx_hirvi_askeleet_lumi_loop',{x:c.x,y:gy+0.5,z:c.z,gain:0.55,loop:true,ref:7,max:70});else c._askel.setPos?.(c.x,gy+0.5,c.z);}else if(c._askel){try{c._askel.s.stop();}catch{}c._askel=null;}
        if((c.sndT-=cdt)<=0){c.sndT=22+rand()*36;play3d('amb_hirvi_ynahdys_1',{x:c.x,y:gy+1.4,z:c.z,gain:0.85,ref:14,max:400});}}
      if((c.state==='pakenee'&&was!=='pakenee')||c._haavaHuuto){c._haavaHuuto=false;if(c.kind==='peura')play3d('sfx_peura_pakenee_1',{x:c.x,y:height(c.x,c.z)+1,z:c.z,gain:1.2,ref:10,max:600});if(c.kind==='kauris'){const o={x:c.x,y:height(c.x,c.z)+0.7,z:c.z};if(!play3d('sfx_kauris_haukku_1',{...o,gain:0.55,ref:8,max:450}))play3d('sfx_peura_pakenee_1',{...o,gain:0.4,ref:8,max:400,rate:1.55});}if(c.kind==='kettu')play3d('sfx_kettu_haukahdus_'+(1+(rand()*2|0)),{x:c.x,y:height(c.x,c.z)+0.4,z:c.z,gain:1,ref:8,max:700});}
      if(c.kind!=='orava')while(c.tn<c.trail.length)addTrack(c.kind,c.trail[c.tn++]);
      const makuu=!!c.haavaMakuu&&c.alive;c.obj.position.set(c.x,height(c.x,c.z)+(makuu?0.02:(c.kind==='kauris'&&c.state==='pakenee'?Math.abs(Math.sin(t*11))*0.28:0)),c.z);c.obj.rotation.set(0,Math.PI/2-c.heading,makuu?1.15:(c.alive?0:Math.PI/2));animQuad(c.obj.userData.n,{t,spd:c.speed,kind:c.kind});}
    for(const q of W.tiaiset){if((q.T-=dt)>0)continue;q.T=8+rand()*17;if(Math.hypot(q.x-player.x,q.z-player.z)>250)for(let k=0;k<40;k++){const t=koivut[(rand()*koivut.length)|0];if(t&&Math.hypot(t.x-player.x,t.z-player.z)<110){q.x=t.x;q.z=t.z;q.y=height(t.x,t.z)+3;break;}}
      if(Math.hypot(q.x-player.x,q.z-player.z)<120&&play3d('amb_tiainen_'+(1+(rand()*2|0)),{x:q.x,y:q.y,z:q.z,gain:0.9,ref:6,max:120})){if(typeof window!=='undefined')window.__tiainenSoitot++;}}
    for(const F of W.flocks){const teeret=W.birds.filter(b=>b.F===F&&b.alive);F.t+=dt;
    if(teeret.length){const cx=teeret.reduce((s,b)=>s+b.x,0)/teeret.length,cz=teeret.reduce((s,b)=>s+b.z,0)/teeret.length;
      // pyrähdys: koira < 15 m tai ihminen < 25 m (ks. FLUSH); parvena tai yksitellen (viive per lintu), lentää 150–400 m uuteen puuhun
      const hum=W.humans||[player];if(F.state==='istuu'&&(hum.some(p=>p&&Math.hypot(p.x-cx,p.z-cz)<FLUSH.ihminen)||(dog&&Math.hypot(dog.x-cx,dog.z-cz)<FLUSH.koira))){F.state='lentaa';F.t=0;F.flushed=(F.flushed||0)+1;
        teeret.forEach((b,i)=>{b.delay=F.single?i*(0.4+rand()*0.9):rand()*0.3;b.sndDone=false;b.kieppi=false;});let p;for(let k=0;k<30;k++){p=perch();if(Math.hypot(p.x-cx,p.z-cz)>150&&Math.hypot(p.x-cx,p.z-cz)<400)break;}F.target=p;
        if(!F.single)play3d('sfx_teeri_pyrahdus_'+(1+(rand()*2|0)),{x:cx,y:teeret[0].y,z:cz,gain:1.6,ref:10,max:500});}
      if(F.state==='istuu'&&(F.sndT-=dt)<=0){F.sndT=20+rand()*40;play3d('amb_teeri_kuherrus_1',{x:cx,y:teeret[0].y,z:cz,gain:1,ref:20,max:1200});}}
      if(F.state==='lentaa'&&teeret.every(b=>!b.fly)&&F.t>3)F.state='istuu';}
    for(const b of W.birds){const o=b.obj;
      if(b.carried||b.held){o.visible=!b.held;if(b.carried)continue;}else o.visible=true;
      if(!b.alive){b.vy=(b.vy||0)-9.8*dt;b.y=Math.max(height(b.x??o.position.x,b.z??o.position.z),b.y+b.vy*dt);if(b.kind==='korppi'){b.x??=o.position.x;b.z??=o.position.z;}o.position.set(b.x,b.y,b.z);o.rotation.z=Math.PI/2;animBird(o.userData.n,{t,fly:false,kind:b.kind});continue;}
      if(b.kind==='korppi'){b.ph+=b.w*dt;const x=b.cx+Math.cos(b.ph)*b.R,z=b.cz+Math.sin(b.ph)*b.R;o.position.set(x,height(x,z)+b.y,z);o.rotation.set(0,-b.ph+Math.PI,0.25);animBird(o.userData.n,{t,fly:true,kind:'korppi',seed:b.seed});continue;}
      if(b.kind==='metso'){if(!vieras&&b.state!=='lentaa'){const uhkat=[player,dog,...(dogs||[]),...(W.humans||[])];if(metsoPyrahtaa(b,uhkat)){b.state='lentaa';b.fly=true;b.kohde=metsoLasku(b.x,b.z);play3d('sfx_metso_pyrahdys',{x:b.x,y:b.y+0.4,z:b.z,gain:1.3,ref:12,max:420});}else if((b.sndT-=dt)<=0){b.sndT=28+rand()*40;play3d('amb_metso_1',{x:b.x,y:b.y+0.4,z:b.z,gain:0.9,ref:16,max:500});}}
        else if(!vieras&&b.state==='lentaa'&&b.kohde){const tx=b.kohde.x,tz=b.kohde.z,dx=tx-b.x,dz=tz-b.z,d=Math.hypot(dx,dz);const ty=d>28?height(b.x,b.z)+10:b.kohde.y;b.y+=(ty-b.y)*Math.min(1,dt*2.2);if(d>1.2){const sp=Math.min(11,3+d*0.15);b.x+=dx/d*sp*dt;b.z+=dz/d*sp*dt;b.heading=Math.atan2(dx,dz);b.fly=true;}else{b.state='istuu';b.fly=false;b.x=tx;b.z=tz;b.y=b.kohde.y;b.sndT=16+rand()*20;}}
        if(vieras&&b.fly&&!b._oliLento){b._oliLento=true;play3d('sfx_metso_pyrahdys',{x:b.x,y:(b.y||0)+0.4,z:b.z,gain:1.3,ref:12,max:420});}if(!b.fly)b._oliLento=false;
        if(vieras&&b.state!=='lentaa'&&(b.sndT-=dt)<=0){b.sndT=28+rand()*40;play3d('amb_metso_1',{x:b.x,y:(b.y||0)+0.4,z:b.z,gain:0.9,ref:16,max:500});}
        b.x=clampB(b.x);b.z=clampB(b.z);o.position.set(b.x,b.y,b.z);o.rotation.set(0,b.heading||0,0);animBird(o.userData.n,{t,fly:!!b.fly,kind:'metso',seed:b.seed||0});continue;}
      if(b.kind==='teeri'){const F=b.F;if(F.state==='lentaa'&&F.target&&b.delay>0){b.delay-=dt;}else if(F.state==='lentaa'&&F.target){if(F.single&&!b.sndDone){b.sndDone=true;play3d('sfx_teeri_pyrahdus_'+(1+(rand()*2|0)),{x:b.x,y:b.y,z:b.z,gain:1.2,ref:10,max:500});}const tx=F.target.x+(b.seed-4.5),tz=F.target.z+Math.sin(b.seed)*3,ty=F.target.y+(b.seed%2);const dx=tx-b.x,dz=tz-b.z,d=Math.hypot(dx,dz);
          const cruise=height(b.x,b.z)+18,wantY=d>40?cruise:ty;b.y+=(wantY-b.y)*Math.min(1,dt*(F.t<1.5?3:1));if(d>0.5){const sp=Math.min(14,2+F.t*8);b.x+=dx/d*sp*dt;b.z+=dz/d*sp*dt;b.heading=Math.atan2(dx,dz);}
          b.fly=d>0.8;}else b.fly=false;b.x=clampB(b.x);b.z=clampB(b.z);o.position.set(b.x,b.kieppi?b.y-0.18:b.y,b.z);o.rotation.set(0,b.heading,0);animBird(o.userData.n,{t,fly:b.fly,kind:'teeri',seed:b.seed});}
      }
    const y=W.yeti;if(y){const oli=y._ed;y.update(dt,{pelaajat:W.pelaajat||[],ok:(x,z)=>inBounds(x,z),vieras:!!vieras});
      if(y._ed!==y.tila){const gy=height(y.x,y.z);if(y.tila==='karjaisu')play3d('sfx_lumihirvio_karjaisu',{x:y.x,y:gy+1.6,z:y.z,gain:1.3,ref:18,max:700});if(y.tila==='syo')play3d('sfx_lumihirvio_syo',{x:y.x,y:gy+1.2,z:y.z,gain:1.2,ref:10,max:280});if(y.tila==='kuollut'&&oli!=='kuollut')play3d('sfx_lumihirvio_kuolema',{x:y.x,y:gy+1.2,z:y.z,gain:1.1,ref:14,max:400});y._ed=y.tila;}
      if(y.tila==='rauhallinen'&&y.elossa){y.murinaT-=dt;if(y.murinaT<=0){y.murinaT=14+rand()*18;play3d('amb_lumihirvio_murina_'+(1+(rand()*2|0)),{x:y.x,y:height(y.x,y.z)+1.5,z:y.z,gain:0.8,ref:16,max:420});}}
      if(y.clip==='juoksu'&&y.speed>1){if(!y._askel)y._askel=play3d('sfx_lumihirvio_askeleet_loop',{x:y.x,y:height(y.x,y.z)+0.4,z:y.z,gain:0.7,loop:true,ref:8,max:90});else y._askel.setPos?.(y.x,height(y.x,y.z)+0.4,y.z);}else if(y._askel){try{y._askel.s.stop();}catch{}y._askel=null;}
      if(y.elossa&&y.tila!=='kuollut'){for(const k of W.koirat||[]){if(k&&Math.hypot(k.x-y.x,k.z-y.z)<20&&(y._haukku=(y._haukku||0)-dt)<=0){y._haukku=1.6+rand()*1.4;play3d('sfx_koira_haukku_'+(1+(rand()*4|0)),{x:k.x,y:height(k.x,k.z)+0.4,z:k.z,gain:0.7,ref:8,max:180});}}}
      y.obj.position.set(y.x,height(y.x,y.z),y.z);y.obj.rotation.set(0,Math.PI/2-y.heading,0);soitaKlippi(y.obj,y.clip||'idle');if(y.obj.userData.mixer)y.obj.userData.mixer.update(dt);}
    const u=W.ufo;if(u){const oli=u.vaihe;u.update(dt,{aukea,korkeus:height,janikset:janikset||[],ok:(x,z)=>inBounds(x,z,8),vieras:!!vieras});
      if(!u._hum)u._hum=play3d('sfx_ufo_humina_loop',{x:u.x,y:u.y,z:u.z,gain:0.55,loop:true,ref:25,max:500});else u._hum.setPos?.(u.x,u.y,u.z);
      if(u.vaihe==='sade'&&oli!=='sade')play3d('sfx_ufo_sade',{x:u.x,y:height(u.x,u.z)+2,z:u.z,gain:1,ref:16,max:400});
      if(u.ulkona){u.puheT=(u.puheT||3)-dt;if(u.puheT<=0){u.puheT=5+rand()*6;play3d('amb_alien_puhe_'+(1+(rand()*2|0)),{x:u.alienX,y:height(u.alienX,u.alienZ)+1,z:u.alienZ,gain:0.7,ref:8,max:80});}}
      u.obj.position.set(u.x,u.y,u.z);u.obj.rotation.y+=dt*0.15;
      const n=u.obj.userData.n||{};for(let i=1;i<=10;i++){const o=n['valo_'+i];if(!o)continue;const on=Math.sin(t*3.2+i*0.9)>0.15;o.traverse(m=>{if(!m.isMesh)return;if(!m.userData._emi){m.material=m.material.clone();m.material.emissive=new THREE.Color(0xffd45a);m.userData._emi=1;}m.material.emissiveIntensity=on?3:0.05;});}
      u.alien.visible=!!u.ulkona;if(u.ulkona){u.alien.position.set(u.alienX,height(u.alienX,u.alienZ),u.alienZ);soitaKlippi(u.alien,u.vaihe==='keiju'&&u.ajastin<5?'kavely':'kavely');if(u.alien.userData.mixer)u.alien.userData.mixer.update(dt);}
      const kartio=u.sadeKartio;if(u.vaihe==='sade'){const maa=height(u.x,u.z),pit=Math.max(2,u.y-maa);kartio.visible=true;kartio.scale.set(1,pit,1);kartio.position.set(u.x,maa+pit/2,u.z);}else kartio.visible=false;}
  };
  return W;}
// ---------- heinikko: 3 tupasmallia InstancedMeshinä, kortit ladataan erikseen ----------
export function setupGrass(scene,{height,ok,rand=Math.random,count=[2500,2000,1200]}){const out=[];const CARD=[2,1,2],H=[0.2,0.4,0.6];
  const tl=new THREE.TextureLoader();const pts=[];for(let k=0;k<3;k++){const arr=[];let n=0;while(arr.length<count[k]&&n++<count[k]*20){const x=(rand()*2-1)*(BOUND-10),z=(rand()*2-1)*(BOUND-10);if(ok(x,z))arr.push([x,z]);}pts.push(arr);}
  for(let k=0;k<3;k++){const tex=tl.load(G+'tekstuurit/heina_kortti_'+CARD[k]+'.png',undefined,undefined,()=>missing.push('tekstuurit/heina_kortti_'+CARD[k]+'.png'));tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;
    const mat=new THREE.MeshLambertMaterial({map:tex,alphaTest:0.5,side:THREE.DoubleSide,color:0xffffff});
    // varageometria: 2 ristikkäistä quadia
    const fb=(()=>{const h=H[k],a=new THREE.PlaneGeometry(h,h).translate(0,h/2,0),b=a.clone().rotateY(Math.PI/2);const g=new THREE.BufferGeometry();const pa=[...a.toNonIndexed().attributes.position.array,...b.toNonIndexed().attributes.position.array],ua=[...a.toNonIndexed().attributes.uv.array,...b.toNonIndexed().attributes.uv.array].map((v,i)=>i%2?1-v:v);g.setAttribute('position',new THREE.Float32BufferAttribute(pa,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(ua,2));g.computeVertexNormals();return g;})();
    const im=new THREE.InstancedMesh(fb,mat,pts[k].length);const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0);
    pts[k].forEach(([x,z],i)=>{const s=0.8+rand()*0.5;Q.setFromAxisAngle(Y,rand()*6.28);M.compose(new THREE.Vector3(x,height(x,z)-0.02,z),Q,new THREE.Vector3(0.7*s,s*(0.8+rand()*0.4),0.7*s));im.setMatrixAt(i,M);});
    im.computeBoundingSphere();scene.add(im);out.push(im);
    loader.load(G+'mallit/heina/heinatupas_'+(k+1)+'.glb',gl=>{let mesh=null;gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(o.isMesh&&!mesh)mesh=o;});if(!mesh)return;im.geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);im.computeBoundingSphere();},undefined,()=>missing.push('mallit/heina/heinatupas_'+(k+1)+'.glb'));}
  return out;}
// ---------- kivääri + kiikarit viewmodeliin, overlay-kuvat ----------
export function setupWeapons(vm){const W={weapon:'haulikko',bino:0,binoOn:false,bolt:0,rifleShells:3,zoom:6,sway:0};
  const rifleG=new THREE.Group();rifleG.position.set(0,-0.065,-0.195);rifleG.visible=false;vm.pivot.add(rifleG);
  const rfb=fbGroup(boxM(0.04,0.06,1.1,0x3a2a1a,-0.02,-0.15),boxM(0.035,0.035,0.33,0x111111,0.065,-0.06));rifleG.add(rfb);W.n={};
  loader.load(G+'mallit/kivaari.glb',gl=>{vc(gl.scene);gl.scene.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});rifleG.clear();rifleG.add(gl.scene);for(const k of['lukko','liipaisin','kiikaritahtain','suu','silma'])W.n[k]=gl.scene.getObjectByName(k);if(W.n.lukko)W.n.lukko.userData.z0=W.n.lukko.position.z;asetaHanskat(gl.scene);},undefined,()=>missing.push('mallit/kivaari.glb'));
  const binoG=new THREE.Group();binoG.visible=false;vm.scene.add(binoG);binoG.add(fbGroup(boxM(0.05,0.05,0.17,0x223322,0,-0.08),boxM(0.05,0.05,0.17,0x223322,0,-0.08)));binoG.children[0].children[0].position.x=-0.033;binoG.children[0].children[1].position.x=0.033;
  loader.load(G+'mallit/kiikarit.glb',gl=>{vc(gl.scene);gl.scene.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});binoG.clear();binoG.add(gl.scene);},undefined,()=>missing.push('mallit/kiikarit.glb'));
  // overlayt
  const ov=(id,src,fb)=>{const i=document.createElement('img');i.id=id;i.style.cssText='position:fixed;left:50%;top:50%;height:100vh;transform:translate(-50%,-50%);display:none;pointer-events:none;z-index:5;image-rendering:auto;box-shadow:0 0 0 100vmax #000';i.onerror=()=>{i.onerror=null;missing.push(src);i.src=fb();};i.src=G+src;document.body.appendChild(i);return i;};
  const cv=(f)=>()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,512,512);g.globalCompositeOperation='destination-out';f(g);g.globalCompositeOperation='source-over';g.strokeStyle='#000';g.lineWidth=1;g.beginPath();g.moveTo(256,30);g.lineTo(256,482);g.moveTo(30,256);g.lineTo(482,256);g.stroke();return c.toDataURL();};
  W.scopeImg=ov('ov_scope','hud/tahtain_kiikari.png',cv(g=>{g.beginPath();g.arc(256,256,220,0,7);g.fill();}));
  W.binoImg=ov('ov_bino','hud/kiikarit_naakyma.png',()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,512,512);g.globalCompositeOperation='destination-out';g.beginPath();g.arc(173,256,165,0,7);g.arc(338,256,165,0,7);g.fill();return c.toDataURL();});
  W.setWeapon=w=>{W.weapon=w;vm.gunG.visible=w==='haulikko';rifleG.visible=w==='kivaari';};
  W.toggleBino=()=>{W.binoOn=!W.binoOn;};
  W.startBolt=()=>{W.bolt=1.0;};
  W.reloadT=0;W.startReload=()=>{W.reloadT=2.2;};
  // update palauttaa kameran fov-kertoimen ja huojunnan
  W.update=(dt,{t,aim,inCar})=>{W.bino+=((W.binoOn&&!inCar?1:0)-W.bino)*Math.min(1,dt*6);
    binoG.visible=W.bino>0.02&&W.bino<0.95;binoG.position.set(0.0,-0.25*(1-W.bino)-0.0,-0.02-0.1*(1-W.bino));binoG.rotation.x=-0.6*(1-W.bino);
    vm.pivot.visible=!inCar&&W.bino<0.3;
    if(W.bolt>0){W.bolt-=dt;const p=1-W.bolt,l=W.n.lukko;let r=0,z=0;if(p<0.25)r=p/0.25;else if(p<0.5){r=1;z=(p-0.25)/0.25;}else if(p<0.75){r=1;z=1-(p-0.5)/0.25;}else r=1-(p-0.75)/0.25;if(l){l.rotation.z=1.2*r;l.position.z=(l.userData.z0||0)+0.09*z;}}
    if(W.reloadT>0){W.reloadT-=dt;vm.pivot.rotation.z+=Math.sin(Math.min(1,W.reloadT/2.2)*Math.PI)*0.5;}
    const scoped=W.weapon==='kivaari'&&vm.aim>0.9&&!inCar;W.scopeImg.style.display=scoped&&W.bino<0.5?'block':'none';W.binoImg.style.display=W.bino>0.95?'block':'none';
    if(scoped)rifleG.visible=false;else rifleG.visible=W.weapon==='kivaari';
    const sw=W.bino>0.95?1:scoped?0.4:0;W.swayX=Math.sin(t*0.9)*0.004*sw+Math.sin(t*2.3)*0.0015*sw;W.swayY=Math.sin(t*1.3+1)*0.003*sw;
    return W.bino>0.95?8:scoped?W.zoom:1;};
  return W;}
// jälkien varatekstuurit
export function trackCanvas(kind){const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.fillStyle='#7f8a9a';
  if(kind==='peura'){for(const x of[11,18]){g.beginPath();g.ellipse(x,16,3,8,x<16?0.15:-0.15,0,7);g.fill();}}
  else if(kind==='kauris'){for(const x of[14,18]){g.beginPath();g.ellipse(x,16,2,5,x<16?0.12:-0.12,0,7);g.fill();}}
  else{g.beginPath();g.ellipse(16,18,4,5,0,0,7);g.fill();for(const[x,y]of[[11,10],[21,10],[14,7],[18,7]]){g.beginPath();g.arc(x,y,1.8,0,7);g.fill();}}
  const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;return t;}
