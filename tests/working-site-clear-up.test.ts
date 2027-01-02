/** The Main Stage clear-up after the show, played through the real scene class
 * at normal speed: its own crowd, cleaners, ped crew, forklifts, gates, lorry
 * and saves, with floor boxes taken from the real models. Only drawing, sound
 * and the page are stand-ins, so this says nothing about how it looks. */
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {SITE_KEY,SITE_LOADS,SITE_SLOTS,initialSite,siteDriveAllowed,type WorkingState} from '../src/barrier/working-site-plan';
import {bodyGap} from '../src/barrier/working-site-lighting';
import {socket as teleSocket} from '../src/telehandler/job';
import {CAPSTONE_FAMILIES,CAPSTONE_KEY,CAPSTONE_SITE_KEY} from '../src/barrier/capstone-plan';
import {SHOW_PRIMARY_PARK,SHOW_HELPER_PARK,STAGE_PED_SECTIONS,STAGE_DRESSING_SOLIDS} from '../src/barrier/stage-ped-plan';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
import {soloHandCentre} from '../src/barrier/solo-carry';
import {PED_CREW_REST} from '../src/barrier/stage-ped-recovery';
import {FESTIVAL_ADMISSION_SECS,FESTIVAL_GUESTS,SWEEP_SECS,departingGuest} from '../src/barrier/working-site-visuals';
/* Nothing is drawn here, so there is nothing to light. */vi.mock('../src/render/day-look/site-lit',()=>({siteLit(){}}));
/* See-through controls are looks only, and played in real browsers. */vi.mock('../src/plant/glass-controls',()=>({GLASS:{},PIT_GLASS:{},GlassControls:class{place(){}}}));
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};domElement=new FakeEl('canvas');setPixelRatio(){}setSize(){}render(){}dispose(){}forceContextLoss(){}}};});
vi.mock('three/addons/controls/OrbitControls.js',()=>({OrbitControls:class{target=new T.Vector3();update(){}dispose(){}}}));
vi.mock('../src/render/fleet-glb',async load=>{const real=await load<typeof import('../src/render/fleet-glb')>();return {...real,loadFleetGlb:async()=>new real.FleetGlb('T9',tree('public/assets/models/forklifts/telehandler.glb'),{} as never)};});
vi.mock('../src/truss/kit-models',async load=>{const urls={...(await import('../src/truss/kit-bench')).KIT_MODEL_URLS,...(await import('../src/festival/festival-kit')).FESTIVAL_MODEL_URLS} as Record<string,string>;const made=new Map<string,T.Group>();return {...await load<object>(),loadKitModels:async()=>{},kitModel:(id:string)=>{let g=made.get(id);if(!g)made.set(id,g=footed(tree('public/'+urls[id].replace(/^.*?(assets\/)/,'$1').replace(/\?.*/,''))));return g;}};});
vi.mock('../src/fx/show-fx',()=>({ShowFx:class{group=new T.Group();lightPeople(){}setQuality(){}update(){}dispose(){}}}));
vi.mock('../src/venues/creative-career',async load=>({...await load<object>(),markCrew(){}}));
vi.mock('../src/render/crew-skin',async load=>({...await load<object>(),loadCrewSkin:async()=>null}));
vi.mock('../src/game/crew-chat',()=>({CrewChat:class{at(){}destroy(){}}}));
/** Names, places and floor boxes of every part in a shipped model. */
function tree(file:string){
 type N={name?:string;children?:number[];matrix?:number[];translation?:number[];rotation?:number[];scale?:number[];mesh?:number};
 const b=readFileSync(file),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as {scene?:number;scenes:{nodes:number[]}[];nodes:N[];meshes:{primitives:{attributes:{POSITION:number}}[]}[];accessors:{min:number[];max:number[];normalized?:boolean;componentType:number}[]};
 const box=(i:number)=>{const all=new T.Box3();for(const p of j.meshes[i].primitives){const a=j.accessors[p.attributes.POSITION],k=a.normalized?a.componentType===5122?32767:a.componentType===5123?65535:a.componentType===5120?127:255:1;all.expandByPoint(new T.Vector3(...a.min as [number,number,number]).divideScalar(k)).expandByPoint(new T.Vector3(...a.max as [number,number,number]).divideScalar(k));}const s=all.getSize(new T.Vector3()),c=all.getCenter(new T.Vector3());return new T.BoxGeometry(s.x,s.y,s.z).translate(c.x,c.y,c.z);};
 const make=(i:number):T.Object3D=>{const n=j.nodes[i],o=n.mesh===undefined?new T.Group():new T.Mesh(box(n.mesh),new T.MeshStandardMaterial());o.name=n.name??'';if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);for(const c of n.children??[])o.add(make(c));return o;};
 const g=new T.Group();for(const n of j.scenes[j.scene??0].nodes)g.add(make(n));return g;
}
/** Kit models stand on the middle of their own footprint, as the game loads them. */
function footed(g:T.Group){g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),out=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);out.add(g);return out;}
class FakeEl{
 dataset:Record<string,string>={};style={setProperty(){},removeProperty(){}};hidden=false;disabled=false;textContent='';innerHTML='';className='';width=0;height=0;clientWidth=390;clientHeight=600;
 classList={add(){},remove(){},toggle(){}};private found=new Map<string,FakeEl>();constructor(readonly tagName:string){}
 querySelector(s:string){let e=this.found.get(s);if(!e)this.found.set(s,e=new FakeEl(s));return e;}querySelectorAll(){return [];}getBoundingClientRect(){return {height:100};}
 append(){}prepend(){}remove(){}setAttribute(){}heard=new Map<string,(e:unknown)=>void>();addEventListener(t:string,f:(e:unknown)=>void){this.heard.set(t,f);}focus(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});}
}
const saved=new Map<string,string>();
beforeAll(()=>{Object.assign(globalThis,{matchMedia:()=>({matches:false}),document:{createElement:(t:string)=>new FakeEl(t),addEventListener(){},hidden:false,body:new FakeEl('body'),activeElement:null},window:{addEventListener(){}},ResizeObserver:class{observe(){}disconnect(){}},devicePixelRatio:1,localStorage:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v);},removeItem:(k:string)=>{saved.delete(k);}}});});
const audio={isUnlocked:false,getMusicCue:()=>'',setMusicCue(){},stopMusic(){},stopVoice(){},getVoiceState:()=>({busy:false}),requestVoice:()=>null,getCrewPlaybackState:()=>null,preloadYard:async()=>{},playYard:async()=>true,play(){}};
type Inside={root:FakeEl;state:WorkingState;update(a:number,b?:number):void;destroy():void;requestEgress():void;startDrive():void;target():unknown;auto:boolean;pace:number;drive:unknown;speed:number;helperSpeed:number;egress:{elapsed:number;clearAt?:number}|null;pedestrianSolids():PedestrianSolid[];stagePeds:{crew:{root:T.Group}[];standing(s:WorkingState):number[]}};
/** A site with the show running, every guest in and both machines parked. */
function showRunning(){const s=initialSite();s.phase='show';s.handover=true;s.cableProgress=1;s.fitted=SITE_SLOTS.map(p=>p.id);s.loads=SITE_LOADS.map(()=>'yard');s.yardOrder=SITE_LOADS.map((_,i)=>i);s.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);s.position={...SHOW_PRIMARY_PARK.center};s.heading=SHOW_PRIMARY_PARK.heading;s.helper.position={...SHOW_HELPER_PARK.center};s.helper.heading=SHOW_HELPER_PARK.heading;s.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id);s.stagePedStack='site';return s;}
async function open(state:WorkingState,full=false){saved.clear();saved.set(full?CAPSTONE_SITE_KEY:SITE_KEY,JSON.stringify(state));if(full)saved.set(CAPSTONE_KEY,JSON.stringify({phase:'mojo',installed:CAPSTONE_FAMILIES.map(f=>f.batches),step:'delivery',mistakes:0}));const {WorkingSiteShift}=await import('../src/barrier/working-site-shift');const s=new WorkingSiteShift(new FakeEl('host') as never,audio as never,()=>{},full) as unknown as Inside;for(let i=0;i<20;i++)await Promise.resolve();return s;}
const STEP=1/30;
const STAGE_START=FESTIVAL_ADMISSION_SECS+10;
type Look={t:number;s:Inside;d:Record<string,string>;crew:{x:number;z:number;held:number|null;id:number|null}[];standing:number[];installed:number[]};
const look=(s:Inside,t:number):Look=>{
 const work=JSON.parse(s.root.dataset.stagePedWorkers||'[]') as (null|{id:number;gripped:boolean})[];
 return {t,s,d:s.root.dataset,crew:s.stagePeds.crew.map((c,i)=>({x:c.root.position.x,z:c.root.position.z,held:work[i]?.gripped?work[i]!.id:null,id:work[i]?.id??null})),standing:s.stagePeds.standing(s.state),installed:s.state.stagePedInstalled!};
};
/** Plays on at 1x until `stop` says so. */
function play(s:Inside,stop:(l:Look)=>boolean,limit=900){let t=0;while(t<limit){s.update(STEP,STEP);t+=STEP;if(stop(look(s,t)))return t;}throw new Error('Not reached in '+limit+' seconds');}
const speedOf=(s:Inside)=>Math.max(Math.abs(s.speed),s.helperSpeed);
/** The times of the single-file version this replaced, from this same harness. */
const BEFORE={clearToStacked:226.7,afterShow:736.9};
/** The player stands in bay `load` with its stillage, `along` metres in, `side` metres over and `turn` round, and drives away from
 * the barriers: backwards, or forwards when `round` the other way. Steers for the first second and a half. Null if nobody could stand there. */
