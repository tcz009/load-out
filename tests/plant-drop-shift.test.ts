/** The whole Forklift Pair job, played through the real scene class: its own
 * buttons, crew scripts, forklift controller and saves, on the real models'
 * node trees. Only drawing, sound and the page are stand-ins, so this proves
 * the job runs and nothing gets stuck. It says nothing about how it looks. */
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {BAY} from '../src/site-service/forklift-pair';
/* See-through controls are looks only, and played in real browsers. */vi.mock('../src/plant/glass-controls',()=>({GLASS:{},PIT_GLASS:{},GlassControls:class{place(){}}}));
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{shadowMap={};domElement=new FakeEl('canvas');setPixelRatio(){}setSize(){}render(){}getPixelRatio(){return 1;}getSize(v:any){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/render/fleet-glb',async load=>{const real=await load<typeof import('../src/render/fleet-glb')>();return {...real,loadFleetGlb:async(code:'F25'|'SF44')=>new real.FleetGlb(code,tree(code==='F25'?'public/assets/models/forklifts/counterbalance.glb':'public/assets/models/flatbeds/stepframe.glb'),{} as never)};});
vi.mock('../src/render/crew-skin',async load=>({...await load<object>(),loadCrewSkin:async()=>null}));
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async(url:string)=>tree('public/'+url.replace(/^.*?(assets\/)/,'$1').replace(/\?.*/,''))}));
vi.mock('../src/truss/kit-models',async load=>({...await load<object>(),loadKitModels:async()=>{},kitModel:()=>new T.Group()}));
vi.mock('../src/barrier/barrier-venues',async load=>({...await load<object>(),logisticsBarrierVenue:()=>({sky:'#fff',ground:'#888',lane:'#999'}),buildBarrierVenue:()=>new T.Group()}));
vi.mock('../src/render/event-scenery',async load=>({...await load<object>(),woodland:()=>({group:new T.Group(),owned:[]})}));
vi.mock('../src/barrier/training-kit-art',async load=>({...await load<object>(),trainingKitArt:()=>new T.Group()}));
vi.mock('../src/barrier/working-site-visuals',async load=>({...await load<object>(),dressSurface(){}}));
vi.mock('../src/venues/creative-career',async load=>({...await load<object>(),markCrew(){}}));
vi.mock('../src/render/day-look/job-look',()=>({lookReady:async()=>{},JobLook:class{dress(){}frame(){}dispose(){}}}));
vi.mock('../src/game/chapter-voice',()=>({ChapterVoice:class{enter(){}reset(){}destroy(){}}}));
/** Names and places of every node in a shipped model, without its surfaces. */
function tree(file:string){
 const b=readFileSync(file),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as {scene?:number;scenes:{nodes:number[]}[];nodes:{name?:string;children?:number[];translation?:number[];rotation?:number[];scale?:number[];mesh?:number}[]};
 const make=(i:number):T.Object3D=>{const n=j.nodes[i],o=n.mesh===undefined?new T.Group():new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshStandardMaterial());o.name=n.name??'';if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);for(const c of n.children??[])o.add(make(c));return o;};
 const g=new T.Group();for(const n of j.scenes[j.scene??0].nodes)g.add(make(n));return g;
}
class FakeEl{
 dataset:Record<string,string>={};style={setProperty(){}};hidden=false;textContent='';innerHTML='';className='';width=0;height=0;clientWidth=1280;clientHeight=720;
 classList={add(){},remove(){},toggle(){}};get children(){return [this.querySelector('1st'),this.querySelector('2nd')];}private found=new Map<string,FakeEl>();constructor(readonly tagName:string){}
 querySelectorAll(){return [];}
 querySelector(s:string){let e=this.found.get(s);if(!e)this.found.set(s,e=new FakeEl(s));return e;}
 append(){}remove(){}setAttribute(){}addEventListener(){}focus(){}getContext(){return new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});}
}
const saved=new Map<string,string>();
beforeAll(()=>{Object.assign(globalThis,{document:{createElement:(t:string)=>new FakeEl(t),addEventListener(){},hidden:false,body:null,activeElement:null},window:{addEventListener(){}},ResizeObserver:class{observe(){}disconnect(){}},devicePixelRatio:1,localStorage:{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v);},removeItem:(k:string)=>{saved.delete(k);}}});});
const loop={stop(){},setRate(){},setVolume(){}},audio={getSettings:()=>({musicVolume:1,ambienceVolume:1,sfxVolume:1,voiceVolume:1}),setMusicCue(){},setAmbience(){},preloadYard:async()=>{},playYard:async()=>true,startYardLoop:()=>loop,stopAllYard(){},play(){}};
type Inside={root:FakeEl;press(k:string,v:string):void;update(a:number,b?:number):void;destroy():void;state:import('../src/site-service/forklift-pair').PairState;prompt:string;straps:Map<string,{root:T.Object3D}>;bottles:Map<string,T.Object3D>;scripts:unknown[];scene:T.Scene;assistOn:boolean};
const open=async()=>{const {PlantDropShift}=await import('../src/site-service/plant-drop-shift');return await PlantDropShift.create(new FakeEl('host') as never,audio as never,()=>{}) as unknown as Inside;};
const people=(s:Inside)=>[...(s as unknown as {crew:{actors:{root:T.Group}[]};own:{actors:{root:T.Group}[]}}).crew.actors,...(s as unknown as {own:{actors:{root:T.Group}[]}}).own.actors].map(a=>a.root.position.toArray().map(n=>n.toFixed(2)).join('/')).join('  ');
/** Watches every small step from inside: how near any two people on the same level come, and to the forklift they are not on. */
const near={least:9,where:''},low=new Set<string>();let ridden=0;
const watch=(s:Inside)=>{const j=s as unknown as {verbs:{tick(dt:number):void};crew:{actors:{root:T.Group}[]};own:{actors:{root:T.Group}[]};at:'lower-3'|'lower-2'|null;trucks:Record<string,{motion:import('../src/plant/forklift-motion').ForkliftMotion}>},tick=j.verbs.tick.bind(j.verbs);
 j.verbs.tick=dt=>{tick(dt);
  // Rule 70: on the open ground with nothing on them, the forks ride up a bit.
  if(j.at){const m=j.trucks[j.at].motion,p=m.pose,home=BAY[j.at],far=(q:{x:number;z:number},d:number)=>Math.hypot(p.x-q.x,p.z-q.z)>d;if(Math.abs(p.speed)>1.2&&!m.lie.y&&!m.carrying&&far(home,3.6)&&s.state.loads.every(l=>far(l.pose,5.4))){ridden++;if(p.fork<.3)low.add([s.root.dataset.task,j.at,p.x.toFixed(1),p.z.toFixed(1),p.fork.toFixed(2)].join(' '));}}
  const all=[...j.crew.actors,...j.own.actors].map(a=>a.root);all.forEach((a,i)=>all.slice(i+1).forEach((b,n)=>{if(!a.visible||!b.visible||Math.abs(a.position.y-b.position.y)>1)return;const d=Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);if(d<near.least)Object.assign(near,{least:d,where:'person '+i+' and '+(i+1+n)+' at '+a.position.x.toFixed(2)+','+a.position.z.toFixed(2)+' in '+s.root.dataset.task+' '+s.root.dataset.machine});}));};return s;};
