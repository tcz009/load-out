import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {LOGISTICS_JOBS,type LogisticsJob} from '../src/barrier/logistics-plan';
import {logisticsWidth,slotYaw} from '../src/barrier/logistics-plan';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
import {SITE_WALK} from '../src/render/pedestrian-actors';
/** Every barrier carrier but Steelshield (which has its own crew and test), the
 * whole job by the crew through the real shift: who comes how near to whom, how
 * fast anybody goes, and what they go through. Only drawing, sound, the page and
 * the surfaces of the models are stand-ins. It says nothing about how it looks. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};domElement=new FakeEl('canvas');setPixelRatio(){}setSize(){}render(){}getPixelRatio(){return 1;}getSize(v:any){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/render/vehicle-model',async load=>{const real=await load<typeof import('../src/render/vehicle-model')>();return {...real,VehicleRig:class{root=new T.Group();vehicle;constructor(d:{grid:number[]}){this.vehicle=d;}setCameraSide(){}setDoorOpenness(){}setDriving(){}update(){}dispose(){}async loadFleetModel(){return true;}getFleetState(){return {status:'glb'};}}};});
vi.mock('../src/forklift/forklift-rigs',async load=>{const real=await load<typeof import('../src/forklift/forklift-rigs')>();return {...real,buildForklift:(...a:Parameters<typeof real.buildForklift>)=>{const f=real.buildForklift(...a);Object.assign(f,{fleet:{status:'glb'},loadFleetModel:async()=>true,syncFleet(){}});return f;}};});
vi.mock('../src/truss/kit-models',async load=>({...await load<object>(),loadKitModels:async()=>{},kitModel:()=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(1.2,1,1.4),new T.MeshStandardMaterial()));return g;}}));
// The pair are the real people, skin and all.
vi.mock('../src/render/crew-skin',async load=>{const real=await load<typeof import('../src/render/crew-skin')>(),have=new Map<string,Promise<unknown>>();return {...real,loadCrewSkin:(id:keyof typeof real.CREW_SKINS)=>{if(!have.has(id))have.set(id,new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+real.CREW_SKINS[id])),'').then(real.readCrewTemplate));return have.get(id)!;}};});
vi.mock('../src/venues/creative-career',async load=>({...await load<object>(),markCrew(){}}));
vi.mock('../src/render/day-look/job-look',()=>({lookReady:async()=>{},shadeOf:()=>[],JobLook:class{dress(){}frame(){}dispose(){}}}));
vi.mock('../src/game/chapter-voice',()=>({ChapterVoice:class{enter(){}reset(){}destroy(){}}}));
class FakeEl{
 dataset:Record<string,string>={};style={setProperty(){},left:'',top:''};hidden=false;textContent='';innerHTML='';className='';width=0;height=0;clientWidth=1280;clientHeight=720;isConnected=true;
 classList={add(){},remove(){},toggle(){}};private found=new Map<string,FakeEl>();constructor(readonly tagName:string){}
 querySelectorAll(){return [];}querySelector(s:string){let e=this.found.get(s);if(!e)this.found.set(s,e=new FakeEl(s));return e;}
 getBoundingClientRect(){return {left:0,right:0,top:0,bottom:0,width:0,height:0};}
 append(){}prepend(){}remove(){}setAttribute(){}addEventListener(){}focus(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});}
}
const saved=new Map<string,string>();
beforeAll(()=>{Object.assign(globalThis,{document:{createElement:(t:string)=>new FakeEl(t),addEventListener(){},hidden:false,body:null,activeElement:null},window:{addEventListener(){}},ResizeObserver:class{observe(){}disconnect(){}},devicePixelRatio:1,matchMedia:()=>({matches:false}),localStorage:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v);},removeItem:(k:string)=>{saved.delete(k);}}});});
const loop={stop(){},setRate(){},setVolume(){}},audio=new Proxy({getSettings:()=>({}),playYard:async()=>true,startYardLoop:()=>loop} as Record<string,unknown>,{get:(t,k)=>t[k as string]??(()=>undefined)});
type Person={root:T.Object3D};
type Box={x:number;z:number;yaw:number;hx:number;z0:number;z1:number};
/** Do two turned boxes share any ground? */
const over=(a:Box,b:Box)=>{const corners=(q:Box)=>[[-q.hx,q.z0],[q.hx,q.z0],[q.hx,q.z1],[-q.hx,q.z1]].map(([x,z])=>[q.x+x*Math.cos(q.yaw)+z*Math.sin(q.yaw),q.z-x*Math.sin(q.yaw)+z*Math.cos(q.yaw)]),A=corners(a),B=corners(b);return [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2].every(t=>{const on=(c:number[])=>c[0]*Math.cos(t)-c[1]*Math.sin(t),p=A.map(on),q=B.map(on);return Math.min(...p)<Math.max(...q)-.01&&Math.min(...q)<Math.max(...p)-.01;});};
type Inside={fork:{root:T.Object3D};rack:T.Object3D;gateRack:T.Object3D|null;job:LogisticsJob;crew:Person[];mojoCrew?:{actors:Person[]};state:{placed:readonly string[];phase:string;active:string|null;mistakes:number};turn:{press(k:string):unknown;on:boolean};leaving:unknown;working:boolean;fleetReady:boolean;advance(dt:number):void;pedestrianSolids(skip?:string):PedestrianSolid[];update(dt:number):void;motion:{carrier?:string;kind:string;slot?:{id:string};pair?:{stage:string;stalls:number;x:number;z:number;gripped:boolean;y:number}}|null;proper?:{ready:Promise<void>;skin(who:string):Body|null}|null;destroy():void};
type Body={root:T.Object3D;actor:{root:T.Object3D};sink:number};
/** The pair bending down: metres a second at the hips, and the lowest point of legs and boots over what they stand on. */
type Low={hips:number;hipsAt:string;legs:number;legsAt:string;boots:number;bootsAt:string;frames:number};
const PARTS=new WeakMap<T.Object3D,{leg:[T.SkinnedMesh,number][];boot:[T.SkinnedMesh,number][]}>();
function parts(root:T.Object3D){let p=PARTS.get(root);if(p)return p;p={leg:[],boot:[]};root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far/.test(o.name))return;const {skinIndex,skinWeight}=o.geometry.attributes;for(let i=0;i<skinIndex.count;i++){let most=0,main='';for(let k=0;k<4;k++){const w=skinWeight.getComponent(i,k);if(w>most){most=w;main=o.skeleton.bones[skinIndex.getComponent(i,k)].name;}}if(/^(foot|toe)/.test(main))p!.boot.push([o,i]);else if(/^(thigh|shin|hips)/.test(main))p!.leg.push([o,i]);}});PARTS.set(root,p);return p;}
const lowest=(list:readonly [T.SkinnedMesh,number][])=>{const p=new T.Vector3();let y=9;for(const [m,i] of list)y=Math.min(y,m.localToWorld(m.getVertexPosition(i,p)).y);return y;};
type Seen={low:Low;inside:number;through:string;stalls:number;stuck:string;apart:number;least:number;where:string;fast:number;fastest:string;/** radians a second */spin:number;spun:string;seconds:number;/** the same on the player's own clock */clock:number;phase:string;mistakes:number;/** the forklift: metres and radians a second, and what it is standing in */fork:number;forkAt:string;turn:number;hits:string[]};
/** `picture` is how long one picture lasts, in seconds. */
async function shift(job:LogisticsJob,picture=.025):Promise<Seen>{
 saved.clear();const {LogisticsShift}=await import('../src/barrier/logistics-shift') as unknown as {LogisticsShift:new(h:unknown,a:unknown,e:()=>void,j:LogisticsJob)=>Inside};
 const s=new LogisticsShift(new FakeEl('host'),audio,()=>{},job);for(let i=0;i<20&&!s.fleetReady;i++)await Promise.resolve();expect(s.fleetReady).toBe(true);await s.proper?.ready;const hipWas:(number|null)[]=[null,null];let frame=0;
 const people=()=>[...s.crew,...s.mojoCrew?.actors??[]].map(p=>p.root),was=new Map<T.Object3D,T.Vector3>(),way=new Map<T.Object3D,number>(),seen:Seen={low:{hips:0,hipsAt:'',legs:9,legsAt:'',boots:9,bootsAt:'',frames:0},inside:0,through:'',stalls:0,stuck:'',apart:0,least:9,where:'',fast:0,fastest:'',spin:0,spun:'',seconds:0,clock:0,phase:'',mistakes:0,fork:0,forkAt:'',turn:0,hits:[]},step=s.advance.bind(s);
 const plant=(dt:number,was:{x:number;z:number;yaw:number;on:boolean})=>{
  const f=s.fork.root,m=s.motion,at=s.state.phase+' '+(m?.kind??'')+' '+(m?.carrier??'');if(!f.visible)return;
  if(was.on){const v=Math.hypot(f.position.x-was.x,f.position.z-was.z)/dt,w=Math.abs(Math.atan2(Math.sin(f.rotation.y-was.yaw),Math.cos(f.rotation.y-was.yaw)))/dt;if(v>seen.fork)Object.assign(seen,{fork:v,forkAt:at});seen.turn=Math.max(seen.turn,w);}
  const box=(o:T.Object3D,hx:number,hz:number):Box=>({x:o.position.x,z:o.position.z,yaw:o.rotation.y,hx,z0:-hz,z1:hz}),body:Box={x:f.position.x,z:f.position.z,yaw:f.rotation.y,hx:.62,z0:-1.45,z1:1.45},forks:Box={...body,hx:.38,z0:1.45,z1:2.67};
  const main=box(s.rack,job.mode==='queue'?.9:.63,.7),gate=s.gateRack&&box(s.gateRack,job.id==='arena-mega-exit'?2.3:1.175,Math.max(2.45,job.slots.filter(q=>/gate|mega|runner/.test(q.kind)).length*1.3)/2),mine=m?.kind==='forklift'||m?.kind==='drive'?m.carrier==='gate'?'gate':'main':m?.kind==='tin'||s.leaving?'main':'';
  const hit=(what:string)=>{if(!seen.hits.includes(at+': '+what))seen.hits.push(at+': '+what);};
  if(gate&&s.rack.visible&&s.gateRack!.visible&&over(main,gate))hit('one carrier in the other');
  for(const [name,part] of [['forklift',body],['forks',forks]] as const){if(s.rack.visible&&(mine!=='main'||part===body)&&over(part,main))hit(name+' in the main carrier');if(gate&&s.gateRack!.visible&&(mine!=='gate'||part===body)&&over(part,gate))hit(name+' in the gate carrier');
   for(const q of job.slots)if(s.state.placed.includes(q.id)&&q.id!==m?.slot?.id&&over(part,{x:q.x,z:q.z,yaw:slotYaw(q),hx:logisticsWidth(q.kind)/2,z0:-.09,z1:.09}))hit(name+' in '+q.id);
   for(const p of people())if(p.visible&&over(part,{x:p.position.x,z:p.position.z,yaw:0,hx:.2,z0:-.2,z1:.2}))hit(name+' in somebody');}
 };
 const bent=(dt:number)=>{frame++;['jake','colin'].forEach((who,i)=>{const k=s.proper?.skin(who),pair=s.motion?.pair;if(!k||!pair||!k.actor.root.visible){hipWas[i]=null;return;}const l=seen.low,at=who+' '+s.state.phase+' '+s.motion!.slot!.id+' '+pair.stage+' piece '+pair.y.toFixed(2),ground=k.actor.root.position.y,y=(k.root.updateWorldMatrix(true,true),k.root.getObjectByName('thighL')!.getWorldPosition(new T.Vector3()).y+k.root.getObjectByName('thighR')!.getWorldPosition(new T.Vector3()).y)/2-ground,v=hipWas[i]===null?0:Math.abs(y-hipWas[i]!)/dt;hipWas[i]=y;if(v>l.hips)Object.assign(l,{hips:v,hipsAt:at});
  if(k.sink<.05||frame%2)return;l.frames++;const p=parts(k.root),leg=lowest(p.leg)-ground,boot=lowest(p.boot)-ground;if(leg<l.legs)Object.assign(l,{legs:leg,legsAt:at});if(boot<l.boots)Object.assign(l,{boots:boot,bootsAt:at});});};
 s.advance=dt=>{const f=s.fork.root,stood={x:f.position.x,z:f.position.z,yaw:f.rotation.y,on:f.visible};const from=people().map(p=>p.visible);step(dt);seen.seconds+=dt;plant(dt,stood);const at=s.state.phase+' '+(s.state.active??'')+' '+(s.motion?.kind??'')+' '+(s.motion?.pair?.stage??'');const c=s.motion?.pair;if(c&&c.stalls>seen.stalls){seen.stalls=c.stalls;if(!seen.stuck)seen.stuck=at+' piece '+c.x.toFixed(2)+','+c.z.toFixed(2)+' people '+people().map(p=>p.position.x.toFixed(2)+','+p.position.z.toFixed(2)).join(' ');}if(c?.stage==='Carry together')people().filter(p=>p.visible).forEach(p=>{seen.apart=Math.max(seen.apart,Math.hypot(p.position.x-c.x,p.position.z-c.z));});
  const solid=s.pedestrianSolids(s.motion?.slot?.id);for(const p of people())if(p.visible&&!pedestrianClear(p.position,solid,.1)){seen.inside++;if(!seen.through)seen.through=at+' in '+solid.filter(b=>!pedestrianClear(p.position,[b],.1)).map(b=>b.id).join()+' at '+p.position.x.toFixed(2)+','+p.position.z.toFixed(2);}
  people().forEach((p,i)=>{const w=was.get(p);if(w&&from[i]&&p.visible){const v=Math.hypot(p.position.x-w.x,p.position.z-w.z)/dt;if(v>seen.fast)Object.assign(seen,{fast:v,fastest:at+' person '+i+' to '+p.position.x.toFixed(2)+','+p.position.z.toFixed(2)});const y=p.rotation.y-(way.get(p)??p.rotation.y),t=Math.abs(Math.atan2(Math.sin(y),Math.cos(y)))/dt;if(t>seen.spin)Object.assign(seen,{spin:t,spun:at+' person '+i});}was.set(p,p.position.clone());way.set(p,p.rotation.y);
   for(const q of people().slice(i+1))if(p.visible&&q.visible){const d=Math.hypot(p.position.x-q.position.x,p.position.z-q.position.z);if(d<seen.least)Object.assign(seen,{least:d,where:at+' at '+p.position.x.toFixed(2)+','+p.position.z.toFixed(2)});}});};
 s.turn.press('crew-whole');let t=0;for(;t<4000&&(s.state.phase!=='complete'||s.working);t+=picture){const before=seen.seconds;s.update(picture);if(seen.seconds>before)bent(seen.seconds-before);if(!s.turn.on&&s.state.phase!=='complete')throw new Error('The crew gave up in '+s.state.phase);}
 Object.assign(seen,{clock:t,phase:s.state.phase,mistakes:s.state.mistakes});s.destroy();return seen;
}
/** The jobs in three files that run side by side: this one, and -2 and -3, which set the part and load it. Each slow-phone job sits in its own part,
 * with its ordinary run, so that one is played once and not twice. */