async function driveAway(load:number,installed:number[],along:number,side:number,turn:number,opt:{wait?:number;steer?:string;round?:boolean}={}){
 const st=showRunning(),pad=SITE_LOADS[load].pad,f={x:Math.sin(pad.heading),z:Math.cos(pad.heading)};st.phase='strike';st.loads=SITE_LOADS.map((_,i)=>i===load?'return-forks':'yard');st.yardOrder=SITE_LOADS.map((_,i)=>i).filter(i=>i!==load);st.carried=load;st.stagePedInstalled=[...installed];
 st.position={x:pad.center.x+f.x*along+f.z*side,z:pad.center.z+f.z*along-f.x*side};st.heading=pad.heading+turn+(opt.round?Math.PI:0);
 const s=await open(st) as any,p0={...st.position},gap=()=>{const p=s.state.position,yaw=s.state.heading,q=teleSocket({x:p.x,z:p.z,heading:yaw,lift:s.boomAngle,extension:s.extension}),body=[{id:'body',x:p.x,z:p.z,halfX:1.15,halfZ:2.15,yaw},{id:'load',x:q.x,z:q.z,halfX:.78,halfZ:.82,yaw}];return Math.min(99,...s.standingPedsNow().flatMap((b:any)=>body.map(a=>bodyGap(a,b))));};
 s.standingPedsNow=()=>STAGE_PED_SECTIONS.filter(p=>s.stagePeds.standing(s.state).includes(p.id)).map(p=>({id:'p',x:p.x,z:p.z,halfX:p.width/2,halfZ:.31}));
 s.auto=false;s.pace=1;s.drive=null;s.helperEnabled=s.helperReady=false;Object.assign(s.state.helper.position,{x:-34,z:22.5});
 if(!siteDriveAllowed(st.position)||!s.actorsClear(st.position,st.heading)||gap()<=0){s.destroy();return null;}
 for(let t=0;t<(opt.wait??0);t+=.05)s.update(.05,.05);
 s.startLift(false);const key=opt.round?'w':'s',clear=()=>STAGE_PED_SECTIONS.every(p=>!s.state.stagePedInstalled.includes(p.id)||Math.hypot(p.x-s.state.position.x,p.z-s.state.position.z)>=5.2);
 s.down.add(key);if(opt.steer)s.down.add(opt.steer);let t=0,away=-1,out=-1,least=gap(),note=false,person=9;
 for(;t<40&&(away<0||out<0);t+=.05){
  if(t>1.5&&opt.steer)s.down.delete(opt.steer);s.update(.05,.05);least=Math.min(least,gap());
  for(const a of s.stagePeds.crew)person=Math.min(person,Math.hypot(a.root.position.x-s.state.position.x,a.root.position.z-s.state.position.z));
  if(away<0&&clear()){away=t;s.down.delete(key);}if(away>=0&&t>away+.1&&s.note.startsWith('Back off'))note=true;
  if(away<0&&t>12)break;if(out<0&&!s.state.stagePedInstalled.length)out=t;
 }
 const end={x:s.state.position.x,z:s.state.position.z};s.destroy();return {away,out,least,note,person,moved:Math.hypot(end.x-p0.x,end.z-p0.z)};
}
describe('Main Stage clear-up',()=>{
 it('cuts from the map to the DJ while the DJ is talking, then goes back to the map',async()=>{
  const s=await open(showRunning());const inner=s as unknown as {overview:boolean;mapCamera:unknown;camera:T.Camera;renderer:{render(scene:unknown,camera:unknown):void}};
  let shown:unknown;inner.renderer.render=(_,c)=>{shown=c;};inner.overview=true;let talking=false;
  const was=audio.getCrewPlaybackState;audio.getCrewPlaybackState=()=>(talking?{speaker:'dj'}:null) as null;
  try{
   const run=(seconds:number)=>{for(let t=0;t<seconds;t+=STEP)s.update(STEP,STEP);};
   run(1);expect(shown).toBe(inner.mapCamera);
   talking=true;run(.2);expect(shown).toBe(inner.camera);expect(inner.camera.position.z).toBeLessThan(-17);
   talking=false;run(1.2);expect(shown).toBe(inner.mapCamera);
  }finally{audio.getCrewPlaybackState=was;s.destroy();}
 });
 it('cuts to the crew in the wing once the DJ has finished, for four seconds, and never to an empty wing',async()=>{
  for(const there of [true,false]){
   const s=await open(showRunning());const inner=s as unknown as {overview:boolean;mapCamera:unknown;camera:T.Camera;watchers:{dispose():void};renderer:{render(scene:unknown,camera:unknown):void}};
   let shown:unknown;inner.renderer.render=(_,c)=>{shown=c;};inner.overview=true;
   inner.watchers.dispose();inner.watchers={people:2,shown:()=>there,update(){},dispose(){}} as never;
   const was=audio.getCrewPlaybackState;let talking=true;audio.getCrewPlaybackState=()=>(talking?{speaker:'dj'}:null) as null;
   try{
    const run=(seconds:number)=>{for(let t=0;t<seconds;t+=STEP)s.update(STEP,STEP);};
    run(3);expect(inner.camera.position.x).toBeGreaterThan(0);
    talking=false;run(1.6);expect(shown).toBe(there?inner.camera:inner.mapCamera);if(there)expect(inner.camera.position.x).toBeLessThan(-5);
    run(4.2);expect(shown).toBe(inner.mapCamera);run(30);expect(shown).toBe(inner.mapCamera);
   }finally{audio.getCrewPlaybackState=was;s.destroy();}
  }
 });
 it('clears the ped line with five people, early and safely, and sends the forklifts out as the roads open',async()=>{
  const start=showRunning();start.stageEgress={start:STAGE_START,elapsed:0};
  const s=await open(start);s.auto=true;
  const at:Record<string,number>={},mark=(k:string,t:number,ok:boolean)=>{if(ok&&at[k]===undefined)at[k]=t;};
  let busiest=0,closest=9,old:Look['crew']|null=null,oldStanding=STAGE_PED_SECTIONS.map(p=>p.id),longest=0,nearestGuest=99,handGap=0,fastestTurn=0,kick=0;const facing:number[]=[];let before:Look['crew']|null=null;const hands=new Set<number>(),inside=new Set<string>();
  play(s,l=>{
   const {t,d}=l;mark('clear',t,d.publicCount==='0');mark('picked',t,l.standing.length<36);mark('stacked',t,l.installed.length===0);mark('open',t,s.state.phase==='strike');mark('helper',t,s.helperSpeed>0);mark('player',t,Math.abs(s.speed)>.01);mark('done',t,s.state.phase==='complete');mark('away',t,s.state.phase==='complete'&&d.truckState==='away');
   if(at.stacked===undefined||t<at.stacked+5){
    const carrying=l.crew.filter(c=>c.held!==null).length;busiest=Math.max(busiest,carrying);l.crew.forEach((c,i)=>{if(c.held!==null)hands.add(i);});
    // Every barrier is standing, in somebody's hands or on the rack: never two of one.
    expect(l.standing.length+carrying).toBe(l.installed.length);expect((s.stagePeds as any).stackInstances[0].count).toBe(36-l.installed.length);expect((s.stagePeds as any).carriedInstances[0].count).toBe(carrying);
    for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)closest=Math.min(closest,Math.hypot(l.crew[i].x-l.crew[j].x,l.crew[i].z-l.crew[j].z));
    if(old)l.crew.forEach((c,i)=>{longest=Math.max(longest,Math.hypot(c.x-old![i].x,c.z-old![i].z));});old=l.crew;
    const solids=[...s.pedestrianSolids(),...STAGE_DRESSING_SOLIDS];l.crew.forEach(c=>{for(const q of solids)if(q.id!=='stage-ped-'+c.id&&!pedestrianClear(c,[q],.2))inside.add(q.id+' '+t.toFixed(1));});
    const recovery=(s.stagePeds as any).recovery;
    // Nobody snaps round, and nobody takes a step while bending to lift or set down.
    s.stagePeds.crew.forEach((a,i)=>{const h=a.root.rotation.y,turn=facing[i]===undefined?0:Math.abs(Math.atan2(Math.sin(h-facing[i]),Math.cos(h-facing[i])));if(t>.1)fastestTurn=Math.max(fastestTurn,turn/STEP);facing[i]=h;const w=recovery.workers[i];if(w.phase==='set'||w.phase==='lift'&&w.held)kick=Math.max(kick,Math.hypot(l.crew[i].x-(before?.[i].x??l.crew[i].x),l.crew[i].z-(before?.[i].z??l.crew[i].z)));});before=l.crew;
    s.stagePeds.crew.forEach((a:any,i:number)=>{if(recovery.holds(i)&&recovery.workers[i].phase!=='set'){const h=soloHandCentre(a.hands),m=recovery.panels[i].elements;handGap=Math.max(handGap,Math.hypot(h.x-m[12],h.z-m[14]));}});
    // Nobody from the public is near a section when it goes, or comes by it later.
    for(const id of oldStanding)if(!l.standing.includes(id)){const p=STAGE_PED_SECTIONS[id];for(let e=s.egress?.elapsed??99;e<25;e+=.25)for(let g=0;g<FESTIVAL_GUESTS;g++){const q=departingGuest(g,STAGE_START,e);if(q.visible)nearestGuest=Math.min(nearestGuest,Math.hypot(q.x-p.x,q.z-p.z));}}
    oldStanding=[...l.standing];
   }
   if(Number(d.publicCount)>0||at.open===undefined)expect(speedOf(s)).toBe(0);
   return at.away!==undefined;
  });
  console.log('AFTER',JSON.stringify(Object.fromEntries(Object.entries(at).map(([k,v])=>[k,+v.toFixed(2)]))),JSON.stringify({busiest,closest:+closest.toFixed(2),longest:+longest.toFixed(3),nearestGuest:+nearestGuest.toFixed(1),handGap:+handGap.toFixed(3),fastestTurn:+fastestTurn.toFixed(1),stepWhileHandling:+kick.toFixed(3),recoveries:s.root.dataset.pedestrianRecoveries,inside:[...inside].slice(0,8)}));
  expect(hands.size).toBe(5);expect(busiest).toBeGreaterThanOrEqual(4);
  expect(at.picked).toBeLessThan(at.clear);expect(nearestGuest).toBeGreaterThan(10);
  // The barriers that shut the bay go first so that no forklift gets stuck. That costs about 3 s here and saves about 17 s on the whole job.
  expect(at.stacked-at.clear).toBeLessThanOrEqual(BEFORE.clearToStacked*.42);
  // The whole clear-up: 464 s with that order, 481 s without it.
  expect(at.done).toBeLessThanOrEqual(472);
  expect(at.open).toBeGreaterThanOrEqual(at.clear+SWEEP_SECS-.1);expect(at.helper-at.open).toBeLessThan(2);expect(at.player-at.open).toBeLessThan(2);
  expect(at.away).toBeLessThan(BEFORE.afterShow*.8);
  expect([...inside]).toEqual([]);expect(closest).toBeGreaterThan(.4);expect(longest).toBeLessThan(7*STEP*1.6);expect(handGap).toBeLessThan(.02);expect(fastestTurn).toBeLessThan(9.1);expect(kick).toBeLessThan(.03);
  expect(s.root.dataset.pedestrianViolations).toBe('0');expect(s.root.dataset.pedestrianRecoveries).toBe('0');
  expect(s.state.stagePedStack).toBe('returned');expect(s.state.loads.every(l=>l==='returned')).toBe(true);
 },300000);
 it('keeps the crew out of the stage steps, side screens and roof towers as drawn',async()=>{
  const start=showRunning();start.stageEgress={start:STAGE_START,elapsed:0};const s=await open(start);const drawn:T.Box3[]=[];
  // Every drawn part of the stage that stands between a shin and the top of a head.
  const stage=(s as any).scene.children.find((c:T.Object3D)=>c.position.z===-20&&c.children.length>80) as T.Group;stage.updateMatrixWorld(true);stage.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)){const b=new T.Box3().setFromObject(o),d=b.getSize(new T.Vector3());if(b.min.y<1.7&&b.max.y>.3&&d.x*d.z<40&&d.x<20)drawn.push(b);}});
  const outside=drawn.filter(b=>b.max.x>11.52||b.min.x<-11.52||b.max.z>-16.42||b.min.z<-23.58),subs=s.pedestrianSolids(),all=[...subs,...STAGE_DRESSING_SOLIDS];expect(outside.length).toBeGreaterThan(8);
  for(const b of outside)for(const x of [b.min.x,b.max.x])for(const z of [b.min.z,b.max.z])expect(pedestrianClear({x,z},all,.02),JSON.stringify(b)).toBe(false);
  // The two who fit the line at the build use the same list.
  const build=showRunning();build.phase='load-in';build.handover=false;build.stagePedInstalled=[];build.stageEgress=undefined;const l=await open(build);l.auto=true;const through=new Set<string>();
  play(l,k=>{l.stagePeds.crew.forEach((c,i)=>{if(c.root.visible)for(const q of STAGE_DRESSING_SOLIDS)if(!pedestrianClear(c.root.position,[q],.2))through.add(i+' '+q.id);});return k.installed.length===36;},400);expect([...through]).toEqual([]);
 });
 it.each([['a show closed early, with guests still coming in',20,false],['the Big Job',STAGE_START,true]] as const)('stays safe and quick after %s',async(name,closed,full)=>{
  const start=showRunning();start.stageEgress={start:closed,elapsed:0};const s=await open(start,full);s.auto=true;let clear=0,opened=0,near=99,old:number[]=STAGE_PED_SECTIONS.map(p=>p.id);const inside=new Set<string>();
  const stacked=play(s,l=>{
   if(!clear&&l.d.publicCount==='0')clear=l.t;if(!opened&&s.state.phase==='strike')opened=l.t;
   for(const id of old)if(!l.standing.includes(id))for(let e=s.egress?.elapsed??99;e<40;e+=.25)for(let g=0;g<FESTIVAL_GUESTS;g++){const q=departingGuest(g,closed,e);if(q.visible)near=Math.min(near,Math.hypot(q.x-STAGE_PED_SECTIONS[id].x,q.z-STAGE_PED_SECTIONS[id].z));}old=[...l.standing];
   const solids=[...s.pedestrianSolids(),...STAGE_DRESSING_SOLIDS];l.crew.forEach(c=>{for(const q of solids)if(q.id!=='stage-ped-'+c.id&&!pedestrianClear(c,[q],.2))inside.add(q.id+' '+l.t.toFixed(1));});return l.installed.length===0;},300);
  console.log('AFTER',name,JSON.stringify({clear,opened,stacked,near,recoveries:s.root.dataset.pedestrianRecoveries,inside:[...inside].slice(0,6)}));
  expect(near).toBeGreaterThan(10);expect(opened).toBeLessThan(clear+15);expect(stacked-clear).toBeLessThan(BEFORE.clearToStacked*.45);expect([...inside]).toEqual([]);expect(s.root.dataset.pedestrianViolations).toBe('0');expect(s.root.dataset.pedestrianRecoveries).toBe('0');
 });
 it('loads a save from the middle of the old single-file pick-up and finishes it',async()=>{
  const old=showRunning();old.stageEgress={start:STAGE_START,elapsed:80,clearAt:20.4};old.stagePedInstalled=STAGE_PED_SECTIONS.map(p=>p.id).filter(id=>id>3&&id!==22&&id!==23);
  const s=await open(old);s.auto=true;expect(s.state.stagePedInstalled).toHaveLength(30);
  const opened=play(s,l=>l.s.state.phase==='strike',60);expect(opened).toBeLessThan(40);
  expect(play(s,()=>speedOf(s)>.01,5)).toBeLessThan(2);play(s,l=>l.installed.length===0,120);play(s,l=>l.d.stagePedStack==='returned',240);
 });
 it('puts a barrier back on the line when the game is closed while it is being carried',async()=>{
  const start=showRunning();start.stageEgress={start:STAGE_START,elapsed:0};let s=await open(start);s.auto=true;
  play(s,l=>l.crew.filter(c=>c.held!==null).length>=3,60);const left=s.state.stagePedInstalled!.length;s.destroy();
  const again=JSON.parse(saved.get(SITE_KEY)!) as WorkingState;expect(again.stagePedInstalled).toHaveLength(left);
  s=await open(again);s.auto=true;expect(look(s,0).standing).toHaveLength(left);play(s,l=>l.installed.length===0,200);expect((s.stagePeds as any).stackInstances[0].count).toBe(36);
 });
 it('has the next load waiting for a player at the controls when the roads open',async()=>{
  const start=showRunning();start.stageEgress={start:STAGE_START,elapsed:0};const s=await open(start);
  play(s,l=>l.s.state.phase==='strike',60);expect(play(s,()=>s.target()!==null,2)).toBeLessThan(.5);
  s.startDrive();expect(play(s,()=>Math.abs(s.speed)>.01,3)).toBeLessThan(1);
 });
});

