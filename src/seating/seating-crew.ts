import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addBox, addCylinder } from '../forklift/forklift-rigs';
import { human, pose, type Person } from '../barrier/barrier-shift';
import { OLD_FIGURE } from '../render/person-size';
import type { AudioEngine } from '../game/audio';
import {JobSound} from '../game/job-sound';
import './seating-crew.css';
type Job='conference'|'grandstand'|'vip';
type Part='chairs'|'tier'|'rail'|'steps';
const jobs={conference:{title:'Conference Call',desc:'24 linked folding chairs · six banks',label:'CONFERENCE',color:'#28638c'},grandstand:{title:'Grandstand Build',desc:'Three tiers · seats · stairs & rails',label:'SPORTING EVENT',color:'#c23a35'},vip:{title:'The VIP Lounge',desc:'24 upholstered seats · clear centre aisle',label:'VIP SHOW',color:'#805bac'}};
type Slot={id:string;kind:Part;pos:T.Vector3;root:T.Group;ghost:T.Group};
type Moving={slot:Slot;from:T.Vector3;to:T.Vector3;t:number;duration:number};
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const smooth=(x:number)=>x*x*(3-2*x);
const geometryCache=new Map<string,T.BufferGeometry>();
function round(g:T.Object3D,d:[number,number,number],p:[number,number,number],col:string,r=.04,metal=.05){
 const key=d.join(',')+':'+r;
 let geo=geometryCache.get(key);if(!geo){geo=new RoundedBoxGeometry(...d,2,r);geometryCache.set(key,geo);}
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,roughness:.53,metalness:metal}));m.position.set(...p);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
}
function tube(g:T.Object3D,a:T.Vector3,b:T.Vector3,r=.025,col='#a6b1bb'){
 const diff=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r,r,diff.length(),8),new T.MeshStandardMaterial({color:col,metalness:.72,roughness:.4}));
 m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(v(0,1,0),diff.normalize());m.castShadow=true;m.receiveShadow=true;g.add(m);
}
function chair(col:string,kind:Job,folded=false){
 const g=new T.Group(),steel='#aeb8bc',padded=kind==='vip',tip=kind==='grandstand';
 /* Armrests a grown-up fits between; on the trolley they are swung in. */if(tip){const side=folded?.23:.312;round(g,[.58,.64,.09],[0,.69,-.25],col,.06);round(g,[.58,.10,.49],[0,.42,-.01],col,.045); for(const x of [-side,side]){tube(g,v(x,.03,-.19),v(x,.67,-.19),.035,'#313a42');round(g,[.06,.035,.36],[x,.69,-.05],'#323d45',.02);} return g;}
 if(folded){
  for(const x of [-.25,.25]){tube(g,v(x,.02,-.035),v(x,.94,-.09),.028,steel);tube(g,v(x,.02,.07),v(x,.57,.04),.023,steel);}
  round(g,[.50,.31,.065],[0,.73,-.09],col,.045);round(g,[.50,.49,.055],[0,.42,.013],col,.035);
 }else{
  for(const x of [-.25,.25]){tube(g,v(x,.025,.25),v(x,.94,-.291),.028,steel);tube(g,v(x,.025,-.21),v(x,.49,.23),.026,steel);}
  tube(g,v(-.25,.22,.12),v(.25,.22,.12),.022,steel);
  round(g,[.50,padded?.11:.055,.49],[0,.49,0],col,.045);
  const back=round(g,[.50,padded?.43:.33,padded?.12:.065],[0,.79,-.245],col,.05);back.rotation.x=-.12;
  if(padded){round(g,[.47,.29,.012],[0,.80,-.183],'#6b4e91',.015);}
 }
 return g;
}
/** Wide enough for two banks of four grown-ups, shoulder to shoulder, with .85 m between the banks. */
export const DECK_W=6.4;
export function chairBank(job:Job){const g=new T.Group();for(let n=0;n<4;n++){const c=chair(jobs[job].color,job);c.position.x=(n-1.5)*.69;c.rotation.y=Math.PI;g.add(c);}tube(g,v(-1.24,.16,.07),v(1.24,.16,.07),.017,'#9caeb6');return g;}
export function tier(row:number){const g=new T.Group(),h=.25+row*.38;round(g,[DECK_W,.12,1.32],[0,h-.06,0],'#3b454c',.02);for(let i=0;i<13;i++)addBox(g,[.015,.009,1.26],[-3+i*.5,h+.004,0],'#66727a',{shadow:false});for(const x of [-3.03,-1.01,1.01,3.03]){for(const z of [-.42,.42])tube(g,v(x,.04,z),v(x,h-.12,z),.05);tube(g,v(x,.05,.42),v(x,h-.13,-.42),.033);round(g,[.23,.045,.24],[x,.023,.42],'#a4adb1',.015);}
 addBox(g,[DECK_W-.03,.054,.035],[0,h-.015,.66],'#d9b745');return g;}