const SLOW_PHONE=['surge-stillage','arena-cable','festival-drawing-pit'],ALL=LOGISTICS_JOBS.filter(j=>j.id!=='shield-stillage'&&j.id!=='pit-stillage'),REST=ALL.filter(j=>!SLOW_PHONE.includes(j.id));
const PART=(globalThis as {carriersPart?:number}).carriersPart??0,mine=ALL.filter(j=>(SLOW_PHONE.includes(j.id)?SLOW_PHONE.indexOf(j.id):REST.indexOf(j)%3)===PART);
const played=new Map<string,Promise<Seen>>(),ordinary=(job:LogisticsJob)=>{let p=played.get(job.id);if(!p)played.set(job.id,p=shift(job));return p;};
describe('The barrier carriers, whole job by the crew',()=>{
 for(const job of mine)it(job.id+': nobody through anybody, nobody faster than a walk',async()=>{
  const s=await ordinary(job);if(process.env.CARRIERS)process.stderr.write('> '+job.id+' '+JSON.stringify(s)+'\n');expect(s.phase).toBe('complete');expect(s.mistakes).toBe(0);expect(s.stalls,s.stuck).toBe(0);expect(s.inside,s.through).toBe(0);expect(s.apart).toBeLessThan(2);expect(s.least,s.where).toBeGreaterThan(.45);expect(s.fast,s.fastest).toBeLessThan(SITE_WALK+.25);expect(s.spin,s.spun).toBeLessThan(4.19);
  expect(s.hits).toEqual([]);expect(s.fork,s.forkAt).toBeLessThan(3.6);expect(s.turn).toBeLessThan(2.2);
 });
 // A slow phone runs the same small steps, only more of them a picture: nobody may spin, rush or pass through anything there either.
 for(const job of mine.filter(j=>SLOW_PHONE.includes(j.id)))it(job.id+': the same at five pictures a second, and it takes no longer',async()=>{
  const quick=await ordinary(job),s=await shift(job,.2);console.log('FIVE A SECOND',job.id,'turns',quick.spin.toFixed(2),s.spin.toFixed(2),'walks',quick.fast.toFixed(2),s.fast.toFixed(2),'takes',quick.clock.toFixed(0),s.clock.toFixed(0),'closest',s.least.toFixed(2));
  expect(s.phase).toBe('complete');expect(s.mistakes).toBe(0);expect(s.stalls,s.stuck).toBe(0);expect(s.inside,s.through).toBe(0);expect(s.least,s.where).toBeGreaterThan(.45);expect(s.fast,s.fastest).toBeLessThan(SITE_WALK+.25);expect(s.spin,s.spun).toBeLessThan(4.19);expect(s.hits).toEqual([]);expect(s.fork,s.forkAt).toBeLessThan(3.6);expect(s.clock).toBeLessThan(quick.clock*1.05+2);
 });
});