describe('Main Stage: the crew forklift is switched off by the player',()=>{
 /** Every carrier empty and the ped rack still in stock: the crew forklift takes the rack across, then collects empties. */
 const empties=()=>{const s=initialSite();s.loads.fill('empty');s.fitted=SITE_SLOTS.map(p=>p.id);s.stagedEmpties=SITE_LOADS.flatMap((l,i)=>l.gate?[]:[i]);s.cableProgress=1;s.position={x:-21,z:-13};s.heading=Math.PI/2;return s;};
 const press=(s:Inside,ws:string)=>s.root.heard.get('click')!({target:{closest:(q:string)=>q==='[data-ws]'?{dataset:{ws},disabled:false}:null}});
 it('at any moment: what it holds is delivered once, nothing is lost, and the player can still work',async()=>{
  const seen:string[]=[];
  for(let off=0;off<=66;off+=6){
   const s=await open(empties()) as Inside&{selected:number|null;helperDrive:unknown;helperLift:unknown},run=(sec:number)=>{for(let t=0;t<sec;t+=STEP)s.update(STEP,STEP);};
   try{
    run(off+.5);const h=s.state.helper,before={rack:s.state.stagePedStack,held:h.carried,loads:[...s.state.loads]},moving=!!(s.helperDrive||s.helperLift);press(s,'helper');run(45);
    const at='off at '+off+' s: ';seen.push(at+'rack '+before.rack+' > '+s.state.stagePedStack+', held '+before.held+' > '+h.carried+', yard '+before.loads.filter(l=>l==='yard').length+' > '+s.state.loads.filter(l=>l==='yard').length+', stands at '+h.position.x.toFixed(1)+','+h.position.z.toFixed(1)+(moving?' (was busy)':''));console.log(seen.at(-1));
    expect(h.carried,at+'still holding').toBeNull();expect(['stock','site'],at+'rack').toContain(s.state.stagePedStack);if(before.rack!=='stock')expect(s.state.stagePedStack,at+'rack').toBe('site');
    // Only the one it held may have gone home since, and every one is somewhere, once.
    s.state.loads.forEach((l,i)=>expect(['yard','empty'],at+'carrier '+i).toContain(l));expect(s.state.loads.filter((l,i)=>l!==before.loads[i]).length,at+'carriers moved since').toBeLessThanOrEqual(1);
    const mine=s.state.loads.findIndex(l=>l==='empty');s.selected=mine;press(s,'pickup');run(30);if(s.state.carried===null){press(s,'pickup');run(5);}expect(s.state.carried,at+'the player picks up '+mine).toBe(mine);
    press(s,'route');run(45);press(s,'drop');run(6);expect(s.state.loads[mine],at+'the player drops '+mine).toBe('yard');
   }finally{s.destroy();}
  }
 },240000);
});