function rail(){const g=new T.Group();for(const x of [-3.12,-1.56,0,1.56,3.12])tube(g,v(x,0,0),v(x,.97,0),.036);for(const y of [.49,.97])tube(g,v(-3.12,y,0),v(3.12,y,0),.028);return g;}
export function steps(){const g=new T.Group();for(let k=0;k<6;k++){let h=.165*(k+1);round(g,[.82,h,.49],[0,h/2,k*.48],'#58636a',.015);addBox(g,[.82,.025,.035],[0,h,k*.48-.23],'#d8b749');}for(const x of [-.44,.44]){tube(g,v(x,.19,-.24),v(x,1.06,-.24),.024);tube(g,v(x,1.15,2.64),v(x,2.02,2.64),.024);tube(g,v(x,1.06,-.24),v(x,2.02,2.64),.024);}return g;}
function cart(){const g=new T.Group();round(g,[1.5,.14,1.0],[0,.20,0],'#697b85',.03,.55);for(const x of [-.6,.6]){for(const z of [-.38,.38]){addCylinder(g,.135,.09,[x,.14,z],'#202d35',{rot:[Math.PI/2,0,0]});addCylinder(g,.052,.10,[x,.14,z],'#99a7b2',{rot:[Math.PI/2,0,0]});}tube(g,v(x,.24,-.4),v(x,1.1,-.4),.04);}
 tube(g,v(-.6,1.1,-.4),v(.6,1.1,-.4),.047,'#e1b344');return g;}