const seeds:Record<string,string>={};
describe('Forklift Pair, played through',()=>{
 it('runs from arrival to departure by its own buttons, and carries on after leaving part way',async()=>{
  const {stock}=await import('../src/site-service/forklift-pair');let s=watch(await open()),t=0,quiet=0;const seen:string[]=[],lines=new Set<string>();let last='',left=0;
  while(s.root.dataset.task!=='complete'||s.root.dataset.busy==='true'){
   s.update(.1);t+=.1;quiet+=.1;const d=s.root.dataset,key=d.task+' '+d.machine+' '+d.stock;if(d.driving==='true'&&!s.assistOn)s.press('assist','');
   lines.add(s.prompt);const now=JSON.stringify([d.task,d.machine,d.busy,d.driving,s.state.yard.trailer,Object.values(s.state.yard.straps),s.state.bottles,s.state.loads.map(l=>l.at)]);if(now!==last){last=now;quiet=0;}
   if(quiet>75)throw new Error('Stuck for 75 s at '+key+': '+s.prompt+' '+(d.fork??'')+' after '+seen.join(' > ')+' | '+s.state.yard.trailer+' '+JSON.stringify(s.state.yard.straps)+' crew '+people(s));
   if(seen.at(-1)!==d.task+':'+d.machine){seen.push(d.task+':'+d.machine);(s as unknown as {keep():void}).keep(),seeds[d.task+(d.machine?'-'+d.machine:'')]=[...saved.values()][0];}
   expect(stock(s.state).right).toBe(true);
   if(d.busy==='false'&&d.driving==='false'&&d.task!=='complete')s.press('go','');
   // Leave and come back twice in the middle of things.
   if(left===0&&d.task==='off'&&d.driving==='true'&&Number(d.fork?.split(',')[1])<-15||left===1&&d.task==='strap'&&Object.values(s.state.yard.straps).filter(v=>v==='fitted').length===6){left++;s.press('exit','');const before=JSON.stringify(s.state.yard);s.destroy();s=watch(await open());expect(JSON.stringify(s.state.yard)).toBe(before);}
  }
  if(process.env.PLANT_DROP_SEEDS)writeFileSync(process.env.PLANT_DROP_SEEDS,JSON.stringify(seeds));expect(left).toBe(2);expect(seen).toEqual(['arrive:','open:','unstrap:lower-3','off:lower-3','unstrap:lower-2','off:lower-2','unstrap:neck-1','off:neck-1','swap:lower-3','work:lower-3','work:lower-2','return:','on:neck-1','strap:neck-1','on:lower-2','strap:lower-2','on:lower-3','strap:lower-3','close:','complete:']);
  expect([...lines].filter(l=>/cannot get|Waiting for the ramp|Mind that|in the way/.test(l))).toEqual([]);expect(ridden).toBeGreaterThan(200);expect([...low].slice(0,8)).toEqual([]);expect(near.least,near.where).toBeGreaterThan(.45);console.log('JOB '+(t/60).toFixed(1)+' min at 1x with assist');
 });
 it('carries on from the very moment each stage begins',async()=>{
  expect(Object.keys(seeds).length).toBeGreaterThan(18);
  for(const [name,save] of Object.entries(seeds)){if(name==='complete')continue;
   saved.clear();saved.set('loadout.plant-drop.forklift-pair.v1',save);const s=await open(),was=s.root.dataset.task+':'+s.root.dataset.machine,told=new Set<string>();let t=0;
   while(s.root.dataset.task+':'+s.root.dataset.machine===was){s.update(.1);t+=.1;const d=s.root.dataset;told.add(s.prompt);if(t>200)throw new Error('Reopened at '+name+' and never got past it: '+[...told].join(' | '));if(d.driving==='true'){if(!s.assistOn)s.press('assist','');}else if(d.busy==='false')s.press('go','');}
   expect([...told].filter(l=>/ first\.$/.test(l)),name).toEqual([]);s.destroy();
  }
 });
});
