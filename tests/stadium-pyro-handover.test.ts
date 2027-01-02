import * as T from 'three';
import {beforeAll,expect,it,vi} from 'vitest';
import {COMPLETE,skipAhead,finishTask,initialStadiumPyro,nextOff,openTasks,pressCue,stageOf,tasksNow,type StadiumPyroState} from '../src/nye/stadium-pyro-state';
import {BED,FLAMES,SOLID,VAN,gatherAt} from '../src/nye/stadium-pyro-plan';
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};capabilities={getMaxAnisotropy:()=>1};domElement=new FakeEl();setPixelRatio(){}setSize(){}getPixelRatio(){return 1;}getSize(v:{set(x:number,y:number):unknown}){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}render(){}compile(){}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async()=>new T.Group()}));
vi.mock('../src/site-service/event-yard-wear',async load=>({...await load<object>(),yardSky:()=>null}));
vi.mock('../src/nye/riverside-art',async load=>({...await load<object>(),kitArt:async()=>new T.Group()}));
vi.mock('../src/nye/stadium-pyro-set',async load=>{const deep=():unknown=>new Proxy(()=>{},{get:(_,k)=>k==='then'?undefined:deep(),apply:()=>undefined});return {...await load<object>(),buildGround:()=>deep()};});
class FakeEl{dataset:Record<string,string>={};style={};width=0;height=0;clientWidth=844;clientHeight=390;setAttribute(){}prepend(){}append(){}remove(){}addEventListener(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){},width:1}),set:()=>true});}}
beforeAll(()=>{Object.assign(globalThis,{window:{addEventListener(){}},document:{createElement:()=>new FakeEl(),hidden:false},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),devicePixelRatio:1,requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
/** The player has something in their hands out among the others when they say "Just watch".
 * From wherever that is, the crew have to get the rest of that step done, through nobody. */
const DT=.033,STUCK=70;
type Inside=any;
/** How the player drives: along the arrow, or off on their own for a while. */
type Way='arrow'|'left'|'right'|'back';
async function handOver(stage:string,id:string,way:Way,dawdle:number,after:number){
 const {StadiumPyroScene}=await import('../src/nye/stadium-pyro-scene');let s:StadiumPyroState={...initialStadiumPyro(57),hands:true};
 while(s.stage!==stage)s=stageOf(s)!.jobs?finishTask(s,openTasks(s)[0].id,false):pressCue(s);
 // Everything before their own piece is done, as the picture cuts to it.
 if(stage!=='push-on'&&stage!=='wheel-out')while(nextOff(s)&&nextOff(s)!.task.id!==id)s=finishTask(s,nextOff(s)!.task.id,false);
 const c=await StadiumPyroScene.create(new FakeEl() as never,s,t=>{s=finishTask(s,t,false);c.sync(s);}) as Inside;
 let held=0,gone=false,still=0,clock=0,near=9,was0=.5;const where=()=>c.crew.map((a:any,i:number)=>c.busy.has(a)?(i+1)+(c.loaded.has(a)?'!':'')+' '+a.root.position.x.toFixed(1)+','+a.root.position.z.toFixed(1):'').filter(Boolean).join(' | ');
 /** The nearest two people are, and no nearer than the player already left them. */
 const apart=()=>{let n=9;c.crew.forEach((a:any,i:number)=>c.crew.slice(i+1).forEach((o:any)=>{if(a.root.visible&&o.root.visible)n=Math.min(n,Math.hypot(a.root.position.x-o.root.position.x,a.root.position.z-o.root.position.z));}));return n;};
 while(s.stage===stage){const was=s.done.length,h=c.you;for(let n;(n=nextOff(s,c.claimed));)c.begin(n.task,n.yours&&!gone&&n.task.id===id);
  if(h&&!gone){held+=DT;const [x,z]=h.route[0],b=h.body,e=Math.atan2(x-b.x,z-b.z)-b.yaw,off=Math.atan2(Math.sin(e),Math.cos(e)),own=way!=='arrow'&&held>after*.5;
   c.hand=own?{steer:way==='left'?-.6:way==='right'?.6:0,throttle:way==='back'?-1:1,spray:false}:{steer:Math.max(-1,Math.min(1,-off*2.5)),throttle:held<dawdle?0:Math.abs(off)<.7?1:0,spray:false};if(held>=after){c.setHands(false);gone=true;was0=Math.min(.5,apart());}}
  c.time+=DT;clock+=DT;c.advance(DT);still=s.done.length===was?still+DT:0;if(s.done.includes(id)&&!gone)return null;
  if(gone)near=Math.min(near,apart());
  if(still>STUCK)return {jam:true,close:near<was0-.02,at:where(),near,clock};if(s.done.includes(id)&&gone&&still>0&&stage!=='push-on'&&stage!=='wheel-out'&&clock>90)break;}
 return {jam:false,close:near<was0-.02,at:'',near,clock};
}
/** Push-on, where most of them locked up, is tried from every moment; the rest from half of them. PYRO=1 tries all 200. */
const MOMENTS:[string,string][]=[['push-on','flame-08'],['wheel-out','flame-08'],['setup','flame-13'],['setup','flame-08'],['mats','mat-1'],['mats-out','mat-3'],['load','mat-2'],['load','flame-08'],['load','flame-13']];
for(const [stage,id] of MOMENTS)it(stage+' '+id+': however the player leaves it, the crew get it done',async()=>{
 const bad:string[]=[];let n=0,slow=0,near=9;for(const way of ['arrow','left','right','back'] as const)for(const dawdle of way==='arrow'?[0,6]:[0])for(const after of stage==='push-on'||process.env.PYRO?[1,3,5,8,12,20]:[1,5,12]){if(after<=dawdle)continue;const r=await handOver(stage,id,way,dawdle,after);if(!r)continue;n++;slow=Math.max(slow,r.clock);near=Math.min(near,r.near);if(r.jam||r.close)bad.push(way+' waits '+dawdle+' let go after '+after+(r.jam?' JAM ':' near ')+r.near.toFixed(2)+(process.env.PYRO?' '+r.at:''));}
 if(process.env.PYRO)process.stderr.write('> '+stage+' '+id+' tried '+n+' slowest '+slow.toFixed(0)+' near '+near.toFixed(2)+'\n'+bad.map(b=>'  '+b+'\n').join(''));expect(bad).toEqual([]);
},180000);