function sign(text:string,w:number,h:number,bg='#142441',fg='#f3d26a'){
 const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,1024,256);ctx.fillStyle=fg;ctx.font='800 85px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,128);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
}
function floorSign(g:T.Object3D,text:string,x:number,z:number,w=1.15){const s=sign(text,w,.27,'#1b3446','#f9df85');s.rotation.x=-Math.PI/2;s.position.set(x,.024,z);g.add(s);}
/** How far either side of the middle a bank of four seats stands. On the grandstand they leave a clear .85 m aisle between the people sitting either side of it. */
export const BANK_X:Record<Job,number>={conference:1.73,vip:1.73,grandstand:1.81};
export const STEPS_X=4.03,MIDDLE_X=.35;
/** A guest's hips are this far behind the middle of the seat: the back against the backrest. */
export const GUEST_BACK=.035;
/** Top of each kind of seat. */
export const SEAT={conference:.517,vip:.545,grandstand:.47};
/** Sits a plain figure down at its full size, with the root on the floor under the chair: thighs along the seat, shins straight down, shoes flat. */
export function sitDown(p:Person,seat:number){
 const hip=(seat-.01)/OLD_FIGURE;
 for(const leg of p.legs){
  const [limb,shoe]=leg.children as T.Mesh[],shin=new T.Group(),lower=limb.clone();
  limb.position.y=-.21;limb.scale.y=.8;leg.rotation.x=-Math.PI/2;
  shin.position.y=-.42;shin.rotation.x=Math.PI/2;leg.add(shin);
  lower.scale.y=hip/.526;lower.position.y=-hip/2;shoe.position.y=.062-hip;shin.add(lower,shoe);
 }
 /* Hands in the lap, inside any armrest. */p.arms.forEach((arm,i)=>arm.rotation.set(-.68,0,i?-.35:.35));
 return (hip-.70)*OLD_FIGURE;
}
export class SeatingCrew {
 readonly root:HTMLElement;
 private host:HTMLElement;private menu:HTMLElement;private view:HTMLElement;private footer:HTMLElement;
 private scene?:T.Scene;private camera?:T.OrthographicCamera;private renderer?:T.WebGLRenderer;private observer:ResizeObserver;private abort=new AbortController();
 private job:Job='conference';private slots:Slot[]=[];private next=0;private picked=false;private move?:Moving;private complete=false;private worker=human('#d9e547','#be865f',true);
 private stock=new T.Group();private stockChairs:T.Group[]=[];private people:T.Group[]=[];private viewAngle=0;private time=0;private unlocked=false;private map?:T.Texture;private warning='';
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void){
  this.sound=new JobSound(audio);
  this.host=host;this.root=document.createElement('section');this.root.className='bc-shift se-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / SEATING CREW</small><h2 data-se-title>Choose your shift</h2></div><button data-se="exit">Home</button></header><div class="se-menu"></div><div class="bc-view se-view" hidden><div class="se-badge"><small>LIVE SITE PLAN</small><b data-se-phase>STOCK</b></div><div class="se-targets"></div><div class="se-plan"><small>FLOOR PLAN</small><div data-se-map></div><span>Centre aisle stays clear.</span></div></div><footer class="bc-footer se-footer" hidden><div><small data-se-progress aria-live="polite"></small><p data-se-instruction aria-live="polite"></p></div><div class="se-actions"><button data-se="pick">Collect</button><button data-se="undo">Undo</button><button data-se="replay">Play again</button><button data-se="menu">Shifts</button></div></footer>';
  this.menu=this.root.querySelector('.se-menu')!;this.view=this.root.querySelector('.se-view')!;this.footer=this.root.querySelector('.se-footer')!;host.append(this.root);
  try{this.unlocked=localStorage.getItem('loadout-seating-conference')==='1';}catch{}
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  this.root.addEventListener('click',e=>{const t=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!t)return;const act=t.dataset.se;if(act==='exit')return this.onExit();if(act==='menu')return this.showMenu();if(act==='replay'){this.audio.requestVoice(['gaffer.seating.'+this.job+'_start']);return this.start(this.job);}if(act==='pick')return this.pick();if(act==='undo')return this.undo();if(t.dataset.job){const job=t.dataset.job as Job;this.audio.requestVoice(['gaffer.seating.'+job+'_start']);return this.start(job);}if(t.dataset.slot)return this.fit(t.dataset.slot);},{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.onExit();}},{signal:this.abort.signal});this.showMenu();
 }
 private showMenu(){this.clearScene();this.menu.hidden=false;this.view.hidden=this.footer.hidden=true;this.root.querySelector('[data-se-title]')!.textContent='Choose your shift';this.menu.innerHTML='<div class="se-hero"><small>JOBS · NEW</small><h2>Get the audience seated.</h2><p>Unload the stock. Follow the marked floor plan. Keep the aisles clear.</p></div><div class="se-grid">'+(Object.entries(jobs) as [Job,typeof jobs.conference][]).map(([id,j],i)=>'<button data-job="'+id+'" '+(id!=='conference'&&!this.unlocked?'disabled':'')+'><span class="se-number">0'+(i+1)+'</span><span><small>'+j.label+'</small><strong>'+j.title+'</strong><span>'+j.desc+'</span></span><b>'+(id!=='conference'&&!this.unlocked?'LOCKED':'PLAY →')+'</b></button>').join('')+'</div>';}
 private start(job:Job){if(job!=='conference'&&!this.unlocked)return;this.clearScene();this.job=job;this.menu.hidden=true;this.view.hidden=this.footer.hidden=false;this.root.querySelector('[data-se-title]')!.textContent=jobs[job].title;
 this.next=0;this.picked=false;this.move=undefined;this.complete=false;this.time=0;this.viewAngle=0;this.warning='';this.slots=[];this.people=[];this.stockChairs=[];
 this.scene=new T.Scene();this.scene.background=new T.Color('#a6b5bd');this.scene.fog=new T.Fog('#a6b5bd',34,75);this.camera=new T.OrthographicCamera(-6,6,5,-5,.1,60);
 this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.view.prepend(this.renderer.domElement);
 this.scene.add(new T.HemisphereLight(0xeaf5ff,0x9b9387,2.2));const sun=new T.DirectionalLight(0xffe9ca,2.9);sun.position.set(-5,10,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:32});sun.shadow.normalBias=.02;this.scene.add(sun);
 const scene=this.scene;const ground=job==='grandstand'?'#777e73':'#999d9e';addBox(scene,[35,.14,35],[0,-.09,0],ground,{shadow:false});round(scene,[8.8,.075,8.7],[.3,-.025,-.55],job==='grandstand'?'#6c796b':'#525d6c',.025);for(let i=0;i<10;i++){addBox(scene,[.018,.006,8.4],[-3.9+i*.9,.016,-.55],'#75808a',{shadow:false});addBox(scene,[8.8,.006,.018],[.3,.017,-4.3+i*.85],'#75808a',{shadow:false});}
 addBox(scene,[8,.30,1.8],[.35,.15,-4.12],'#222b3c');addBox(scene,[7.7,.045,1.65],[.35,.32,-4.12],'#454d5e');for(const x of [-3.4,4]){addBox(scene,[.40,2.0,.44],[x,1.30,-4.65],'#202b37');for(let i=0;i<3;i++)addCylinder(scene,.14,.025,[x,.73+i*.48,-4.41],'#566573',{rot:[Math.PI/2,0,0]});}
 // A supported stage backdrop rather than a floating banner. Original game-style venue dressing.
 const backdrop=new T.Group();scene.add(backdrop);
 if(job!=='grandstand'){
  round(backdrop,[12.5,3.5,.18],[.30,1.65,-5.75],'#657685',.025);
  for(let x=-5.7;x<6.1;x+=1.2){round(backdrop,[.035,3.4,.05],[x,1.65,-5.62],'#95a3ad',.008);}
  for(const x of [-5.35,5.95]){round(backdrop,[.25,3.5,.28],[x,1.72,-5.47],'#45586a',.02);round(backdrop,[.62,.12,.6],[x,.07,-5.40],'#354758',.025);}
 }else{
  for(let i=0;i<18;i++){const x=-8+i*.94;round(backdrop,[.10,1.0,.10],[x,.5,-5.85],'#87918b',.02);for(const y of [.25,.9])tube(backdrop,v(x,y,-5.85),v(x+.94,y,-5.85),.022,'#aabbb1');}
  for(const x of [-6.8,6.8]){const tree=new T.Mesh(new T.IcosahedronGeometry(1.25,1),new T.MeshStandardMaterial({color:'#4b7659',roughness:1,flatShading:true}));tree.position.set(x,2.0,-5.7);tree.castShadow=true;backdrop.add(tree);addCylinder(backdrop,.13,1.6,[x,.8,-5.7],'#756543');}
 }
 // Pleated black stage drape, four-chord support frame and screen surround.
 for(let i=0;i<27;i++){const x=-3.25+i*.275;round(backdrop,[.30,2.25,.10],[x,1.45,-5.02],i%2?'#292f3a':'#343c49',.035);}
 for(const x of [-3.37,4.07]){for(const dx of [-.11,.11])for(const dz of [-.10,.10])tube(backdrop,v(x+dx,.32,-4.89+dz),v(x+dx,3.0,-4.89+dz),.022,'#c9d4d8');for(let y=.36;y<2.8;y+=.40)for(const dz of [-.105,.105])tube(backdrop,v(x-.11,y,-4.89+dz),v(x+.11,y+.40,-4.89+dz),.018,'#b3c3cb');}
 for(const y of [2.78,3.0])for(const z of [-4.78,-5.0])tube(backdrop,v(-3.48,y,z),v(4.18,y,z),.026,'#cad4d9');
 for(let x=-3.48;x<3.95;x+=.32)tube(backdrop,v(x,2.78,-4.78),v(x+.32,3.0,-4.78),.02,'#bac9ce');
 round(backdrop,[5.92,1.22,.12],[.35,1.92,-4.83],'#141e2d',.045);
 const board=sign(job==='grandstand'?'COCKNEY CUP':job==='vip'?'COCKNEY ENTERTAINMENT':'COCKNEY CONFERENCE',5.7,.91,'#142441','#f3d26a');board.position.set(.35,1.92,-4.755);scene.add(board);
 for(const x of [-2.65,-.65,1.35,3.15]){const m=round(backdrop,[.25,.30,.24],[x,2.63,-4.77],'#222c3a',.055);m.rotation.x=-.3;addCylinder(backdrop,.095,.035,[x,2.59,-4.625],'#75b6d8',{rot:[Math.PI/2,0,0]});}
 
 for(let x=-3.2;x<=3.9;x+=.6){round(scene,[.30,.10,.12],[x,.4,-3.32],'#caa34d',.025);}
 for(const z of [-2.7,-1.25,.20,1.65]){for(const x of [-3.8,job==='grandstand'?4.58:3.95])addBox(scene,[.06,.012,.96],[x,.025,z],'#e7c85b',{shadow:false});}floorSign(scene,'KEEP CLEAR',.35,2.85,1.55);floorSign(scene,'STOCK',-3.75,3.1,1.4);
 const rowZ=[-2.15,-.82,.51];
 const add=(id:string,kind:Part,root:T.Group,p:T.Vector3,w:number,d:number)=>{const gh=new T.Group();const plane=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color:'#d3eafa',transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide}));plane.rotation.x=-Math.PI/2;plane.position.y=.025;gh.add(plane);const edge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w,.025,d)),new T.LineBasicMaterial({color:'#ffe18b'}));gh.add(edge);gh.position.copy(p);scene.add(gh);root.visible=false;scene.add(root);this.slots.push({id,kind,pos:p,root,ghost:gh});};
 if(job==='grandstand')for(let r=0;r<3;r++)add('T'+(r+1),'tier',tier(r),v(.35,0,rowZ[r]),DECK_W,1.32);
 for(let r=0;r<3;r++)for(let c=0;c<2;c++){const id=String.fromCharCode(65+r)+(c?'R':'L');const p=v(MIDDLE_X+(c?1:-1)*BANK_X[job],job==='grandstand'?.25+r*.38:0,rowZ[r]);add(id,'chairs',chairBank(job),p,2.77,.78);floorSign(scene,id,p.x,p.z+.55,.66);}
 if(job==='grandstand'){add('ST','steps',steps(),v(STEPS_X,0,-2.15),.84,2.9);add('RA','rail',rail(),v(.35,1.0,1.15),DECK_W-.05,.12);}
 this.stock=cart();this.stock.position.set(-3.8,0,2.55);scene.add(this.stock);for(let k=0;k<6;k++){const stack=new T.Group();for(let n=0;n<4;n++){const c=chair(jobs[job].color,job,true);c.position.set((n%2-.5)*.55,.27+.035*k,(k-2.5)*.095+.03*Math.floor(n/2));c.rotation.y=Math.PI;stack.add(c);}this.stockChairs.push(stack);this.stock.add(stack);}
 this.worker=human('#d9e547','#be865f',true);this.worker.root.position.set(-2.75,0,2.7);scene.add(this.worker.root);
 this.resize();this.refresh();
 }
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h||!this.camera||!this.renderer)return;const a=w/h,portrait=a<1.05;const cam=this.camera;const theta=(portrait?.32:.57)+this.viewAngle;cam.position.set(Math.sin(theta)*13,portrait?12.8:10.8,Math.cos(theta)*13);cam.lookAt(portrait?-.15:.05,.90,-.70);cam.updateMatrixWorld();const hw=portrait?5.65:Math.max(6.1,4.7*a);Object.assign(cam,{left:-hw,right:hw,top:hw/a,bottom:-hw/a});cam.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.align();}
 private align(){if(!this.camera)return;this.root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b=>{const s=this.slots.find(s=>s.id===b.dataset.slot);if(!s)return;const p=s.pos.clone().add(v(0,.45,0)).project(this.camera!);b.style.left=(p.x*.5+.5)*100+'%';b.style.top=(.5-p.y*.5)*100+'%';});}
 private pick(){if(this.complete||this.move||this.picked)return;this.picked=true;this.warning='';this.audio.play('pickup');this.refresh();}
 private fit(id:string){if(!this.picked||this.move||this.complete)return;const s=this.slots[this.next];if(s.id!==id){this.warning='Wrong bay, mate. Follow the highlighted section of the plan.';this.audio.play('invalid');this.audio.requestVoice(['gaffer.seating.wrong_bay']);this.refresh();return;}
  const pos=this.stock.position.clone().add(v(.2,.25,-.1));s.root.visible=true;s.root.position.copy(pos);s.root.scale.setScalar(.72);this.move={slot:s,from:pos,to:s.pos,t:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?.15:1.05};this.picked=false;this.warning='';this.refresh();
 }
 private undo(){if(this.move||this.complete||!this.next)return;this.next--;const s=this.slots[this.next];s.root.visible=false;s.ghost.visible=true;this.picked=false;const count=this.slots.slice(0,this.next).filter(s=>s.kind==='chairs').length;this.stockChairs.forEach((c,i)=>c.visible=i>=count);this.audio.play('click');this.refresh();}
 private refresh(){const s=this.slots[this.next],count=this.slots.slice(0,this.next).filter(s=>s.kind==='chairs').length;
 const btn=(x:string)=>this.root.querySelector<HTMLButtonElement>('[data-se="'+x+'"]')!;
 this.root.dataset.phase=this.complete?'complete':'building';
 this.root.querySelector('[data-se-progress]')!.textContent=this.complete?'SHIFT COMPLETE · 24 / 24 SEATS':count*4+' / 24 SEATS · '+this.next+' / '+this.slots.length+' SECTIONS';
 this.root.querySelector('[data-se-phase]')!.textContent=this.complete?'DOORS OPEN':s?.kind==='tier'?'TIER PLAN':s?.kind==='chairs'?'SEATING PLAN':'FINISHING';
 this.root.querySelector('[data-se-instruction]')!.textContent=this.warning||(this.complete?'Lovely. Aisles clear, seats ready. Let the crowd in!':this.move?'Crew are moving the kit…':this.picked?'Fit '+s.id+' to the marked plan.':'Collect '+(s.kind==='chairs'?'four seats':s.kind==='tier'?'the tier module':s.kind==='rail'?'the rail module':'the stair module')+' from stock.');
 btn('pick').hidden=this.complete;btn('pick').disabled=this.picked||!!this.move;btn('pick').textContent=this.picked?'Kit selected':'Collect kit';btn('undo').hidden=this.complete||!this.next;btn('undo').disabled=!!this.move;btn('replay').hidden=!this.complete;btn('menu').hidden=!this.complete;
 const targets=this.view.querySelector('.se-targets')!;targets.innerHTML='';
 if(this.picked&&s){for(const [i,p] of this.slots.entries()){if(i<this.next||p.kind!==s.kind)continue;const b=document.createElement('button');b.className='se-pin'+(i===this.next?' active':'');b.dataset.slot=p.id;b.textContent=p.id;b.setAttribute('aria-label','Fit section '+p.id);targets.append(b);}}
 const plan=this.root.querySelector('[data-se-map]')!;
 plan.innerHTML=this.slots.map((slot,i)=>'<span class="'+(i<this.next?'done':i===this.next?'next':'')+'">'+(i<this.next?'✓ ':i===this.next?'› ':'')+slot.id+'</span>').join('');
 this.align();
 }
 private finish(){markCrew('Seating');this.complete=true;this.unlocked=true;try{localStorage.setItem('loadout-seating-conference','1');}catch{}this.audio.play('complete');this.audio.requestVoice(['gaffer.seating.'+this.job+'_complete']);for(const slot of this.slots.filter(s=>s.kind==='chairs'))for(let j=0;j<4;j++){const p=human(['#e1b66c','#779fbe','#d26b69','#769780'][this.people.length%4],['#c99063','#a87352','#deb393'][this.people.length%3]);const drop=sitDown(p,SEAT[this.job]);p.root.position.copy(slot.pos).add(v((j-1.5)*.69,drop,GUEST_BACK));p.root.rotation.y=Math.PI;this.scene!.add(p.root);p.root.visible=false;this.people.push(p.root);}}
 update(dt:number){if(!this.scene||!this.camera||!this.renderer)return;if(this.move){const m=this.move,t=Math.min(1,(m.t+=dt)/m.duration),u=smooth(t);m.slot.root.position.lerpVectors(m.from,m.to,u);m.slot.root.position.y+=Math.sin(u*Math.PI)*.7;m.slot.root.scale.setScalar(.72+.28*u);this.worker.root.position.copy(m.slot.root.position).add(v(-.65,0,.40));this.worker.root.position.y=0;pose(this.worker,t*20,true);if(t===1){m.slot.root.position.copy(m.to);m.slot.ghost.visible=false;this.next++;this.move=undefined;pose(this.worker,0);this.worker.root.position.set(-2.75,0,2.7);this.sound.land(m.slot.kind==='chairs'||m.slot.kind==='rail'?'barrier':'steeldeck',m.slot.kind==='chairs'?.5:.75);const count=this.slots.slice(0,this.next).filter(s=>s.kind==='chairs').length;this.stockChairs.forEach((c,i)=>c.visible=i>=count);if(this.next===this.slots.length)this.finish();this.refresh();}}
 if(this.complete){this.time+=dt;for(let i=0;i<this.people.length;i++)this.people[i].visible=this.time>.3+i*.05;if(this.time<3.2){this.viewAngle=-.44*smooth(Math.min(1,this.time/3.2));this.resize();}}
 this.renderer.render(this.scene,this.camera);}
 private clearScene(){if(!this.scene)return;const geos=new Set<T.BufferGeometry>(), mats=new Set<T.Material>(), texs=new Set<T.Texture>();this.scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);if('map'in m&&m.map instanceof T.Texture)texs.add(m.map);}}});for(const g of geos)if(![...geometryCache.values()].includes(g))g.dispose();for(const m of mats)m.dispose();for(const t of texs)t.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.renderer?.domElement.remove();this.scene=undefined;this.renderer=undefined;this.camera=undefined;this.view.querySelector('.se-targets')!.innerHTML='';}
 destroy(){this.sound.dispose();this.abort.abort();this.observer.disconnect();this.clearScene();for(const g of geometryCache.values())g.dispose();geometryCache.clear();this.root.remove();}
}
export async function openSeatingCrew(host:HTMLElement,audio:AudioEngine,onExit:()=>void){return new SeatingCrew(host,audio,onExit);}

