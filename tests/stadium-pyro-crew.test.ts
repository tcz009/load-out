import * as T from 'three';
import {beforeAll,expect,it,vi} from 'vitest';
import {COMPLETE,finishTask,initialStadiumPyro,openTasks,pressCue,stageOf,type StadiumPyroState} from '../src/nye/stadium-pyro-state';
/** The real scene and its fifteen crew, with only drawing, models and the page
 * stood in for. On Whole job every kit step has to finish by itself: once the
 * crew could not find the unit they were checking, and the job hung for good. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};capabilities={getMaxAnisotropy:()=>1};domElement=new FakeEl();setPixelRatio(){}setSize(){}getPixelRatio(){return 1;}getSize(v:{set(x:number,y:number):unknown}){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}render(){}compile(){}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async()=>new T.Group()}));
vi.mock('../src/site-service/event-yard-wear',async load=>({...await load<object>(),yardSky:()=>null}));
vi.mock('../src/nye/riverside-art',async load=>({...await load<object>(),kitArt:async()=>new T.Group()}));
vi.mock('../src/nye/stadium-pyro-set',async load=>{const deep=():unknown=>new Proxy(()=>{},{get:(_,k)=>k==='then'?undefined:deep(),apply:()=>undefined});return {...await load<object>(),buildGround:()=>deep()};});
class FakeEl{dataset:Record<string,string>={};style={};width=0;height=0;clientWidth=844;clientHeight=390;setAttribute(){}prepend(){}append(){}remove(){}addEventListener(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){},width:1}),set:()=>true});}}
beforeAll(()=>{Object.assign(globalThis,{window:{addEventListener(){}},document:{createElement:()=>new FakeEl(),hidden:false},ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),devicePixelRatio:1,requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
type Inside={begin(t:unknown):void;sync(s:StadiumPyroState):void;advance(dt:number):void;claimed:string[];idle:boolean;time:number;crewOut():void;crewIn():void;standBack():void};
/** Hard stop: a step that needs more than this has jammed. */
const STEP=.05,LIMIT=6000;
for(const hands of [true,false])it('the crew finish every kit step on their own, '+(hands?'taking over from the player':'just watched'),async()=>{
 const {StadiumPyroScene}=await import('../src/nye/stadium-pyro-scene');const played=new Set<string>();let s:StadiumPyroState={...initialStadiumPyro(0),hands};
 const open=(at:StadiumPyroState)=>StadiumPyroScene.create(new FakeEl() as never,at,id=>{s=finishTask(s,id,false);scene.sync(s);}) as unknown as Promise<Inside>;let scene=await open(s);
 while(s.stage!==COMPLETE){const stage=stageOf(s)!;if(!stage.jobs){s=pressCue(s);continue;}
  // Each kit step from its own saved start, as if the game had just been opened there.
  scene=await open(s);const was=s.stage;let n=0;played.add(was);
  while(s.stage===was){for(const t of openTasks(s,scene.claimed))scene.begin(t);scene.time+=STEP;scene.advance(STEP);if(++n>LIMIT)throw Error('Jammed in '+was+' with '+s.done.length+' done');}
 }
 expect([...played]).toContain('check');expect(played.size).toBeGreaterThan(6);
},20000);
