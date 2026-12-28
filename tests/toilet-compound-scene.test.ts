import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
/** The whole shift, played by a robot with the real sticks, without a picture:
 * who stands where, what is in whose hands and what the machine runs into. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{domElement={setAttribute(){},remove(){}};shadowMap={};info={render:{calls:0,triangles:0}};setPixelRatio(){}setSize(){}render(){}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/barrier/working-site-visuals',()=>({dressSurface(){}}));vi.mock('../src/site-service/event-yard-wear',()=>({yardSky:()=>null}));vi.mock('../src/render/event-scenery',async()=>{const t=await import('three');return {woodland:()=>({group:new t.Group(),owned:[]})};});
vi.mock('../src/toilets/toilet-art',async()=>{const t=await import('three'),g=()=>{const o=new t.Group();o.add(new t.Mesh(new t.BoxGeometry(.1,.1,.1),new t.MeshStandardMaterial()));return o;},unit=(x:number,z:number)=>({body:g(),door:g(),hinge:new t.Vector3(x,0,z)});return {TOILET_CLOTHES:{},dress(){},dressDriver(){},sprayMarks:()=>new t.Group(),loadToiletArt:async()=>({units:{wc:unit(-.47,.54),access:unit(-.81,.71),urinal:{body:g(),door:null,hinge:new t.Vector3()}},panel:g(),block:g(),clip:g(),cloth:g(),ties:g(),basin:g(),ibc:g(),driver:g()})};});
vi.mock('../src/plant/manual-forklift',async()=>{const t=await import('three');return {ManualForklift:{create:async()=>({root:new t.Group(),sync(){},view:()=>({eye:new t.Vector3(0,3,0),target:new t.Vector3(),fov:50}),setOperatorVisible(){},start(){},stop(){},sound(){},horn(){},dispose(){}})}};});
import {ForkliftAssist,overlaps} from '../src/plant/forklift-motion';
import {DEEP,HALF,SHIFTS} from '../src/toilets/toilet-plan';
import {COMPLETE,finishTask,initialToilets,nextOff,setDown,startShift,tasksNow,type ToiletState} from '../src/toilets/toilet-state';
import {homeFor,trip} from '../src/toilets/toilet-run';
import {ToiletScene} from '../src/toilets/toilet-scene';
beforeAll(()=>{const el=()=>({className:'',textContent:'',style:{},dataset:{},clientWidth:390,clientHeight:500,classList:{add(){},remove(){}},setAttribute(){},prepend(){},append(){},remove(){}});Object.assign(globalThis,{document:{hidden:false,createElement:el},window:globalThis,devicePixelRatio:1,ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
async function play(n:number,hands:boolean){
 vi.useFakeTimers();let state:ToiletState={...startShift(initialToilets({finished:[1,2],hands},n),n),finished:[]};let robot:ForkliftAssist|null=null,t=0,idle=0,last='';const host=document.createElement('div'),s=await ToiletScene.create(host,state,{} as never) as any,mine=new Set<string>(),notes:string[]=[],events:Record<string,number>={};const note=(t:string)=>{if(!notes.includes(t)&&notes.length<40)notes.push(t);};
 const log:string[]=[];s.onEvent=(e:string)=>{events[e]=(events[e]??0)+1;if(/pickup|knock|over|up/.test(e))log.push(t.toFixed(0)+' '+e+' '+(s.motion.bump??'')+' '+s.motion.pose.x.toFixed(1)+','+s.motion.pose.z.toFixed(1));};s.onDrop=(u:any,d:any,by:boolean)=>{log.push(t.toFixed(0)+' drop '+u.id+' '+d.result+' '+d.off.toFixed(2)+' '+d.turn.toFixed(2));const was=state.done.length;state=setDown(state,u,d,by);if(state.done.length===was&&state.stage==='place')note('dropped '+u.id+' '+d.result);s.sync(state);};s.onDone=(id:string)=>{state=finishTask(state,id,mine.delete(id));s.sync(state);};
 const spent:Record<string,number>={},was=new Map<any,[number,number]>();
 for(;state.stage!==COMPLETE&&t<1500;t+=1/30){
  const dt=1/30,stage=state.stage;spent[stage]=(spent[stage]??0)+dt;
  if(s.driving&&stage==='place'){
   if(!hands){if(!s.crewDriving)void s.crewDrive();}
   else{const lots=[...s.waiting].sort((a:any,b:any)=>a.unit.lot-b.unit.lot),live=s.onForks??lots[0];if(!robot||robot.done){if(live&&live.place==='stock'){const next=s.units.filter((u:any)=>u!==live&&u.place==='stock').sort((a:any,b:any)=>a.unit.lot-b.unit.lot)[0],h=homeFor(live.unit),p=s.motion.pose;if(Math.hypot(p.x-h.x,p.z-h.z)>1.2)Object.assign(p,h);robot=new ForkliftAssist(trip(live.unit,live.unit.mark,next?.unit));(robot as any).live=live;}else robot=null;}s.input=robot?robot.input(s.motion,(robot as any).live.at,dt):{throttle:0,steer:0,lift:0};}
  }else if(s.driving&&stage==='pull-out'&&!s.claimed.length){if(hands)Object.assign(s.motion.pose,{x:s.plan.out.x,z:s.plan.out.z});else void s.crewDrive();}
  else if(!s.driving&&stage!=='pull-out'&&stage!=='place'){for(let next=nextOff(state,s.claimed.filter((id:string)=>tasksNow(state).some(q=>q.id===id)));next;next=nextOff(state,s.claimed.filter((id:string)=>tasksNow(state).some(q=>q.id===id)))){if(next.yours)mine.add(next.task.id);s.begin(next.task,next.yours);}
   const h=s.you;s.hand={throttle:0,steer:0,spray:false};if(h){if(h.press!==null)s.hand={throttle:0,steer:0,spray:true};else{const to=h.route.length>1?h.route[0]:[h.goal.x,h.goal.z],d=Math.hypot(to[0]-h.body.x,to[1]-h.body.z),want=h.route.length<2&&d<.5?h.goal.yaw:Math.atan2(to[0]-h.body.x,to[1]-h.body.z),off=turn(want-h.body.yaw);s.hand={throttle:Math.abs(off)>.7?0:d<.45&&h.route.length<2?.0:Math.max(.25,1-Math.abs(off)),steer:Math.max(-1,Math.min(1,-off*2.5)),spray:false};}}}
  s.time+=dt;s.advance(dt);s.pointTheWay();s.passing.update(dt);s.film(dt);vi.advanceTimersByTime(dt*1000);await Promise.resolve();await Promise.resolve();
  const key=state.stage+state.done.length;idle=key===last?idle+dt:0;last=key;if(idle>75){const h=s.you;note('STUCK '+key+' '+JSON.stringify({busy:s.busy.size,crew:s.crew.map((a:any)=>[a.root.position.x.toFixed(1),a.root.position.z.toFixed(1),s.loaded.has(a),s.busy.has(a)].join()),claimed:s.claimed,you:h&&{l:h.label,b:h.body,g:h.goal,r:h.route,p:h.press},pose:s.motion.pose}));break;}
  const people=[...s.crew.map((a:any,i:number)=>['crew'+i,a]),...s.mates.map((a:any,i:number)=>['mate'+i,a])].filter(([,a])=>a.root.visible) as [string,any][];
  for(const [i,[name,a]] of people.entries()){const p=s.passing.seen(a);if(!Number.isFinite(p.x+p.z))note('NaN '+name);const q=was.get(a);if(q&&Math.hypot(q[0]-p.x,q[1]-p.z)>.45&&!s.dipping)note('hop '+name+' '+stage+' '+q.map((v:number)=>v.toFixed(1))+' > '+p.x.toFixed(1)+','+p.z.toFixed(1));was.set(a,[p.x,p.z]);
   for(const [o,b] of people.slice(i+1)){const q2=s.passing.seen(b),d=Math.hypot(q2.x-p.x,q2.z-p.z);if(d<.2)note('people '+name+'-'+o+' '+stage+' '+d.toFixed(2)+' at '+p.x.toFixed(1)+','+p.z.toFixed(1));}
   for(const u of s.units)if(u.place!=='forks'&&overlaps({x:p.x,z:p.z,hx:.12,hz:.12,yaw:0},{x:u.at.x,z:u.at.z,hx:HALF[u.unit.kind as 'wc'],hz:DEEP[u.unit.kind as 'wc'],yaw:u.at.yaw})&&u.place!=='fallen')note(name+' in '+u.unit.id+' '+stage);
   if(stage!=='place'&&stage!=='pull-out')for(const [k,g] of s.panels.entries()){const placed=(state.stage!=='blocks'&&state.stage!=='panels')||state.done.includes('panel-'+(k+1));if(placed&&overlaps({x:p.x,z:p.z,hx:.08,hz:.08,yaw:0},{x:g.position.x,z:g.position.z,hx:1.5,hz:.03,yaw:g.rotation.y}))note(name+' through panel '+(k+1)+' '+stage+' '+p.x.toFixed(1)+','+p.z.toFixed(1));}}
 }
 vi.useRealTimers();s.destroy();return {log,state,notes,events,spent,t};
}
describe.each(SHIFTS.map(p=>p.n))('Toilet Compound shift %i, played through',n=>{
 it.each([['by hand',true],['watching the crew',false]] as const)('%s: finishes with nobody walking through anything',async(_,hands)=>{
  const r=await play(n,hands);if(process.env.TC_OUT)(await import('node:fs')).writeFileSync(process.env.TC_OUT+'-'+n+(hands?'h':'w')+'.json',JSON.stringify(r,null,1));
  expect(r.notes).toEqual([]);expect(r.state.stage).toBe(COMPLETE);if(hands)expect(r.state.byHand).toBeGreaterThan(SHIFTS[n-1].units.length+10);else expect(r.state.byHand).toBe(0);
 },60000);
});
describe('Toilet Compound from where the machine is parked',()=>{
 it.each([1,2,3])('shift %i: forks left down or raised first, the first one goes on and is set by hand',async n=>{
  for(const low of [true,false]){
   vi.useFakeTimers();let state:ToiletState=startShift(initialToilets(),n);const s=await ToiletScene.create(document.createElement('div'),state,{} as never) as any,hits:string[]=[];s.onDrop=(u:any,d:any,by:boolean)=>{state=setDown(state,u,d,by);s.sync(state);};
   const live=[...s.waiting].sort((a:any,b:any)=>a.unit.lot-b.unit.lot)[0],steps=trip(live.unit,live.unit.mark),bot=new ForkliftAssist(low?steps.slice(1):steps);
   for(let t=0;t<60&&!state.done.length;t+=1/30){s.input=bot.input(s.motion,live.at,1/30);s.time+=1/30;s.advance(1/30);if(state.knocks&&!hits.length)hits.push(low+' '+t.toFixed(1)+' '+JSON.stringify(s.motion.pose));}
   const at=JSON.stringify([s.motion.pose,live.at,live.unit.id,bot.step?.kind,s.motion.carrying]);s.destroy();vi.useRealTimers();expect(hits).toEqual([]);expect(state.done,low+at).toHaveLength(1);
  }
 });
});
describe('Toilet Compound on a slow machine',()=>{
 it.each([60,12,2])('%i pictures a second: the crew set the first one in the same time on the clock',async fps=>{
  vi.useFakeTimers();let now=0;const real=vi.spyOn(performance,'now').mockImplementation(()=>now),pending:(()=>void)[]=[];vi.stubGlobal('requestAnimationFrame',(f:()=>void)=>{pending.push(f);return pending.length;});
  let state:ToiletState=startShift(initialToilets(),1);const s=await ToiletScene.create(document.createElement('div'),state,{} as never) as any;s.onDrop=(u:any,d:any,by:boolean)=>{state=setDown(state,u,d,by);s.sync(state);};
  void s.crewDrive();while(!state.done.length&&now<60000){now+=1000/fps;vi.advanceTimersByTime(1000/fps);await Promise.resolve();await Promise.resolve();pending.splice(0).forEach(f=>f());}
  s.destroy();real.mockRestore();vi.unstubAllGlobals();vi.useRealTimers();expect(state.done).toHaveLength(1);expect(now/1000).toBeLessThan(26);expect(state.over+state.knocks).toBe(0);
 },30000);
});
describe('Toilet Compound, when it goes wrong',()=>{
 const start=async()=>{vi.useFakeTimers();let state:ToiletState={...startShift(initialToilets(),1)};const s=await ToiletScene.create(document.createElement('div'),state,{} as never) as any,events:string[]=[],drops:string[]=[];s.onEvent=(e:string)=>events.push(e);s.onDrop=(u:any,d:any,by:boolean)=>{drops.push(d.result);state=setDown(state,u,d,by);s.sync(state);};
  const run=(sec:number,input:()=>object,stop=()=>false)=>{for(let t=0;t<sec&&!stop();t+=1/30){s.input={throttle:0,steer:0,lift:0,...input()};s.time+=1/30;s.advance(1/30);}},live=s.units[2],h=homeFor(live.unit);Object.assign(s.motion.pose,h);const bot=new ForkliftAssist(trip(live.unit,live.unit.mark));run(20,()=>bot.input(s.motion,live.at,1/30),()=>s.motion.carrying);expect(live.place).toBe('forks');return {s,live,events,drops,run,state:()=>state};};
 it('a unit thrown off the forks lies on the grass until the machine backs off, then the crew stand it up and it can be picked up again',async()=>{
  const {s,live,events,run}=await start();run(7,()=>({lift:1}),()=>s.motion.pose.fork>1.5);run(12,()=>({throttle:s.time%2.4<1.2?1:-1}),()=>live.place==='fallen');expect(live.place).toBe('fallen');expect(events).toContain('over');expect(s.motion.carrying).toBe(false);run(4,()=>({}));expect(live.place).toBe('fallen');
  run(4,()=>({throttle:-1}));run(25,()=>({}),()=>live.place==='loose');expect(live.place).toBe('loose');expect(live.at.y).toBe(0);expect(events).toContain('upright');expect(s.target).toBeTruthy();s.destroy();vi.useRealTimers();
 });
 it('a unit set down back to front is turned by the crew, once the forks are out',async()=>{
  const {s,live,run,drops,state}=await start(),m=live.unit.mark,p=s.motion.pose,back=p.z-live.at.z;Object.assign(p,{x:m.x,z:m.z+back,heading:0,speed:0});live.at={...s.motion.carried(),yaw:Math.PI};s.motion.carry=undefined;const was=s.motion.carried;s.motion.carried=()=>({...was.call(s.motion),yaw:Math.PI});run(6,()=>({lift:-1}),()=>drops.length>0);expect(drops).toEqual(['backwards']);expect(state().turned).toBe(1);s.motion.carried=was;
  run(5,()=>({throttle:-1}));run(25,()=>({}),()=>Math.abs(turn(live.at.yaw-m.yaw))<.01&&Math.hypot(live.at.x-m.x,live.at.z-m.z)<.01);expect(Math.abs(turn(live.at.yaw-m.yaw))).toBeLessThan(.01);expect(Math.hypot(live.at.x-m.x,live.at.z-m.z)).toBeLessThan(.01);s.destroy();vi.useRealTimers();
 });
});
void T;
