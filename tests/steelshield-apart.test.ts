import * as T from 'three';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {LOGISTICS_JOBS,crewNext,logisticsStep,newLogisticsState} from '../src/barrier/logistics-plan';
import {PedestrianActors,SITE_WALK} from '../src/render/pedestrian-actors';
import type {CrewActor} from '../src/barrier/section-carry';
/** The whole job by the crew, without a screen: the real lorry, forklifts, walks
 * and carries. Only drawing, loading and sound are left out. */
const made:{root:T.Group;pose():void}[][]=[];
vi.mock('../src/barrier/mojo-crew-actor',()=>({makeMojoCrew:(_:string,n=2)=>{const actors=Array.from({length:n},()=>({root:new T.Group(),pose(){}}));made.push(actors);return {actors,dispose(){}};}}));
vi.mock('../src/barrier/steelshield-wheel',()=>({SteelshieldWheel:class{active=false;camera=new T.PerspectiveCamera();begin(){}end(){}say(){}frame(){}resize(){}dispose(){}read(){return {throttle:0,steer:0,lift:0};}}}));
vi.mock('../src/render/fleet-glb',()=>({loadFleetGlb:async()=>({root:new T.Group(),setPaint(){},setShadows(){},dispose(){}})}));
const machine=()=>({root:new T.Group(),mount:new T.Group(),driver:{root:new T.Group(),setFirstPerson(){}},pose(){},sync(){},sound(){},start(){},stop(){},horn(){},dispose(){}});
vi.mock('../src/barrier/truck-forklift',()=>({TruckForklift:{create:async()=>machine()}}));
vi.mock('../src/plant/manual-forklift',()=>({ManualForklift:{create:async()=>machine()}}));
vi.mock('../src/render/crew-skin',()=>({loadCrewSkin:async()=>null}));
beforeAll(()=>{vi.stubGlobal('matchMedia',()=>({matches:false}));const kept=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>kept.set(k,v)});});
const job=LOGISTICS_JOBS.find(j=>j.id==='shield-stillage')!,dt=1/40;
type Near={least:number;where:string;jump:number;jumped:string};
async function shift(hands:'drive'|'watch'):Promise<Near>{
 const {SteelshieldScene}=await import('../src/barrier/steelshield-scene');made.length=0;
 const loop={stop(){},setVolume(){},setRate(){}},audio={playYard:async()=>{},startYardLoop:()=>loop},pieces=new Map(job.slots.map(s=>[s.id,new T.Group()] as const));
 const scene=new SteelshieldScene({scene:new T.Scene(),root:{dataset:{}} as never,audio:audio as never,job,pieces,kit:()=>new T.Group(),people:new PedestrianActors(),view:{} as never,canvas:{} as never,exit(){},stage(){},crew(){}});
 scene.choose(hands);await scene.load();let s=newLogisticsState(job);scene.sync(s);
 const [pair,[driver]]=made as unknown as [CrewActor[],CrewActor[]],near:Near={least:9,where:'',jump:0,jumped:''},was=pair.map(a=>a.root.position.clone()),shown=pair.map(()=>false);
 const look=()=>{const here=[...pair,driver].filter(a=>a.root.visible).map(a=>a.root.position),at=s.phase+' '+(s.active??'');
  here.forEach((a,i)=>here.slice(i+1).forEach(b=>{const d=Math.hypot(a.x-b.x,a.z-b.z);if(d<near.least)Object.assign(near,{least:d,where:at+' at '+a.x.toFixed(2)+','+a.z.toFixed(2)});}));
  pair.forEach((a,i)=>{const p=a.root.position,d=shown[i]&&a.root.visible?Math.hypot(p.x-was[i].x,p.z-was[i].z):0;if(d>near.jump)Object.assign(near,{jump:d,jumped:at+' person '+i+' to '+p.x.toFixed(2)+','+p.z.toFixed(2)});was[i].copy(p);shown[i]=a.root.visible;});};
 const settle=(limit=400)=>{let t=0;do{if(scene.driving&&!scene.crewDriving)scene.crewDrive(true);scene.update(dt);look();t+=dt;if(t>limit)throw new Error('Stuck in '+s.phase+' '+s.active);}while(scene.busy);};
 for(let i=0;i<200&&s.phase!=='complete';i++){
  const a=crewNext(job,s)!,before=s,r=logisticsStep(job,s,a);expect(r.issue).toBeUndefined();s=r.state;
  // As the shift itself hands each action on.
  if(a.type==='delivery'||a.type==='return-rack')scene.unload(before);else if(a.type==='collect'||a.type==='dispatch')scene.reload(a.type==='dispatch');else if(a.type==='fit')scene.fit(a.slot);else if(a.type==='return'&&before.active)scene.strike(before.active);
  scene.sync(s);settle();
 }
 expect(s.phase).toBe('complete');expect(s.mistakes).toBe(0);scene.dispose();return near;
}
describe('Steelshield crew over the whole job',()=>{
 for(const hands of ['drive','watch'] as const)it('nobody walks through anybody, jumps, or goes faster than a walk, with the forklift on '+hands,async()=>{
  const near=await shift(hands);
  expect(near.least,near.where).toBeGreaterThan(.45);/* metres a second at 1x; the bit over a walk is one step on a corner */expect(near.jump/dt,near.jumped).toBeLessThan(SITE_WALK+.25);
 },60000);
});
