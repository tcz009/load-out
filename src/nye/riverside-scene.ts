import {shutter} from '../render/shutter';
import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {trainingKitArt} from '../barrier/training-kit-art';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {dressSurface} from '../barrier/working-site-visuals';
import {vehicleDef} from '../game/vehicles';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {ramp as cableRamp,distro} from '../power/power-models';
import {audienceMesh} from '../render/event-scenery';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {CrewVerbs,V,all,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {ColourWave,ease} from '../render/colour-wave';
import {BankBars} from './bank-bars';
import {EYE_RADIUS,NyeFinale,WHEEL_REST,eyeShowColour,wheelPlace} from './nye-finale';
import {HANDLES,MAT_SIZE,NumberPlates,bar,box,eyeArt,flameJets,flamePattern,headset,kitArt,lightBeams,lightRig,matArt,vanRamp} from './riverside-art';
import {Track,Turnstile,VAN_BLOCKS,aroundBlocks,deckOf,groundAt,type Block} from './riverside-moves';
import {MatchMoves} from './match-moves';
import {SITE_WALK} from '../render/pedestrian-actors';
import {ALL_TASKS,CLEAR,CONSOLE,FEED_FAR,FEED_X,FEED_Z,FENCE,GROUND,LANES,PUBLIC,RAMP,RIG,STAGES,TASKS,VANS,WAIT,cablePath,homeOf,stageTasks,vanFor,vanSlot,type End,type Kit,type Point,type Stage,type Task,type Van} from './riverside-plan';
import {isOut,openTasks,stageOf,type RiversideState} from './riverside-state';
import {frameTo,watchView} from '../venues/clear-view';
/** The riverside in 3D. The saved job decides where kit belongs; this moves it
 * there in somebody's hands, and frames whatever the player is working on. */
type Pool=End|'pyro';const POOLS=['west','east','pyro'] as const;
/** Half the size of a lighting dolly on the ground. */
const DOLLY=.45;/** How far from the edge of a mat somebody kneels to roll it. */const KNEEL=.4;
/** What nobody walks through: vans with their ramps, the feet of the wheel, the supply boxes, the show desk and the fence round the light rig. */
const BODY=6.1,SOLID:readonly Block[]=[...VANS.map(v=>{const a=v.x-v.out*BODY,b=v.x+v.out*RAMP;return {x0:Math.min(a,b),x1:Math.max(a,b),z0:v.z-1.1,z1:v.z+1.1};}),...[-4.6,4.6].map(x=>({x0:x-.55,x1:x+.55,z0:-6.15,z1:-5.05})),
 ...[-FEED_FAR,-FEED_X,FEED_X,FEED_FAR].map(x=>({x0:x-.3,x1:x+.3,z0:FEED_Z-.85,z1:FEED_Z-.25})),{x0:RIG.x-RIG.fence.panels/2*FENCE.pitch,x1:RIG.x+RIG.fence.panels/2*FENCE.pitch,z0:RIG.fence.front,z1:GROUND.edge},{x0:CONSOLE.x-.8,x1:CONSOLE.x+.8,z0:CONSOLE.z-1.05,z1:CONSOLE.z+.42},/* where mats and extinguishers are put down */{x0:5,x1:7.62,z0:-4.9,z1:-3.4}];
/** The same with room for shoulders, for planning a way round. */
const ROUND:readonly Block[]=[...VAN_BLOCKS,...[/* the pile, the foot of the wheel and the supply box either side of it, as one */{x0:4.05,x1:FEED_X+.3,z0:-5.96,z1:-3.4},...SOLID.slice(VANS.length,-1).filter(b=>b.x0<4||b.x0>9)].map(b=>({x0:b.x0-.42,x1:b.x1+.42,z0:b.z0-.42,z1:b.z1+.42}))];
/** Going round one thing can lead into the next, so look again until the way is clear. */
const around=(c:readonly Point[]):Point[]=>{let way=[...c];for(let i=0;i<4;i++){const next=aroundBlocks(way,ROUND);if(next.length===way.length)break;way=next;}return way;};
const poolOf=(t:Task):Pool=>t.crew==='pyro'?'pyro':t.end;
/** Where a crew walks along behind its own waiting line. */
const AISLE:Record<Pool,number>={west:-2.1,east:-2.1,pyro:-2.35};
const PI=Math.PI,DOWN=.05,RAMP_SCALE=1.55;
type Loose={root:T.Object3D;roll?:T.Object3D;flat?:T.Object3D};
type Cable={tube:T.Mesh;coil:T.Object3D;track:Track;full:number};
type FenceRun={busy?:Actor;/** which panel is next at the stack */due?:number;panels:T.Object3D[];clips:T.Object3D[];side:number;/** middle of its gate */gate:number};
const quiet=(o:T.Object3D)=>{o.traverse(m=>{if(m instanceof T.Mesh)m.castShadow=false;});return o;};
const shade=(o:T.Object3D)=>{o.traverse(m=>{if(m instanceof T.Mesh)m.castShadow=m.receiveShadow=true;});return o;};
class CableLine extends T.Curve<T.Vector3>{constructor(private readonly track:Track){super();}override getPoint(u:number,out=V(0,0,0)){const p=this.track.at(u*this.track.length);return out.set(p.x,.032,p.z);}override getPointAt(u:number,out?:T.Vector3){return this.getPoint(u,out);}}
/** How far in front of the fence its crew walk: behind the vans, and clear of them. */
const BEHIND=1.1;

export class RiversideScene{
 readonly world=new T.Scene();private readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(42,1,.2,260);
 private readonly verbs=new CrewVerbs(()=>[],()=>{});private readonly pools:Record<Pool,Actor[]>;private readonly crews:ReturnType<typeof makeMojoCrew>[]=[];private readonly operator:Actor;
 private readonly loaded=new Set<Actor>();private readonly busy=new Map<Actor,Script>();private readonly moves:MatchMoves;
 private readonly queue:{task:Task;out:boolean}[]=[];private readonly working=new Map<string,T.Object3D>();private readonly gates=new Map<string,Turnstile>();
 private readonly loose=new Map<string,Loose>();private readonly cables=new Map<string,Cable>();private readonly fences=new Map<string,FenceRun>();
 private readonly vans=new Map<string,{rig:VehicleRig;ramp:T.Object3D;home:T.Vector3}>();
 private readonly rig=lightRig(RIG.length,RIG.lights);private readonly finale:NyeFinale;private readonly wave=new ColourWave({on:!(import.meta.env.DEV&&/[?&]wave=off/.test(globalThis.location?.search??''))});/** The rows of light bars each side of the Wheel. */private readonly bars=new BankBars(this.wave,.24-DOWN);private readonly eye=eyeArt(this.wave);private burned=9;/** how far the beams have been taken over by the wave */private follow=0;private readonly flames;private readonly beams;private readonly crowd;private readonly plates:NumberPlates;
 private readonly sun=new T.DirectionalLight(0xffe4c4,2.5);private readonly fill=new T.HemisphereLight(0xb9cdf0,0x53504d,1.75);private readonly glow=new T.PointLight(0xff8a2c,0,26,1.6);
 private state!:RiversideState;private time=0;private last=performance.now();private raf=0;private dead=false;private readonly observer:{disconnect():void};private newSize=false;
 private eyeAt=V(0,30,40);private lookAt=V(0,2,0);private framed=false;private overview=false;private look=0;private bright=0;private readonly fired:{cue:number;at:number}[]=[];
 private showAt=0;private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 static async create(host:HTMLElement,state:RiversideState,onDone:(id:string)=>void){
  const [dolly,flame,extinguisher,desk]=await Promise.all([kitArt('prolight-lighting-dolly'),kitArt('prolight-flame-unit'),kitArt('prolight-crew-extinguisher'),loadPlantArt(KIT_MODEL_URLS['foh-lighting-desk']).catch(()=>new T.Group())]);
  return new RiversideScene(host,state,onDone,{dolly,flame,extinguisher},desk);
 }
 private constructor(private readonly host:HTMLElement,state:RiversideState,private readonly onDone:(id:string)=>void,art:Readonly<Record<'dolly'|'flame'|'extinguisher',T.Object3D>>,desk:T.Group){if(import.meta.env.DEV)(window as any).__rv=this;
  const phone=matchMedia('(max-width:760px)').matches;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.12});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D riverside by the Big Wheelie');host.prepend(this.renderer.domElement);
  this.world.background=new T.Color(0x060a16);this.world.environment=yardSky(this.renderer);this.world.environmentIntensity=.22;
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;this.world.add(this.sun,this.sun.target,this.fill,this.glow);
  this.finale=new NyeFinale(phone,this.wave,this.bars);this.world.add(this.bars.mesh);this.finale.group.visible=true;this.finale.group.position.y=-DOWN;this.eye.group.position.y=-DOWN;this.world.add(this.finale.group,this.eye.group);
  this.buildGround();this.buildPublic();this.rig.root.position.set(RIG.x,0,RIG.z);this.world.add(this.rig.root);
  this.plates=new NumberPlates([...TASKS.flame.map(t=>t.label),...TASKS.dolly.map(t=>t.label)].filter((x,i,a)=>a.indexOf(x)===i));
  for(const t of [...TASKS.dolly,...TASKS.flame]){const root=art[t.kit as 'dolly'|'flame'].clone(true),h=HANDLES[t.kit as 'dolly'|'flame'],size=t.kit==='dolly'?.3:.2;
   const back=this.plates.plate(t.label,size);back.rotation.y=PI;back.position.set(0,t.kit==='dolly'?.72:.74,-h.back-.03);const nose=this.plates.plate(t.label,size);nose.position.set(0,t.kit==='dolly'?.33:.34,t.kit==='dolly'?.47:.205);root.add(back,nose);this.loose.set(t.id,{root});this.world.add(root);}
  for(const t of TASKS.mat){const m=matArt();this.loose.set(t.id,m);this.world.add(m.root);}
  const cr=cableRamp();compactPlantProp(cr,true);cr.scale.set(RAMP_SCALE,1,RAMP_SCALE);shade(cr);
  for(const t of [...TASKS.extinguisher,...TASKS.ramp]){const root=new T.Group();root.add((t.kit==='ramp'?cr:art.extinguisher).clone(true));this.loose.set(t.id,{root});this.world.add(root);}
  this.buildFences();this.buildCables();this.buildVans();
  const pair=(role:'crew'|'effects',count:1|2=2)=>{const c=makeMojoCrew(role,count);this.crews.push(c);if(role==='effects')for(const a of c.actors)a.root.children[0].add(headset());for(const a of c.actors)this.world.add(a.root);return c.actors;};
  this.pools={west:pair('crew'),east:pair('crew'),pyro:[...pair('effects'),...pair('effects')]};[this.operator]=pair('effects',1);
  const units=[...TASKS.dolly,...TASKS.flame].map(t=>this.loose.get(t.id)!.root),wide=new Set(TASKS.dolly.map(t=>this.loose.get(t.id)!.root));
  this.moves=new MatchMoves(this.verbs,Object.values(this.pools).flat(),this.loaded,{ground:groundAt,around},{units:()=>units,half:o=>wide.has(o)?DOLLY:.27,wide:a=>this.matHands.has(a),walls:SOLID});
  compactPlantProp(desk,true);const db=new T.Box3().setFromObject(desk),ds=db.getSize(V(0,0,0)),dk=ds.x?1.3/Math.max(ds.x,ds.z):1,table=new T.Group();desk.scale.setScalar(dk);desk.position.set(-(db.min.x+db.max.x)/2*dk,.76-db.min.y*dk,-(db.min.z+db.max.z)/2*dk);table.add(desk);const steel=new T.MeshStandardMaterial({color:0x2a3038,roughness:.6});box(table,steel,1.5,.05,.8,0,.73,0);for(const x of [-.66,.66])for(const z of [-.32,.32])box(table,steel,.05,.72,.05,x,.36,z);table.position.set(CONSOLE.x,0,CONSOLE.z);table.rotation.y=PI;shade(table);this.world.add(table);
  this.operator.root.position.set(CONSOLE.x,0,CONSOLE.z-.72);this.operator.root.rotation.y=0;this.operator.pose(0,false,0,.75,.84);
  this.flames=flameJets(TASKS.flame.slice().sort((a,b)=>a.x-b.x).map(t=>V(t.x,.5,t.z+.02)));this.beams=lightBeams(TASKS.dolly.map(t=>V(t.x,.75,t.z)));this.world.add(this.flames.mesh,this.beams.mesh);
  const deep=phone?3:4,across=phone?24:30,people=Array.from({length:deep*across},(_,i)=>{const row=Math.floor(i/across);return {position:V((i%across-(across-1)/2)*PUBLIC.pitch+(row%2)*.5+Math.sin(i*7.1)*.2,0,PUBLIC.front+row*PUBLIC.row+Math.cos(i*3.7)*.18),seated:false,yaw:PI};});this.crowd=audienceMesh(people,31,'default',[.88,.24]);this.world.add(this.crowd.group);
  this.sync(state);for(const p of POOLS)this.pools[p].forEach((a,i)=>this.stand(a,WAIT[p][i]));
  this.observer=watchView(host,()=>{this.newSize=true;},()=>frameTo(this.camera,host));this.resize();this.raf=requestAnimationFrame(()=>this.loop());
 }
 // ---- set ----------------------------------------------------------------
 private buildGround(){
  const pave=(w:number,d:number,x:number,z:number,tint:string,kind:'track'|'deck'='track',tile=4)=>{const m=addBox(this.world,[w,.06,d],[x,-.03,z],'#ffffff');dressSurface(m,kind,w/tile,d/tile);(m.material as T.MeshStandardMaterial).color.set(tint);m.castShadow=false;m.receiveShadow=true;return m;};
  const {edge,back,far}=GROUND;pave(124,edge-back,0,(edge+back)/2,'#a7a6a4');pave(124,40,0,far+20,'#a19f9b');
  const dark=addBox(this.world,[150,.05,26],[0,-.2,-20],'#10151f');dark.castShadow=false;
  const g=new T.Group(),stone=new T.MeshStandardMaterial({color:0x8b8378,roughness:.9}),iron=new T.MeshStandardMaterial({color:0x2b3540,metalness:.4,roughness:.5}),lamp=new T.MeshBasicMaterial({color:0xffcf8a}),railing=this.wave.light(iron.clone(),{foot:0,top:27,left:-13.4,right:13.4,gain:.3});
  box(g,stone,124,1.1,.45,0,-.42,far+.05);for(let i=0;i<40;i++){const x=-61+i*3.12;bar(g,railing,V(x,0,far+.2),V(x,1.02,far+.2),.03);if(i%3===1){bar(g,iron,V(x,0,far+.75),V(x,3.1,far+.75),.045);const o=new T.Mesh(new T.SphereGeometry(.17,14,10),lamp);o.position.set(x,3.2,far+.75);g.add(o);}}
  for(const y of [.5,1.02])bar(g,railing,V(-61,y,far+.2),V(61,y,far+.2),.024);
  compactPlantProp(g,true);shade(g);this.world.add(g);
 }
 /** Over the river: a crowd line along the water, and everybody stands behind it. */
 private buildPublic(){
  const o=new T.Object3D(),{line,barrier,barriers}=PUBLIC,at=Array.from({length:barriers},(_,i)=>{o.position.set((i-(barriers-1)/2)*barrier,0,line);o.updateMatrix();return o.matrix.clone();}),art=trainingKitArt('ped',barrier-.03);compactPlantProp(art,true);
  for(const m of art.children as T.Mesh[]){const i=new T.InstancedMesh(m.geometry,m.material as T.Material,at.length);at.forEach((x,k)=>i.setMatrixAt(k,x));i.receiveShadow=true;i.computeBoundingSphere();this.world.add(i);}
 }
 private buildFences(){
  const panel=trainingKitArt('heras',FENCE.pitch-.04),foot=trainingKitArt('foot',.7),clip=new T.MeshStandardMaterial({color:0x6d7880,metalness:.6,roughness:.4}),fixed:T.Matrix4[]=[],feet:T.Matrix4[]=[],o=new T.Object3D();
  const put=(list:T.Matrix4[],x:number,z:number,yaw:number,k=1,y=0)=>{o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.set(k,1,1);o.updateMatrix();list.push(o.matrix.clone());};
  const {z,gates,gate,pitch,mine,tower}=FENCE,reach=gate/2+pitch*mine,/** the day crew's panels, from one place to another along the back */along=(from:number,to:number)=>{const n=Math.ceil(Math.abs(to-from)/pitch-1e-6),l=(to-from)/n;for(let i=0;i<n;i++){put(fixed,from+l*(i+.5),z,0,Math.abs(l)/pitch,.075);put(feet,from+l*(i+1),z,PI/2);}};
  along(gates.west-reach,tower);along(gates.east+reach,GROUND.east);
  // Down to the river at each end. The west side starts at the front of the clock tower.
  for(const [x,from] of [[GROUND.west,-5],[GROUND.east,z]] as const){const l=(GROUND.edge-.35-from)/4;for(let i=0;i<4;i++){put(fixed,x,from+l*(i+.5),PI/2,l/pitch,.075);put(feet,x,from+l*(i+1),0);}}
  for(const t of TASKS.fence){const mid=gates[t.end],side=Math.sign(t.x-mid);for(let i=0;i<=mine;i++)if(i<mine||t.x!==gates.east-gate/2-pitch*1.5)put(feet,mid+side*(gate/2+pitch*i),z,PI/2);
   const panels=Array.from({length:mine},()=>{const p=panel.clone(true);shade(p);this.world.add(p);return p;}),clips=Array.from({length:mine},(_,i)=>box(this.world,clip,.17,.07,.09,mid+side*(gate/2+pitch*(i+1)),1.42,z+.03,.012));this.fences.set(t.id,{panels,clips,side,gate:mid});}
  // Land side of the light rig: panels along the back, one down each end to the railing.
  const {front,panels}=RIG.fence,edge=GROUND.edge-.35,deep=edge-front;for(let i=0;i<panels;i++)put(fixed,RIG.x+(i-(panels-1)/2)*pitch,front,0,1,.075);
  for(let i=0;i<=panels;i++)put(feet,RIG.x+(i-panels/2)*pitch,front,PI/2);for(const s of [-1,1]){const x=RIG.x+s*panels/2*pitch;put(fixed,x,front+deep/2,PI/2,deep/pitch,.075);put(feet,x,edge-.12,0);}
  for(const [art,list] of [[panel,fixed],[foot,feet]] as const)for(const m of art.children as T.Mesh[]){const i=new T.InstancedMesh(m.geometry,m.material as T.Material,list.length);list.forEach((x,k)=>i.setMatrixAt(k,x));i.castShadow=art===panel;i.receiveShadow=true;i.computeBoundingSphere();this.world.add(i);}
 }
 private buildCables(){
  const rubber=new T.MeshStandardMaterial({color:0x24282d,roughness:.7}),feed=distro();compactPlantProp(feed,true);shade(feed);
  for(const t of TASKS.cable){const track=new Track(cablePath(t),.45),geo=new T.TubeGeometry(new CableLine(track),90,.026,7,false),tube=new T.Mesh(geo,rubber),coil=new T.Group();tube.castShadow=tube.receiveShadow=true;
   for(let i=0;i<4;i++){const r=new T.Mesh(new T.TorusGeometry(.2-.012*i,.024,7,28),rubber);r.rotation.x=PI/2;r.position.y=(i-1.5)*.045;coil.add(r);}shade(coil);this.world.add(tube,coil);this.cables.set(t.id,{tube,coil,track,full:geo.index!.count});
   const box=feed.clone(true);box.position.set(cablePath(t)[0][0],0,FEED_Z-.55);this.world.add(box);}
 }
 private buildVans(){
  for(const v of VANS){const def=vehicleDef(v.model),rig=new VehicleRig(def,v.crew==='pyro'?{primary:'#f3f5f7',stripe:'#d8452e'}:{primary:'#f3f5f7',stripe:'#2f6fb1'}),yaw=v.out*PI/2;
   rig.root.scale.setScalar(v.scale);rig.root.rotation.y=yaw;const tail=V(def.grid[0]/2,0,def.grid[2]).multiplyScalar(v.scale).applyAxisAngle(V(0,1,0),yaw),home=V(v.x-tail.x,-GROUND_Y*v.scale,v.z-tail.z);rig.root.position.copy(home);rig.setCameraSide(-v.out);rig.setDoorOpenness(1,true);this.world.add(rig.root);
   const hide=()=>rig.fleetModel?.setVisible('TailLift',false);void rig.loadFleetModel().then(()=>{if(!this.dead){hide();rig.fleetModel?.setShadows(true,true);}}).catch(()=>{});
   const deck=deckOf(v),ramp=vanRamp(RAMP,deck,1.78);ramp.position.set(v.x+v.out*RAMP/2,deck/2-.022,v.z);ramp.rotation.z=-v.out*Math.atan2(deck,RAMP);this.world.add(ramp);this.vans.set(v.id,{rig,ramp,home});this.gates.set(v.id,new Turnstile());}
 }
 // ---- where kit rests ----------------------------------------------------
 private stand(a:Actor,p:Point){a.root.position.set(p[0],0,p[1]);a.root.rotation.y=0;this.verbs.step(a);}
 private stowed(t:Task){const v=vanFor(t),s=vanSlot(t);return {x:v.x-v.out*s.deep,z:v.z+s.across,yaw:-v.out*PI/2,y:deckOf(v)};}
 private rest(t:Task,out:boolean){
  const p=this.loose.get(t.id);
  if(p&&(t.kit==='dolly'||t.kit==='flame')){const at=out?{x:t.x,y:0,z:t.z,yaw:t.yaw}:this.stowed(t);p.root.position.set(at.x,at.y,at.z);p.root.rotation.set(0,at.yaw,0);}
  else if(p&&t.kit==='mat')this.layMat(p,t,out?1:0);
  else if(p){const h=homeOf(t);p.root.position.set(out?t.x:h[0],0,out?t.z:h[1]);p.root.rotation.set(0,out?t.yaw:0,0);}
  const c=this.cables.get(t.id);if(c)this.showCable(c,out?1:0);
  const f=this.fences.get(t.id);if(f){f.panels.forEach((_,i)=>this.restPanel(f,i,out));f.clips.forEach(x=>x.visible=out);}
 }
 private layMat(p:Loose,t:Task,u:number){const {length:l,roll:r}=MAT_SIZE,h=homeOf(t);p.flat!.visible=u>0;p.roll!.visible=u<1;p.root.rotation.set(0,0,0);if(u===0){p.root.position.set(h[0],r,h[1]);p.roll!.position.set(0,0,0);p.roll!.rotation.y=0;p.roll!.scale.setScalar(1);return;}
  const k=Math.max(.3,Math.sqrt(1-u*.92));p.root.position.set(t.x-l/2,0,t.z);p.flat!.scale.x=u;p.roll!.rotation.y=PI/2;p.roll!.scale.set(1,k,k);p.roll!.position.set(u*l,r*k,0);}
 private showCable(c:Cable,u:number){const step=42;c.tube.visible=u>.004;c.tube.geometry.setDrawRange(0,Math.floor(c.full*u/step)*step);c.coil.visible=u<.999;const p=c.track.at(0);c.coil.position.set(p.x+.55,.1,p.z);c.coil.rotation.set(0,0,0);c.coil.scale.setScalar(1);}
 private stackAt=(f:FenceRun,i:number)=>({x:f.gate+f.side*(FENCE.gate/2+FENCE.pitch*.5),z:FENCE.z+.5+.1*i});
 private slotAt=(f:FenceRun,i:number)=>({x:f.gate+f.side*(FENCE.gate/2+FENCE.pitch*(i+.5)),z:FENCE.z});
 private restPanel(f:FenceRun,i:number,out:boolean){const at=out?this.slotAt(f,i):this.stackAt(f,i);f.panels[i].position.set(at.x,out?.075:.02,at.z);f.panels[i].rotation.set(0,0,0);}
 /** Everything not in somebody's hands stands where the saved job says. */
 sync(s:RiversideState){
  const was=this.state?.stage;this.state=s;for(const t of ALL_TASKS)if(!this.working.has(t.id))this.rest(t,isOut(s,t));
  this.moves&&(this.moves.bumps=TASKS.ramp.filter(t=>isOut(s,t)).map(t=>[t.x,t.z] as Point));
  if(was!==s.stage){this.look=0;this.overview=false;const i=STAGES.findIndex(x=>x.id===s.stage),after=(id:string)=>i<0||i>=STAGES.findIndex(x=>x.id===id);this.crowd.reveal(after('clear')&&i>=0&&!after('mats-in')?1:0);if(s.stage==='show')this.showAt=this.time;
   if(!after('send'))for(const v of this.vans.values()){v.rig.root.visible=v.ramp.visible=true;v.rig.root.position.copy(v.home);}else if(i<0&&was===undefined)for(const v of this.vans.values())v.rig.root.visible=v.ramp.visible=false;}
 }
 get claimed():string[]{return [...new Set([...this.queue.map(q=>q.task.id),...this.working.keys()])];}
 get idle(){return !this.busy.size&&!this.queue.length;}
 // ---- work ---------------------------------------------------------------
 begin(task:Task,out:boolean){this.queue.push({task,out});this.working.set(task.id,this.world);}
 /** On their way back with nothing in hand: free for the next piece from wherever they are. */private readonly strolling=new Set<Actor>();/** A rolled mat across the arms. */private readonly matHands=new Set<Actor>();
 private dispatch(){
  for(let i=0;i<this.queue.length;i++){const {task,out}=this.queue[i],pool=poolOf(task),free=this.pools[pool].filter(a=>!this.busy.has(a)||this.strolling.has(a)),need=task.kit==='fence'?2:1;
   if(this.queue.slice(0,i).some(q=>poolOf(q.task)===pool)||free.length<need)continue;
   this.queue.splice(i--,1);const [fx,fz]=this.startOf(task,out),far=(a:Actor)=>Math.hypot(a.root.position.x-fx,a.root.position.z-fz),crew=(need>1?free:free.sort((a,b)=>far(a)-far(b))).slice(0,need),script=this.script(task,out,crew);crew.forEach((a,k)=>{this.strolling.delete(a);this.busy.set(a,k?(function*(){})():script);});for(const a of crew.slice(1))this.held.set(a,crew[0]);}
 }
 private startOf(t:Task,out:boolean):Point{if(t.kit!=='dolly'&&t.kit!=='flame')return out&&t.kit!=='fence'?homeOf(t):[t.x,t.z];const v=vanFor(t);return out?[v.x+v.out*(RAMP+.95),v.z]:[t.x,t.z];}
 private readonly held=new Map<Actor,Actor>();
 private *script(t:Task,out:boolean,crew:Actor[]):Script{
  const [a]=crew,pool=poolOf(t);
  // Wait in line for the van's ramp, not on it.
  const gate=t.kit==='dolly'||t.kit==='flame'?this.gates.get(vanFor(t).id)!:null,turn=gate?.ticket()??0;if(gate&&out&&!gate.open(turn)){const home=this.homeward(t,a);while(!gate.open(turn))if(home.next(yield).done)this.verbs.step(a);}
  // Out of the line first, so nobody squeezes past the others still waiting.
  yield* all(...crew.filter(c=>{const w=WAIT[pool][this.pools[pool].indexOf(c)],p=c.root.position;return Math.hypot(p.x-w[0],p.z-w[1])<.3;}).map(c=>this.moves.walk(c,[[c.root.position.x,AISLE[pool]]])));
  if(t.kit==='fence')yield* this.fenceRun(t,out,crew);
  else if(t.kit==='cable')yield* this.cableRun(t,out,a);
  else if(t.kit==='dolly'||t.kit==='flame')yield* out?this.rollOut(t,a,turn):this.rollIn(t,a,turn);
  else yield* this.carry(t,out,a);
  this.loaded.delete(a);
  if(this.working.has(t.id))this.finish(t);
  for(const c of crew){this.held.delete(c);this.strolling.add(c);this.busy.set(c,this.goHome(t,c));}
 }
 /** The piece is down: count it now, not when the crew have strolled back. */
 private finish(t:Task){this.working.delete(t.id);this.onDone(t.id);}
 private *goHome(t:Task,a:Actor):Script{yield* this.homeward(t,a);this.strolling.delete(a);}
 /** The empty-handed way back to a van from wherever this person has got to. */
 private wayBack(v:Van,a:Actor):Point[]{const {x,z}=a.root.position;if(v.id==='pyro')return z<-2.6&&x<8.8?[[x,AISLE.pyro]]:z>.3?[[x,LANES.pyro.back],...this.lanePath(v,'back',x)]:x<7.5&&z>-2.6?[[6.5,-2.35],[9.1,-2.35]]:[];return Math.abs(z-v.z)>2?[[x,LANES[v.id as keyof typeof LANES].back],...this.lanePath(v,'back',x)]:[];}
 private *homeward(t:Task,a:Actor):Script{const pool=poolOf(t),p=WAIT[pool][this.pools[pool].indexOf(a)],at=a.root.position;if(Math.hypot(at.x-p[0],at.z-p[1])<.05)return;
  const via:Point[]=t.kit==='dolly'||t.kit==='flame'||pool==='pyro'?this.wayBack(vanFor(t),a):t.kit==='fence'?[]:[[at.x,AISLE[pool]]];
  yield* this.moves.walk(a,[...via,[p[0],AISLE[pool]],p],0,2.5);}
 /** Corners between a van and the lane, avoiding its cables and the Eye. */
 private lanePath(v:Van,way:'out'|'back',_x:number):Point[]{
  if(v.id==='pyro')return way==='out'?[[9.4,-1.6],[7.3,-1.6],[7.3,LANES.pyro.out]]:[[6.5,LANES.pyro.back],[6.5,-2.35],[9.1,-2.35]];
  const lane=LANES[v.id as keyof typeof LANES],foot=v.x+v.out*(RAMP+1.05);return way==='out'?[[foot,lane.out]]:[[foot+v.out*.4,lane.back]];
 }
 private *approach(a:Actor,v:Van,z:number):Script{const foot=v.x+v.out*(RAMP+.55);yield* this.moves.walk(a,[...this.wayBack(v,a),[foot,z]]);}
 /** Where a unit turns at the foot of the ramp: a long dolly keeps closer in, so whoever has it clears the supply box. */
 private footOf(t:Task){const v=vanFor(t);return v.x+v.out*(RAMP+(t.kit==='dolly'?.7:.95));}
 private *rollOut(t:Task,a:Actor,n:number):Script{
  const v=vanFor(t),g=this.gates.get(v.id)!,kit=this.loose.get(t.id)!.root,h=HANDLES[t.kit as 'dolly'|'flame'],lane=LANES[v.id as keyof typeof LANES].out,foot=this.footOf(t);
  yield* this.approach(a,v,kit.position.z);yield* this.moves.walk(a,[this.moves.behind(kit,h)],kit.rotation.y);
  this.loaded.add(a);yield* this.moves.takeHold(a,kit,h);g.set(n,kit);const near=()=>g.crowded(n,kit.position);yield* this.moves.roll(a,kit,h,[[foot,kit.position.z]],1.75,true,false,near);
  const path=[...this.lanePath(v,'out',t.x),[t.x,lane] as Point],first=path[0];yield* this.moves.swing(a,kit,h,Math.atan2(first[0]-foot,first[1]-kit.position.z));g.done();
  yield* this.moves.roll(a,kit,h,[...path,[t.x,t.z]],2.5,false,true,near);yield* this.moves.swing(a,kit,h,t.yaw);g.set(n,null);yield* this.moves.letGo(a,kit,h);
 }
 private *rollIn(t:Task,a:Actor,n:number):Script{
  const v=vanFor(t),g=this.gates.get(v.id)!,kit=this.loose.get(t.id)!.root,h=HANDLES[t.kit as 'dolly'|'flame'],lane=LANES[v.id as keyof typeof LANES],at=this.stowed(t),foot=this.footOf(t),[bx,bz]=this.moves.behind(kit,h);
  yield* this.moves.walk(a,[...this.lanePath(v,'back',t.x).reverse(),[t.x,lane.back],[bx,bz]],kit.rotation.y,2.6);
  this.loaded.add(a);yield* this.moves.takeHold(a,kit,h);while(!g.mayJoin(n,t.x,v.x)){yield;this.moves.still(a,kit,h);}g.set(n,kit);const near=()=>g.crowded(n,kit.position);yield* this.moves.roll(a,kit,h,[[t.x,lane.out]],1.5,true,false);
  // Across the corner by the last mark, where whoever has the next unit stands ready.
  const path:Point[]=v.id==='pyro'?[...(t.x<5.8?[[5.9,lane.out] as Point]:[]),[7.3,.2],[7.3,-1.6],[9.4,-1.6]]:this.lanePath(v,'out',t.x).slice().reverse(),first=path[0],hold=path.at(-1)!;yield* this.moves.swing(a,kit,h,Math.atan2(first[0]-t.x,first[1]-lane.out)||kit.rotation.y);yield* this.moves.roll(a,kit,h,[...path.slice(0,-1),[hold[0]+Math.sign(t.x-hold[0])*.2,hold[1]]],2.6,false,true,near);
  yield* g.wait(n,()=>this.moves.still(a,kit,h));yield* this.moves.swing(a,kit,h,Math.atan2(foot-kit.position.x,at.z-kit.position.z));yield* this.moves.roll(a,kit,h,[[foot,at.z]],1.7,false,false);yield* this.moves.swing(a,kit,h,at.yaw);yield* this.moves.roll(a,kit,h,[[at.x,at.z]],1.7);
  g.set(n,null);yield* this.moves.letGo(a,kit,h);kit.position.y=at.y;kit.rotation.x=0;this.loaded.delete(a);this.finish(t);yield* this.moves.walk(a,[[foot,at.z]],null,2.2);g.done();
 }
 private *carry(t:Task,out:boolean,a:Actor):Script{
  const p=this.loose.get(t.id)!,home=homeOf(t),mat=t.kit==='mat',{length:l,roll:r}=MAT_SIZE,h=mat?.98:t.kit==='ramp'?.8:.62,turn=t.kit==='ramp'?PI/2:mat?PI:0,pyro=t.crew==='pyro',side=mat?1.35:-.9,lane=(x:number):Point[]=>pyro?[[7.3,-2],[7.3,side],[x,side]]:[],pile=t.kit+t.end;
  const spot:Point=mat?[t.x-l/2,t.z]:[t.x,t.z],stand=(x:number,z:number,yaw:number):Point=>[x-Math.sin(yaw)*KNEEL,z-Math.cos(yaw)*KNEEL];
  // Face the river side of the piece at its home, and set down walking forwards.
  const face=mat?PI/2:pyro?0:home[0]>t.x?-PI/2:PI/2,at:Point=out?home:spot,to:Point=out?spot:home,from=out?PI:face,away=out?face:PI;
  if(!out&&mat){const end=t.x+l/2+KNEEL;yield* this.moves.walk(a,[...lane(end)]);while(this.rolledUpBy(t)){yield;this.verbs.step(a);}yield* this.moves.walk(a,[[end,t.z]],-PI/2);yield* this.unroll(a,p,t,1,0);p.flat!.visible=false;p.root.rotation.set(0,0,0);p.root.position.set(spot[0],r,spot[1]);p.roll!.position.set(0,0,0);p.roll!.scale.setScalar(1);p.roll!.rotation.y=0;p.root.rotation.y=PI/2;}
  else{if(out)yield* this.atPile(pile,a,()=>this.verbs.step(a));yield* this.moves.walk(a,[...(out?[...this.wayBack(vanFor(t),a),[at[0],AISLE[poolOf(t)]] as Point]:lane(at[0])),stand(at[0],at[1],from)],from);}
  this.loaded.add(a);if(mat)this.matHands.add(a);yield* this.moves.pickUp(a,p.root,h,turn);const hold=()=>this.moves.carryStep(a,p.root,h,turn),end=stand(to[0],to[1],away),way=lane(out?end[0]:a.root.position.x);
  if(out){if(way.length)yield* this.moves.walk(a,[way[0]],null,SITE_WALK,hold);this.piles.delete(pile);if(mat){yield* this.moves.walk(a,[...way.slice(1)],null,SITE_WALK,hold);while(this.rollingOut(t)){yield;hold();}yield* this.moves.walk(a,[end],null,SITE_WALK,hold);}else yield* this.moves.walk(a,[...way.slice(1),end],null,SITE_WALK,hold);}
  else{if(way.length)yield* this.moves.walk(a,[way[2],[Math.min(5.4,way[2][0]),side]],null,SITE_WALK,hold);yield* this.atPile(pile,a,hold);yield* this.moves.walk(a,[...way.slice(0,2).reverse(),end],null,SITE_WALK,hold);}
  yield* this.moves.turn(a,away,hold);
  yield* this.moves.setDown(a,p.root,V(to[0],mat?r:0,to[1]),mat?(out?PI*1.5:0):out?t.yaw:0);this.loaded.delete(a);this.matHands.delete(a);if(!out)this.piles.delete(pile);
  if(mat&&out){this.layMat(p,t,.002);yield* this.unroll(a,p,t,0,1);}
  if(!out)this.rest(t,false);
 }
 /** One at a time where the kit is piled up. */private readonly piles=new Map<string,Actor>();
 private *atPile(pile:string,a:Actor,idle:()=>void):Script{while(this.piles.has(pile)){yield;idle();}this.piles.set(pile,a);}
 /** The next mat along is nearly rolled up, or lies there in a roll, right where this end is. */
 private rolledUpBy(t:Task){const n=TASKS.mat[TASKS.mat.indexOf(t)+1],m=n&&this.loose.get(n.id);return !!m&&this.working.has(n.id)&&m.root.position.y<.5&&m.root.position.z>1.5&&(m.flat!.visible?m.roll!.position.x<MAT_SIZE.length*.6:true);}
 /** The mat before is being rolled out towards this one's end. */
 private rollingOut(t:Task){const n=TASKS.mat[TASKS.mat.indexOf(t)-1];return !!n&&this.working.has(n.id)&&this.loose.get(n.id)!.flat!.visible;}
 private *unroll(a:Actor,p:Loose,t:Task,from:number,to:number):Script{const l=MAT_SIZE.length,dir=to>from?1:-1;let far=0;
  // On their knees at a walk, waiting for anybody still at the end of it.
  while(far<l){const dt=yield,on=Math.min(l,far+1.5*dt*Math.min(1,.3+far*1.5,.3+(l-far)*1.5)),x0=t.x-l/2,at=x0+lerp(from,to,on/l)*l-dir*KNEEL;if(!this.moves.free(a,at,t.z)){this.verbs.step(a,.95,1,.3);continue;}far=on;const k=Math.max(.002,lerp(from,to,far/l));a.root.rotation.y=spin(a.root.rotation.y,dir*PI/2,Math.min(1,dt*9));this.layMat(p,t,k);const x=t.x-l/2+k*l;a.root.position.set(x-dir*KNEEL,0,t.z);const y=.16*Math.max(.3,Math.sqrt(1-k*.92))+.09;this.verbs.step(a,.95,1,.3,this.verbs.wrists(a,[V(x-dir*.1,y,t.z-.2),V(x-dir*.1,y,t.z+.2)]));}yield* tween(.25,u=>this.verbs.step(a,.95*(1-u),1-u,.6));}
 private *cableRun(t:Task,out:boolean,a:Actor):Script{
  const c=this.cables.get(t.id)!,L=c.track.length,p0=c.track.at(0),p1=c.track.at(L),on=Math.sign(p1.x-p0.x);
  const hold=(k:number)=>{const f=a.root.rotation.y;c.coil.visible=true;c.coil.scale.setScalar(k);c.coil.position.set(a.root.position.x+Math.sin(f)*.36,.92,a.root.position.z+Math.cos(f)*.36);c.coil.rotation.set(0,0,0);const y=f,s=V(Math.cos(y)*.17,0,-Math.sin(y)*.17);this.verbs.step(a,0,1,.9,this.verbs.wrists(a,[c.coil.position.clone().sub(s),c.coil.position.clone().add(s)]));};
  const lay=(u:number)=>{c.tube.visible=u>.004;c.tube.geometry.setDrawRange(0,Math.floor(c.full*u/42)*42);};
  if(out){yield* this.moves.walk(a,[[p0.x,AISLE[t.end]],[p0.x,p0.z]],p0.yaw);yield* this.moves.pickUp(a,c.coil,.92);yield* this.along(a,c.track,0,1,u=>{lay(u);hold(1-.55*u);});c.coil.visible=false;lay(1);yield* this.verbs.work(a,()=>V(p1.x+Math.sin(p1.yaw)*.4,.25,p1.z),.5,{crouch:.7});}
  else{yield* this.moves.walk(a,[[p1.x-on*2,LANES['west-lights'].out],[p1.x,p1.z]],p1.yaw+PI);yield* this.verbs.work(a,()=>V(p1.x-on*.4,.12,p1.z),.4,{crouch:.8});yield* this.along(a,c.track,1,0,u=>{lay(u);hold(1-.55*u);});lay(0);yield* this.moves.setDown(a,c.coil,V(p0.x+.55,.1,p0.z),0);this.showCable(c,0);}
 }
 private *along(a:Actor,track:Track,from:number,to:number,each:(u:number)=>void):Script{const L=track.length,back=to<from;let far=0;while(far<L){const dt=yield,on=Math.min(L,far+SITE_WALK*dt*Math.min(1,.4+far*2)),u=lerp(from,to,on/L),q=track.at(u*L);if(this.moves.free(a,q.x,q.z)){far=on;a.root.position.set(q.x,0,q.z);a.root.rotation.y=spin(a.root.rotation.y,q.yaw+(back?PI:0),Math.min(1,dt*9));}each(lerp(from,to,far/L));}}
 private *fenceRun(t:Task,out:boolean,crew:Actor[]):Script{
  const f=this.fences.get(t.id)!,on=.42,by=out?-1:1,face=(s:number)=>s*PI/2;
  const grip=(a:Actor,p:T.Object3D,reach:number,crouch=0)=>{const y=a.root.rotation.y,fx=Math.sin(y),z=p.position.z+.045;this.verbs.step(a,crouch,reach,1,this.verbs.wrists(a,[V(a.root.position.x+fx*.3,1.02+p.position.y-crouch*.2,z),V(a.root.position.x-fx*.12,1.02+p.position.y-crouch*.2,z)]));};
  const one=(a:Actor,i:number,delay:number)=>function*(this:RiversideScene):Script{
   yield* wait(delay);const p=f.panels[i],s=this.stackAt(f,i),q=this.slotAt(f,i),from=out?s:q,to=out?q:s,yaw=face(out?f.side:-f.side),lane=FENCE.z+BEHIND;
   // One pair of hands at the stack at a time.
   const stack=function*(idle:()=>void):Script{while(f.busy&&f.busy!==a||f.due!==i){yield;idle();}f.busy=a;};if(out)yield* stack(()=>this.verbs.step(a));
   yield* this.moves.walk(a,[[from.x,lane],[from.x,from.z+on]],yaw);this.loaded.add(a);yield* tween(.25,u=>grip(a,p,u));const low=p.position.y;yield* tween(.25,u=>{p.position.y=lerp(low,.16,u);grip(a,p,1);});
   const bring=()=>{a.root.rotation.y=yaw;p.position.set(a.root.position.x,.16,a.root.position.z-on);grip(a,p,1);},half:Point=[out?lerp(from.x,to.x,.5):i?to.x+f.side*1.9:to.x,(from.z+to.z)/2+on];
   yield* this.moves.walk(a,[half],null,1.75,bring);if(out){f.busy=undefined;f.due=i+by;}else yield* stack(bring);yield* this.moves.walk(a,[[to.x,to.z+on]],null,1.75,bring);
   const end=out?.075:.02;yield* tween(.3,u=>{p.position.set(to.x,lerp(.16,end,u),to.z);grip(a,p,1);});yield* tween(.2,u=>grip(a,p,1-u));this.loaded.delete(a);this.restPanel(f,i,out);if(!out){yield* this.moves.walk(a,[[to.x-f.side*(.6+.6*crew.indexOf(a)),lane]]);f.busy=undefined;f.due=i+by;}
  }.call(this);
  const clip=(a:Actor,i:number)=>function*(this:RiversideScene):Script{const x=f.gate+f.side*(FENCE.gate/2+FENCE.pitch*(i+1)),z=FENCE.z;yield* this.moves.walk(a,[[x,z+BEHIND],[x,z+.52]],PI,2);yield* this.verbs.work(a,()=>V(x,1.42,z+.1),.6,{crouch:0,spread:.07,turn:.05});f.clips[i].visible=out;}.call(this);
  f.due=out?FENCE.mine-1:0;const [a,b]=crew,seq=function*(...g:Script[]):Script{for(const s of g)yield* s;};
  if(out){yield* all(seq(one(a,2,0),one(a,0,0)),one(b,1,1.3));yield* all(clip(a,2),seq(clip(b,1),clip(b,0)));}
  else{yield* all(clip(a,2),seq(clip(b,1),clip(b,0)));yield* all(seq(one(a,0,0),one(a,2,.6)),one(b,1,1.1));}
 }
 /** Every crew walks back from the line to its safe place, or returns to work. */
 async clearCrews(clear:boolean){for(const pool of POOLS)this.pools[pool].forEach((a,i)=>{if(this.busy.has(a)&&!this.strolling.has(a))return;this.strolling.delete(a);const to=(clear?CLEAR:WAIT)[pool][i];this.busy.set(a,this.moves.walk(a,pool==='pyro'?clear?[[a.root.position.x,AISLE.pyro],[9.3,AISLE.pyro],[9.3,-6.1],[to[0],-6.1],to]:[[a.root.position.x,-6.1],[9.3,-6.1],[9.3,AISLE.pyro],[to[0],AISLE.pyro],to]:[[a.root.position.x,AISLE[pool]],[to[0],AISLE[pool]],to],0));});}
 radioCheck(){for(const a of this.pools.pyro){if(this.busy.has(a))continue;const verbs=this.verbs;this.busy.set(a,(function*():Script{const ear=():T.Vector3[]=>[V(-.15,1.0,.2),V(.17,1.5,.1)];yield* tween(.3,u=>verbs.step(a,0,u,.9,ear()));yield* wait(1.2);yield* tween(.3,u=>verbs.step(a,0,1-u,.9,ear()));})());}}
 fire(cue:number){this.fired.push({cue,at:this.time});}
 async sendVans(){
  const run=function*(this:RiversideScene):Script{
   yield* tween(.9,u=>{for(const v of VANS){const r=this.vans.get(v.id)!,deck=deckOf(v);r.ramp.rotation.z=-v.out*Math.atan2(deck,RAMP)*(1-u);r.ramp.position.set(v.x+v.out*RAMP*(.5-u),lerp(deck/2-.022,deck-.03,u),v.z);r.rig.setDoorOpenness(1-u);}});for(const r of this.vans.values()){r.ramp.visible=false;r.rig.setDoorOpenness(0,true);}
   yield* wait(.3);for(const r of this.vans.values())r.rig.setDriving(true);yield* tween(3.4,u=>{for(const v of VANS)this.vans.get(v.id)!.rig.root.position.x=this.vans.get(v.id)!.home.x-v.out*48*u*u;},false);for(const r of this.vans.values()){r.rig.setDriving(false);r.rig.root.visible=false;}
  }.call(this);
  await new Promise<void>(done=>{this.leaving={script:run,done};});
 }
 private leaving?:{script:Script;done:()=>void};
 // ---- picture ------------------------------------------------------------
 setOverview(on:boolean){this.overview=on;this.look=0;}
 orbit(by:number){this.look=T.MathUtils.clamp(this.look+by,-.75,.75);}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);frameTo(this.camera,this.host);this.renderer.setSize(w,h,false);this.framed=false;}
 private frame():{pts:T.Vector3[];dir:T.Vector3;fill:number}{
  const stage=stageOf(this.state),look:Stage['look']=this.overview?'river':stage?.look??'river',pts:T.Vector3[]=[],add=(x:number,z:number,h=1.6,r=.7)=>{for(const y of [0,h])pts.push(V(x-r,y,z),V(x+r,y,z));};
  if(stage&&!this.overview&&/clear|safe/.test(stage.id)){
   // The crew at the van while they are on the radio, then the empty line.
   if(stage.id==='clear'&&this.state.cue<2){for(const a of this.pools.pyro)add(a.root.position.x,a.root.position.z,2,.5);return {pts,dir:V(-.45,.34,1),fill:.8};}
   add(-7.6,2.7,3);add(7.6,2.7,3);return {pts,dir:V(this.camera.aspect<1.2?.8:.2,.4,1),fill:.9};
  }
  if(stage?.called&&!this.overview){pts.push(V(-8.4,0,3),V(8.4,0,3),V(0,13,0));return {pts,dir:V(.08,.12,1),fill:.95};}
  if(look==='show'){const near=stage?.id==='show'?PUBLIC.front:20;/* down to the crowd line once they are in */pts.push(V(-13,1,0),V(13,1,0),V(0,28.5,0),V(-9,0,near),V(9,0,near));return {pts,dir:V(.1,.2,1),fill:.95};}
  if(look==='river'){add(-20,2.7,2);add(27,2.7,2);add(-15,-5,2);add(32,-5,2);/* upright, from along the bank, which brings the whole length of it in */return {pts,dir:this.camera.aspect<1.2?V(1.15,.62,1):V(.12,.5,1),fill:.9};}
  const claimed=this.claimed,open=openTasks(this.state,claimed),group=open.length?stageTasks(stage!).filter(t=>t.group===open[0].group&&t.kit===open[0].kit):ALL_TASKS.filter(t=>claimed.includes(t.id));
  // Nothing left to tap: go with somebody who has kit in their hands, then the next.
  if(!open.length&&this.busy.size){
   if(!this.lead||!this.loaded.has(this.lead)){const was=this.lead,at=[...this.busy.keys()],same=(a:Actor)=>!was||this.poolFor(a)===this.poolFor(was);/* stay at the end being watched while it has work */if(!was||!at.some(a=>same(a)&&!this.strolling.has(a)&&!this.loaded.has(a))||at.some(a=>same(a)&&this.loaded.has(a)))this.lead=at.find(a=>same(a)&&this.loaded.has(a))??at.find(a=>this.loaded.has(a))??(this.lead&&this.busy.has(this.lead)?this.lead:at[0]);else if(!this.busy.has(was))this.lead=at.find(same);}
   const p=this.lead!.root.position;add(p.x,p.z,2,this.camera.aspect<1.2?1.9:3.4);return {pts,dir:V(.06,.5,1),fill:.86};
  }
  for(const t of group){const home=t.kit==='fence'?this.fences.get(t.id)!:null;add(t.x,t.z,t.kit==='fence'?2:1.2,t.kit==='fence'?4.4:t.kit==='cable'?3.6:.8);if(home&&!home.clips.length)add(home.gate,FENCE.z);}
  // A narrow screen stays on the marks while there are any, so they never crowd.
  if(this.camera.aspect>1.2)for(const [a] of this.busy)if(!group.length||poolOf(group[0])===this.poolFor(a))add(a.root.position.x,a.root.position.z,1.9,.6);
  if(this.camera.aspect>1.2&&!this.busy.size&&group.length){const t=group[0],w=WAIT[poolOf(t)][0];add(w[0],w[1],1.9,.6);if(t.kit==='dolly'||t.kit==='flame'){const v=vanFor(t);add(v.x-v.out,v.z,1.9,.6);}}
  return {pts,dir:V(.06,.56,1),fill:.86};
 }
 /** Upright phones look along the bank, which brings a long line in close. */
 private get lookingAtWork(){return !this.overview&&stageOf(this.state)?.look==='work';}
 private lead?:Actor;
 private poolFor(a:Actor):Pool{return POOLS.find(p=>this.pools[p].includes(a))!;}
 private view(dt:number){
  const {pts,dir,fill}=this.frame();if(!pts.length)return;dir.normalize().applyAxisAngle(V(0,1,0),this.look+(this.camera.aspect<1.2&&this.lookingAtWork?.72:0));const right=V(dir.z,0,-dir.x).normalize(),up=dir.clone().cross(right),b=new T.Box3().setFromPoints(pts),focus=b.getCenter(V(0,0,0)),tv=Math.tan(this.camera.fov*PI/360)*fill,th=tv*this.camera.aspect;
  let far=9;for(const p of pts){const q=p.clone().sub(focus),z=q.dot(dir);far=Math.max(far,z+Math.abs(q.dot(right))/th,z+Math.abs(q.dot(up))/tv);}
  // Upright, the work sits low in the picture with the site rising behind it.
  if(this.camera.aspect<1.2&&this.lookingAtWork)focus.addScaledVector(up,far*tv*.3);
  const eye=focus.clone().addScaledVector(dir,far),k=!this.framed||this.reduced?1:1-Math.exp(-dt*2.6);this.framed=true;this.eyeAt.lerp(eye,k);this.lookAt.lerp(focus,k);this.camera.position.copy(this.eyeAt);this.camera.lookAt(this.lookAt);
  // Shadow light follows the work.
  this.sun.target.position.set(this.lookAt.x,0,this.lookAt.z);this.sun.position.set(this.lookAt.x-11,19,this.lookAt.z+13);
 }
 /** Screen place of a mark in view pixels, or null when it is out of shot. */
 mark(t:Task):{x:number;y:number}|null{const s=isOut(this.state,t)&&this.loose.has(t.id)?this.loose.get(t.id)!.root.position:null,p=V(s&&t.kit!=='mat'?s.x:t.x,t.kit==='fence'?1.1:.1,s&&t.kit!=='mat'?s.z:t.z).project(this.camera);if(p.z>1||Math.abs(p.x)>1.1||Math.abs(p.y)>1.1)return null;return {x:(p.x+1)/2*this.host.clientWidth,y:(1-p.y)/2*this.host.clientHeight};}
 private flameLevel(i:number):number{
  const n=TASKS.flame.length;
  let v=0;for(const f of this.fired)v=Math.max(v,flamePattern(f.cue,this.time-f.at,i,n));
  if(this.state.stage==='show'){const t=(this.time-this.showAt)-3.4;if(t>0){const c=t%12;v=Math.max(v,flamePattern([1,3,2,4][Math.floor(c/3)],c%3,i,n));}}
  return v;
 }
 private loop(){
  if(this.dead)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now(),dt=Math.min(.05,(now-this.last)/1000);this.last=now;if(document.hidden)return;
  // With the next picture, once: inside the observer itself Safari complains when the phone is turned.
  if(this.newSize){this.newSize=false;this.resize();}const step=(d:number)=>{this.time+=d;this.advance(d);};if(this.onClock)this.onClock(dt,step);else step(dt);if(!this.dead)this.draw(dt);
 }
 /** Everybody's work, one step on. */
 private advance(dt:number){
  this.verbs.tick(dt);this.dispatch();this.moves.watch(dt);
  for(const [a,g] of [...this.busy]){const lead=this.held.get(a);if(lead){if(!this.busy.has(lead)){this.held.delete(a);this.busy.delete(a);}continue;}if(g.next(dt).done&&this.busy.get(a)===g)this.busy.delete(a);}
  for(const a of Object.values(this.pools).flat())if(!this.busy.has(a))this.verbs.step(a);
  if(this.leaving&&this.leaving.script.next(dt).done){const d=this.leaving.done;this.leaving=undefined;d();}
 }
 private draw(dt:number){
  const s=this.state,i=STAGES.findIndex(x=>x.id===s.stage),powered=i>STAGES.findIndex(x=>x.id==='power')&&i<STAGES.findIndex(x=>x.id==='cable-in'),show=s.stage==='midnight'||s.stage==='show',high=s.stage==='show'||s.stage==='midnight'&&s.cue>0;
  this.bright=lerp(this.bright,!powered?0:show?1:.3,Math.min(1,dt*2));/* White for the work, and in the show each beam has the wave's colour for where it stands, in full also while the flames burn. */if(this.bright<.05)this.follow=show?1:0;/* too dim to be seen changing */else this.follow=ease(this.follow,show?1:0,dt);const tint=(p:number,c:T.Color,x:number)=>{if(show&&!this.wave.on)eyeShowColour(this.time,p,c);else{c.setHex(0xcfe0ff);if(this.follow>0)this.wave.mix(c,0,.5+x/(EYE_RADIUS*2),c,this.follow);}},beat=this.reduced?1.2:this.time;this.beams.set(this.bright,beat,tint,()=>true);this.rig.set(this.bright,beat,(p,c,x)=>tint(p,c,x+RIG.x));
  this.sun.intensity=lerp(this.sun.intensity,show?.45:2.5,Math.min(1,dt*2));this.fill.intensity=lerp(this.fill.intensity,show?.7:1.75,Math.min(1,dt*2));
  this.finale.update(show?Math.max(0,this.time-this.showAt):this.time%12,null,s.stage==='show');const col=new T.Color();for(let k=0;k<32;k++){if(this.wave.on){this.wave.mix(WHEEL_REST,...wheelPlace(k/32),col);this.bars.wheel(EYE_RADIUS*Math.sin(k/16*PI),col);}else if(high)eyeShowColour(this.time,k/32,col);else col.copy(WHEEL_REST);this.eye.pods.setColorAt(k,col);}this.eye.pods.instanceColor!.needsUpdate=true;
  let heat=0;this.flames.set(this.time,k=>{const v=this.flameLevel(k);heat+=v;return v;});this.glow.position.set(0,2.4,3.4);this.glow.intensity=heat/15*95*(.85+.15*Math.sin(this.time*31));/* The wave runs on real seconds, whatever speed the crew are on. It drops while the flames burn and stays down between them, so they are always the brightest thing. */this.burned=heat>.01?0:this.burned+dt;this.wave.step(dt,this.burned<1.6?.65:show?1:.6);this.bars.step(dt,!show?0:this.burned<1.6?.72:1);while(this.fired.length&&this.time-this.fired[0].at>5)this.fired.shift();
  for(const v of this.vans.values())v.rig.update(dt);this.view(dt);shutter.ready(this.renderer.domElement);this.renderer.render(this.world,this.camera);this.host.dataset.rendered='true';this.host.dataset.calls=String(this.renderer.info.render.calls);this.host.dataset.triangles=String(this.renderer.info.render.triangles);this.onFrame?.();
 }
 onFrame?:()=>void;/** Whoever has the job sets how fast the crew's clock runs, in small steps. */onClock?:(dt:number,step:(dt:number)=>void)=>void;
 destroy(){this.dead=true;this.bars.dispose();cancelAnimationFrame(this.raf);this.observer.disconnect();for(const v of this.vans.values())v.rig.dispose();for(const c of this.crews)c.dispose();this.plates.dispose();this.world.environment?.dispose();disposePlantTree(this.world);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}
export {groundAt,stageTasks};export type {Kit};