/** Seconds of the job itself that each machine wanted to go and could not, its longest wait, and anybody touched meanwhile. */
function watched(s:any){
 const held={player:0,crew:0},worst={player:0,crew:0,people:0},where={player:'',crew:'',people:''},touched=new Set<string>();
 const tell=()=>['player '+[s.state.position.x,s.state.position.z,s.state.heading].map((v:number)=>v.toFixed(2))+' carries '+s.state.carried,'crew fork '+[s.state.helper.position.x,s.state.helper.position.z,s.state.helper.heading].map((v:number)=>v.toFixed(2))+' carries '+s.state.helper.carried,'people '+s.stagePeds.crew.map((a:any)=>a.root.position.x.toFixed(1)+','+a.root.position.z.toFixed(1)).join(' '),s.note].join(' | ');
 const step=(raw:number)=>{
  const was={player:{...s.state.position},crew:{...s.state.helper.position}},pace=s.auto&&!s.egress?s.pace:1;s.update(Math.min(.05,raw),raw);const now=Math.min(raw,.25)*pace;
  for(const k of ['player','crew'] as const){const at=k==='player'?s.state.position:s.state.helper.position,wants=k==='player'?s.drive:s.helperDrive;held[k]=wants&&Math.hypot(at.x-was[k].x,at.z-was[k].z)<.003?held[k]+now:0;if(held[k]>worst[k]){worst[k]=held[k];if(held[k]>5)where[k]=tell();}}
  // Somebody with a way to go who gets no further; the queue at the rack is a queue.
  (s.stagePeds.recovery.workers??[]).forEach((q:any,i:number)=>{if(q.path[0]&&!q.path[0].hold&&!q.path[0].gate&&q.id!==null&&q.still>worst.people){worst.people=q.still;if(q.still>5)where.people=i+' '+q.phase+' #'+q.id+(q.held?' with it':'')+' at '+[s.stagePeds.crew[i].root.position.x,s.stagePeds.crew[i].root.position.z].map((v:number)=>v.toFixed(2))+' to '+[q.path[0].x,q.path[0].z].map((v:number)=>v.toFixed(2))+' '+tell();}});
  const solids=[...s.pedestrianSolids().filter((q:PedestrianSolid)=>q.id.startsWith('plant-')||q.id==='rigid-body'),...STAGE_DRESSING_SOLIDS];s.stagePeds.crew.forEach((a:any,i:number)=>{if(a.root.visible)for(const q of solids)if(!pedestrianClear(a.root.position,[q],.2))touched.add(i+' '+q.id);});
 };
 return {step,worst,where,touched};
}
/** Picture times that jump about like a slow phone's, round this length. */
const uneven=(seed:number,mean:number)=>{let r=seed*7919+17;return ()=>{r=(r*48271)%2147483647;return mean*(.5+r/2147483647);};};
/** Both machines in the lane behind the stage, where they stood in a browser run that never went on, with the Ped crew already busy there. */
async function inTheLane(left:number,busy:number,holder:'player'|'crew'){
 const st=showRunning(),off=[0,3,5,6,8,10,12];st.phase='strike';st.loads=['full','return-forks','yard','full','yard','returned','full','yard','full','yard','returned','yard','full'];st.yardOrder=st.yardOrder.filter(i=>st.loads[i]==='yard');
 st.fitted=SITE_LOADS.flatMap((l,i)=>off.includes(i)?[]:l.slots.map(p=>p.id));/* Machines are only let out once the crossings are open. */st.stagePedInstalled=STAGE_PED_SECTIONS.slice(0,left).filter(q=>!q.final).map(q=>q.id);
 // The first bay lies under barrier 16: as long as that stands, its stillage is not back yet.
 if(left>16){st.loads[0]='yard';st.yardOrder.push(0);st.fitted.push(...SITE_LOADS[0].slots.map(p=>p.id));}
 if(holder==='player')st.carried=1;else st.helper.carried=1;st.position={x:22,z:22.5};st.helper.position={x:10,z:27};
 const s=await open(st) as any;s.setFly=()=>{};s.helperEnabled=s.helperReady=false;for(let t=0;t<busy;t+=.05)s.update(.05,.05);
 s.helperReady=s.helperEnabled=true;s.helperDrive=s.drive=s.helperLift=s.helperJob=null;s.state.position={x:-10.2,z:-26.442};s.state.heading=1.57;s.state.helper.position={x:-11.27,z:-24.3};s.state.helper.heading=1.57;s.auto=true;s.pace=4;s.autoStall=0;return s;
}
const LONGEST=10;
describe('Main Stage clear-up: machines and people let each other go',()=>{
 it.each([[36,5,'player',5],[36,5,'player',20],[18,5,'player',5],[36,17,'player',5]] as const)('%i Peds left, %i s in, the carrier on the %s fork, %i pictures a second: nobody waits for good',async(left,busy,holder,fps)=>{
  const s=await inTheLane(left,busy,holder),w=watched(s),before=s.state.stagePedInstalled.length;for(let t=0;t<60&&s.auto&&(t<15||s.state.stagePedInstalled.length);t+=1/fps)w.step(1/fps);console.log('LANE',left,busy,holder,fps,'player',w.worst.player.toFixed(1),'crew',w.worst.crew.toFixed(1),w.where.player||w.where.crew);
  console.log('  left',s.state.stagePedInstalled.length,'of',before,'longest anybody was stuck',w.worst.people.toFixed(1),w.where.people);
  expect(s.auto,s.note).toBe(true);/* Not one barrier stays behind. */expect(s.state.stagePedInstalled).toEqual([]);expect(w.worst.player,w.where.player).toBeLessThan(LONGEST);expect(w.worst.crew,w.where.crew).toBeLessThan(LONGEST);expect(w.worst.people,w.where.people).toBeLessThan(LONGEST);expect([...w.touched]).toEqual([]);expect(s.root.dataset.pedestrianViolations??'0').toBe('0');s.destroy();
 });
 it.each([[1,.2],[2,.33],[3,.45]])('the whole clear-up in uneven pictures, start %i, %f s each: no machine is kept waiting',async(seed,mean)=>{
  const s=await open(showRunning()) as any;s.setFly=()=>{};const next=uneven(seed,mean),w=watched(s);for(let k=0;k<seed*15;k++)s.update(1/30,1/30);s.auto=true;s.pace=4;s.autoStall=0;s.requestEgress();let t=0;while(s.state.phase!=='complete'&&t<900&&(s.auto||s.state.phase==='show')){const raw=next();t+=raw;w.step(raw);}
  console.log('CLEAR-UP',seed,mean,s.state.phase,t.toFixed(0)+' s','player',w.worst.player.toFixed(1),'crew',w.worst.crew.toFixed(1),w.where.player,'##',w.where.crew);
  console.log('  longest anybody was stuck',w.worst.people.toFixed(1),w.where.people);
  expect(s.state.phase).toBe('complete');expect(w.worst.player,w.where.player).toBeLessThan(LONGEST);expect(w.worst.crew,w.where.crew).toBeLessThan(LONGEST);expect(w.worst.people,w.where.people).toBeLessThan(LONGEST);expect([...w.touched]).toEqual([]);s.destroy();
 });
 it('the crew forklift that stepped aside drives on, though the Ped crew came to rest in front of it meanwhile',async()=>{
  // A browser run on 2 January: it gave way to the other machine and never moved again.
  const st=showRunning();st.phase='strike';st.stagePedInstalled=[];st.loads=SITE_LOADS.map((_,i)=>i===1?'return-forks':'yard');st.yardOrder=st.yardOrder.filter(i=>i!==1);st.helper.carried=1;
  const s=await open(st) as any;s.setFly=()=>{};s.auto=false;s.helperEnabled=s.helperReady=false;s.state.position={x:-34,z:22.5};for(let t=0;t<12;t+=.05)s.update(.05,.05);
  s.state.helper.position={x:-12.8,z:-24};s.state.helper.heading=0;s.helperReady=s.helperEnabled=true;s.helperDrive=s.helperLift=null;for(let t=0;t<12;t+=.05)s.update(.05,.05);
  expect(Math.hypot(s.state.helper.position.x+12.8,s.state.helper.position.z+24)).toBeGreaterThan(4);s.destroy();
 });
 it('the Ped crew rest where no machine on the road can have them in front of it, whichever way it stands',async()=>{
  const s=await open(showRunning()) as any,h=s.state.helper,blocked:string[]=[];s.setFly=()=>{};s.update(.05,.05);s.state.phase='strike';s.state.stagePedInstalled=[];s.state.position={x:-34,z:22.5};h.carried=1;s.state.loads[1]='return-forks';
  PED_CREW_REST.forEach((p,i)=>{const a=s.stagePeds.crew[i];a.root.visible=true;a.root.position.set(p.x,0,p.z);expect(pedestrianClear(p,STAGE_DRESSING_SOLIDS,.3),'rest '+i).toBe(true);});
  for(let x=-28;x<=15;x+=.5)for(let z=-29.5;z<=-12;z+=.5)if(siteDriveAllowed({x,z}))for(let k=0;k<24;k++){const yaw=k*Math.PI/12;h.position={x,z};h.heading=yaw;if(!s.pedCrewClear(h.position,yaw,{x:x+Math.sin(yaw)*2.6,z:z+Math.cos(yaw)*2.6}))blocked.push([x,z,yaw.toFixed(2)].join(' '));}
  expect(blocked).toEqual([]);s.destroy();
 });
 it('shows the stage and the crowd while the machines are parked, until the player picks a view or the get-out begins',async()=>{
  const s=await open(showRunning()) as any;s.setFly=()=>{};const away=()=>Math.hypot(s.camera.position.x-s.state.position.x,s.camera.position.z-s.state.position.z),run=(n:number)=>{for(let i=0;i<n;i++)s.update(1/30,1/30);};
  s.djClose=0;run(60);expect(s.watching).toBe(true);expect(away()).toBeGreaterThan(20);expect(s.dusk).toBeCloseTo(.75);/* a night show, and the diesel lamps mean something */
  s.ownView=true;run(90);expect(s.watching).toBe(false);if(!s.djShot&&!s.watchShot)expect(away()).toBeLessThan(13);
  s.ownView=false;s.state.phase='strike';run(90);expect(s.watching).toBe(false);expect(away()).toBeLessThan(13);s.destroy();
 });
 it('by hand: people go on with another barrier while the fork stands on their spot',async()=>{
  const s=await inTheLane(36,17,'player'),p=s.state.position;s.auto=false;s.pace=1;s.drive=null;s.helperEnabled=s.helperReady=false;Object.assign(s.state.helper.position,{x:-34,z:22.5});
  // Right up against the barrier that shuts the bay, and left standing there.
  const last=()=>s.state.stagePedInstalled.length;Object.assign(p,{x:21.28,z:-12.98});s.state.heading=3.77;const before=last();for(let t=0;t<40;t+=.05)s.update(.05,.05);
  console.log('BY HAND left standing',before,'->',last());expect(before-last()).toBeGreaterThan(6);
  s.destroy();
 });
 it('by hand: no stillage goes down on a barrier that still stands, and the barrier is out soon after the fork backs off',async()=>{
  const s=await inTheLane(18,0,'player'),home=SITE_LOADS[0].pad;s.auto=false;s.pace=1;s.drive=null;s.helperEnabled=s.helperReady=false;Object.assign(s.state.helper.position,{x:-34,z:22.5});
  s.state.loads[1]='yard';s.state.yardOrder=s.state.yardOrder.filter((i:number)=>i!==0).concat(1);s.state.loads[0]='return-forks';s.state.carried=0;s.state.stagePedInstalled=[16];
  const there=()=>{Object.assign(s.state.position,{x:home.center.x-1,z:home.center.z-.4});s.state.heading=home.heading+.3;s.speed=0;};there();expect(s.actorsClear(s.state.position,s.state.heading)).toBe(true);s.startLift(false);expect(s.liftAction).toBeNull();expect(s.note).toContain('take out the barrier');
  // Nobody can get at it while the fork stands over it.
  let inside=0;for(let k=0;k<400;k++){s.update(.05,.05);const b=STAGE_PED_SECTIONS[16];if(s.stagePeds.crew.some((a:any)=>Math.abs(a.root.position.x-b.x)<b.width/2&&Math.abs(a.root.position.z-b.z)<.31))inside++;}expect(s.state.stagePedInstalled).toEqual([16]);expect(inside).toBe(0);
  Object.assign(s.state.position,{x:-24,z:0});let t=0;for(;t<40&&s.state.stagePedInstalled.length;t+=.05)s.update(.05,.05);console.log('BY HAND barrier under the bay out after',t.toFixed(0));expect(s.state.stagePedInstalled).toEqual([]);
  there();s.startLift(false);expect(s.liftAction).not.toBeNull();s.destroy();
 });
 it('by hand: a machine that stands crooked by a barrier can always drive away from it, and touches none',async()=>{
  const stuck:string[]=[];let starts=0;
  for(const [load,ids] of [[0,[16]],[1,[22,23,24]]] as const)for(const side of [-.8,-.4,.4,.8])for(const turn of [-.6,-.3,.3,.6])for(const opt of [{},{round:true},{steer:'a'},{round:true,steer:'d'}]){
   const r=await driveAway(load,[...ids],-1,side,turn,opt);if(!r)continue;starts++;const at=[load,side,turn,JSON.stringify(opt)].join(' ');
   if(r.away<0||r.out<0)stuck.push(at+' stuck '+r.moved.toFixed(2));if(r.least<=0)stuck.push(at+' touches '+r.least.toFixed(2));if(r.note)stuck.push(at+' still told to back off');
  }
  console.log('DRIVE AWAY starts',starts,'wrong',stuck.length);expect(starts).toBeGreaterThan(20);expect(stuck).toEqual([]);
 },240000);
});
