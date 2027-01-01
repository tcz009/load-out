import * as T from 'three';
import {beforeAll,expect,it,vi} from 'vitest';
import {COMPLETE,crewTasks,finishTask,initialRiverside,nextTask,pressCue,stageOf,type RiversideState} from '../src/nye/riverside-state';
import {CONSOLE,FEED_FAR,FEED_X,FEED_Z,FENCE,GROUND,RIG,TASKS,VANS} from '../src/nye/riverside-plan';
/** The whole of NYE Riverside by the crew through the real scene: who comes how
 * near to whom, how fast anybody goes and what they go through, measured where
 * people are drawn. Only drawing, models and the page are stand-ins. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};capabilities={getMaxAnisotropy:()=>1};domElement=new FakeEl();setPixelRatio(){}setSize(){}render(){}compile(){}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async()=>new T.Group()}));
vi.mock('../src/site-service/event-yard-wear',async load=>({...await load<object>(),yardSky:()=>null}));
vi.mock('../src/nye/riverside-art',async load=>({...await load<object>(),kitArt:async()=>new T.Group()}));
class FakeEl{dataset:Record<string,string>={};style={};width=0;height=0;clientWidth=844;clientHeight=390;setAttribute(){}prepend(){}append(){}remove(){}addEventListener(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){},width:1}),set:()=>true});}}
beforeAll(()=>{Object.assign(globalThis,{window:{addEventListener(){}},document:{createElement:()=>new FakeEl(),querySelector:()=>null,hidden:false},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),devicePixelRatio:1,requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
type Person={root:T.Object3D};
type Inside={eye:{pods:T.InstancedMesh};crowd:{group:T.Object3D};pools:Record<string,Person[]>;loose:Map<string,{root:T.Object3D;roll?:T.Object3D;flat?:T.Object3D}>;fences:Map<string,{panels:T.Object3D[]}>;loaded:Set<Person>;busy:Map<Person,unknown>;begin(t:unknown,out:boolean):void;sync(s:RiversideState):void;advance(dt:number):void;claimed:string[];idle:boolean;time:number;leaving?:unknown;fire(c:number):void;clearCrews(c:boolean):Promise<void>;radioCheck():void;sendVans():Promise<void>};
/** One small step, and the longest any stage may take before it counts as jammed. */
const DT=.025,LONGEST=400,NAMES=['west 1','west 2','east 1','east 2','pyro 1','pyro 2','pyro 3','pyro 4'];
const near=(p:T.Vector3,o:T.Object3D,half:number)=>{const dx=p.x-o.position.x,dz=p.z-o.position.z,c=Math.cos(o.rotation.y),n=Math.sin(o.rotation.y),along=Math.max(-half,Math.min(half,dx*c-dz*n));return Math.hypot(dx-along*c,dz+along*n);};
/** Feet of the wheel, supply boxes, the show desk and the light rig inside its fence. */
const SOLID=[...[-4.6,4.6].map(x=>[x-.55,x+.55,-6.15,-5.05]),...[-FEED_FAR,-FEED_X,FEED_X,FEED_FAR].map(x=>[x-.3,x+.3,FEED_Z-.85,FEED_Z-.25]),[RIG.x-FENCE.pitch,RIG.x+FENCE.pitch,RIG.fence.front,GROUND.edge],[CONSOLE.x-.75,CONSOLE.x+.75,CONSOLE.z-.4,CONSOLE.z+.4]];
type Low={at:string;v:number};type Stage={seconds:number;fast:number;fastAt:string;solid:string}&Record<'people'|'kit'|'units'|'armful'|'small',Low>;
/** Whole job to the crew; one move at a time; or a player tapping every mark that is open. */
type How='whole job'|'next move'|'every mark';
async function shift(how:How,only?:string){const whole=how==='whole job';
 const {RiversideScene}=await import('../src/nye/riverside-scene');let s=initialRiverside();const scene=await RiversideScene.create(new FakeEl() as never,s,id=>{s=finishTask(s,id,false);scene.sync(s);}) as unknown as Inside;
 expect(scene.eye.pods.count).toBe(32);const place=new T.Matrix4();scene.crowd.group.traverse(o=>{if(o instanceof T.InstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,place);expect(place.elements[14]).toBeGreaterThan(GROUND.far);}});
 const seen:Record<string,Stage>={},was=new Map<number,T.Vector3>(),crew=Object.values(scene.pools).flat();let rest=0;
 const step=()=>{
  const low=()=>({v:9,at:''}),o=seen[s.stage]??={seconds:0,fast:0,fastAt:'',solid:'',people:low(),kit:low(),units:low(),armful:low(),small:low()};scene.time+=DT;scene.advance(DT);o.seconds+=DT;
  if(o.seconds>LONGEST*(whole?1:3))throw Error('Jammed in '+s.stage+' with '+s.done.length+' done: '+crew.map((a,i)=>NAMES[i]+(scene.busy.has(a)?'*':'')+(scene.loaded.has(a)?'!':'')+a.root.position.x.toFixed(1)+','+a.root.position.z.toFixed(1)).join('  '));
  const at=crew.map(a=>a.root.position.clone()),say=(p:T.Vector3)=>' at '+p.x.toFixed(1)+','+p.z.toFixed(1)+' t'+o.seconds.toFixed(1),least=(k:'people'|'kit'|'units'|'armful'|'small',v:number,what:()=>string)=>{if(v<o[k].v)o[k]={v,at:what()};};
  const units=[...TASKS.dolly,...TASKS.flame].map(t=>[t.id,scene.loose.get(t.id)!.root,t.kit==='dolly'?.45:.27] as const);
  at.forEach((p,i)=>{const w=was.get(i);if(w){const v=Math.hypot(p.x-w.x,p.z-w.z)/DT;if(v>o.fast){o.fast=v;o.fastAt=NAMES[i]+say(p);}}was.set(i,p);
   at.slice(i+1).forEach((q,j)=>{if(Math.abs(q.y-p.y)<.6)least('people',p.distanceTo(q),()=>NAMES[i]+' + '+NAMES[i+j+1]+say(p));});
   // Room between a body and a unit, from the outside of it.
   for(const [id,k,half] of units)if(Math.abs(k.position.y-p.y)<.4&&p.y<.3)least('kit',Math.hypot(k.position.x-p.x,k.position.z-p.z)-half,()=>NAMES[i]+' '+id+say(p));
   for(const v of VANS){const along=(p.x-v.x)*v.out;if(p.y<.05&&along<0&&along>-6&&Math.abs(p.z-v.z)<1)o.solid||=NAMES[i]+' in '+v.id+say(p);}
   if(SOLID.some(b=>p.x>b[0]-.1&&p.x<b[1]+.1&&p.z>b[2]-.1&&p.z<b[3]+.1))o.solid||=NAMES[i]+say(p);
   if(p.z>GROUND.edge)o.solid||=NAMES[i]+' in the river'+say(p);
   // Fence panels and rolled mats in somebody's hands, against everybody else; and small kit on the ground.
   const others=(k:T.Object3D,half:number,id:string)=>{const mine=Math.min(...at.map(q=>Math.hypot(q.x-k.position.x,q.z-k.position.z)));if(Math.hypot(p.x-k.position.x,p.z-k.position.z)>mine+1e-6)least('armful',near(p,k,half),()=>NAMES[i]+' '+id+say(p));};
   for(const [id,f] of scene.fences)f.panels.forEach((k,n)=>{if(k.position.y>.1)others(k,1.5,id+' panel '+n);});
   for(const t of TASKS.mat){const m=scene.loose.get(t.id)!;if(m.flat!.visible)continue;if(m.root.position.y>.5)others(m.root,.62,t.id);else least('small',near(p,m.root,.62),()=>NAMES[i]+' '+t.id+say(p));}
   for(const t of TASKS.extinguisher){const k=scene.loose.get(t.id)!.root;if(k.position.y<.1)least('small',Math.hypot(p.x-k.position.x,p.z-k.position.z),()=>NAMES[i]+' '+t.id+say(p));}});
  units.forEach(([a,k,h],i)=>units.slice(i+1).forEach(([b,l,g])=>{if(k.position.y<.05&&l.position.y<.05)least('units',Math.hypot(k.position.x-l.position.x,k.position.z-l.position.z)-h-g,()=>a+' '+b+say(k.position));}));
 };
 while(s.stage!==COMPLETE){
  const stage=stageOf(s)!;
  if(stage.kits){if(whole)for(const t of crewTasks(s,scene.claimed))scene.begin(t,stage.way==='out');else if(how==='every mark'||!scene.claimed.length){const t=nextTask(s,scene.claimed);if(t)scene.begin(t,stage.way==='out');}}
  else if(scene.idle&&(rest+=DT)>(stage.called?6.5:1.2)){rest=0;const c=s.cue;if(stage.called)scene.fire(c);if(stage.id==='clear'){if(c===0)scene.radioCheck();if(c===1)void scene.clearCrews(true);}if(stage.id==='made-safe')void scene.clearCrews(false);if(stage.id==='send'){void scene.sendVans();while(scene.leaving)step();}s=pressCue(s);scene.sync(s);}
  step();if(only&&seen[only]&&s.stage!==only)break;
 }
 return seen;
}
for(const how of ['whole job','next move','every mark'] as const)it(how+': nobody through anybody or anything, nobody faster than a walk',async()=>{
 const seen=await shift(how,process.env.RIVER_TO);let total=0;const kinds=[['people',.5],['kit',.18],['units',.05],['armful',.3],['small',.28]] as const;
 for(const [k,o] of Object.entries(seen)){total+=o.seconds;if(process.env.RIVER)process.stderr.write('> '+k+' '+o.seconds.toFixed(0)+'s fast '+o.fast.toFixed(2)+' ('+o.fastAt+') '+kinds.map(([n])=>n+' '+o[n].v.toFixed(2)+' ('+o[n].at+')').join(' ')+' solid '+o.solid+'\n');}
 if(process.env.RIVER)process.stderr.write('> '+how+' total '+total.toFixed(0)+'\n');
 for(const [k,o] of Object.entries(seen)){expect.soft(o.fast,k+' speed '+o.fastAt).toBeLessThan(1.67);for(const [n,least] of kinds)expect.soft(o[n].v,k+' '+n+' '+o[n].at).toBeGreaterThan(least);expect.soft(o.solid,k).toBe('');}
},120000);
