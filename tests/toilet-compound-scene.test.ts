import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
/** The whole shift, played by a robot with the real sticks, without a picture:
 * who stands where, what is in whose hands and what the machine runs into. */
vi.mock('three',async load=>{const real=await load<typeof import('three')>();return {...real,WebGLRenderer:class{domElement={setAttribute(){},remove(){}};shadowMap={};info={render:{calls:0,triangles:0}};setPixelRatio(){}setSize(){}render(){}getPixelRatio(){return 1;}getSize(v:any){return v.set(1,1);}getRenderTarget(){return null;}getScissorTest(){return false;}dispose(){}forceContextLoss(){}}};});
vi.mock('../src/barrier/working-site-visuals',async original=>({...await original<object>(),dressSurface(){}}));vi.mock('../src/site-service/event-yard-wear',()=>({yardSky:()=>null}));vi.mock('../src/render/event-scenery',async()=>{const t=await import('three');return {woodland:()=>({group:new t.Group(),owned:[]})};});
vi.mock('../src/toilets/toilet-art',async()=>{const t=await import('three'),g=()=>{const o=new t.Group();o.add(new t.Mesh(new t.BoxGeometry(.1,.1,.1),new t.MeshStandardMaterial()));return o;},unit=(x:number,z:number)=>({body:g(),door:g(),hinge:new t.Vector3(x,0,z)});return {TOILET_CLOTHES:{},dress(){},dressDriver(){},sprayMarks:()=>new t.Group(),loadToiletArt:async()=>({units:{wc:unit(-.47,.54),access:unit(-.81,.71),urinal:{body:g(),door:null,hinge:new t.Vector3()}},panel:g(),block:g(),clip:g(),cloth:g(),ties:g(),basin:g(),ibc:g(),driver:g()})};});
vi.mock('../src/plant/manual-forklift',async()=>{const t=await import('three');return {ManualForklift:{create:async()=>({root:new t.Group(),sync(){},view:()=>({eye:new t.Vector3(2,3,-4),target:new t.Vector3(),fov:50}),setOperatorVisible(){},start(){},stop(){},sound(){},horn(){},dispose(){}})}};});
vi.mock('../src/render/arrivals/jim-rolls-up',async()=>{const t=await import('three');return {JimRollsUp:class{stage='waiting';at=new t.Vector3();mark={x:1.3,z:12.1};left=0;speed=0;start(){}update(){}dispose(){}}};});
// The finished people are drawn over the plain ones, and need a real page to load.
vi.mock('../src/render/crew-skin',async original=>({...await original<object>(),loadCrewSkin:async()=>null}));
import {CREW_KITS} from '../src/game/progression';
import {ForkliftAssist,axle,overlaps} from '../src/plant/forklift-motion';
import {comingAt,footprint} from '../src/plant/banksman';
import {DEEP,HALF,SHIFTS} from '../src/toilets/toilet-plan';
import {COMPLETE,finishTask,initialToilets,setDown,startShift,type ToiletState} from '../src/toilets/toilet-state';
import {homeFor,trip} from '../src/toilets/toilet-run';
import {ToiletScene} from '../src/toilets/toilet-scene';
beforeAll(()=>{const el=()=>({className:'',textContent:'',style:{},dataset:{},clientWidth:390,clientHeight:500,classList:{add(){},remove(){}},setAttribute(){},prepend(){},append(){},remove(){}});Object.assign(globalThis,{document:{hidden:false,createElement:el},window:globalThis,devicePixelRatio:1,ResizeObserver:class{observe(){}disconnect(){}},matchMedia:()=>({matches:false}),requestAnimationFrame:()=>0,cancelAnimationFrame(){}});});
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
type Load={id:string;from:number;near:number;/** late to their place, in seconds of the last bit */late:number;hidden:number;close:number;/** sides they looked down on the last bit */sides:number[];signs:string[];halt:string;metres:number;reversed:number;down:number};
type Seen={signs:Record<string,number>;loads:Load[]};
/** Everything a banksman must never do, looked at on every step of a whole shift. */
function watchBanksman(s:any,t:number,seen:Seen,note:(t:string)=>void){
 const m=s.motion,p=m.pose,live=s.onForks;let l=seen.loads.at(-1);
 if(!live){if(l&&!l.down)l.down=t;return;}
 if(!l||l.down){l={id:live.unit.id,from:t,near:0,late:0,hidden:0,close:0,sides:[],signs:[],halt:'',metres:0,reversed:0,down:0};seen.loads.push(l);}
 l.metres+=Math.abs(p.speed)/30;if(p.speed<0)l.reversed-=p.speed/30;
 const b=s.bank,a=b?.actor;if(!b)return;const off=Math.hypot(live.at.x-b.mark.mark.x,live.at.z-b.mark.mark.z);if(Math.abs(p.speed)<.02&&off<.3)l.halt=s.sign??'nothing';
 if(s.need.near&&s.need.turn<1.9){if(!l.near)l.near=t;if(Math.abs(s.out.lean)>.9&&!l.sides.includes(s.out.side))l.sides.push(s.out.side);if(!s.sign)l.late+=1/30;}
 if(process.env.TC_TRACE===l.id&&Math.round(t*30)%15===0)console.log(t.toFixed(1),'machine',p.x.toFixed(1),p.z.toFixed(1),'left',s.need.left.toFixed(1),'near',s.need.near,'mate',a&&[a.root.position.x.toFixed(1),a.root.position.z.toFixed(1)].join(),'to',b.at&&b.at.map((v:number)=>v.toFixed(1)).join(),b.there,s.sign);
 if(!a)return;const q={x:a.root.position.x,z:a.root.position.z},c=m.carried(),x=axle(p),ahead=Math.hypot(c.x-x.x,c.z-x.z),me={...q,hx:.2,hz:.2,yaw:0};
 if(footprint(x,p.heading,m.cargo,ahead,.15).some(r=>overlaps(r,me)))note('banksman touching the machine '+l.id+' '+t.toFixed(1));
 if(b.there&&comingAt(p,m.cargo,ahead,q,1.2,.2))note('banksman in the way '+l.id+' '+t.toFixed(1));
 if(b.there&&overlaps(me,{x:b.mark.mark.x,z:b.mark.mark.z,hx:HALF[b.mark.kind as 'wc'],hz:DEEP[b.mark.kind as 'wc'],yaw:b.mark.mark.yaw}))note('banksman on the mark '+l.id);
 if(!s.sign)return;seen.signs[s.sign]=(seen.signs[s.sign]??0)+1;if(l.signs.at(-1)!==s.sign)l.signs.push(s.sign);
 if(Math.abs(turn(Math.atan2(p.x-q.x,p.z-q.z)-a.root.rotation.y))>.6)note('banksman not facing the driver '+l.id);
 // Seen from the seat, or with the head out of either side.
 const f=[Math.sin(p.heading),Math.cos(p.heading)],solid=[{x:c.x,z:c.z,hx:m.cargo.hx,hz:m.cargo.hz,yaw:c.yaw},...s.units.filter((u:any)=>u!==live&&u.place!=='fallen').map((u:any)=>({x:u.at.x,z:u.at.z,hx:HALF[u.unit.kind as 'wc'],hz:DEEP[u.unit.kind as 'wc'],yaw:u.at.yaw}))];
 const sees=(side:number)=>{const e=[p.x+f[1]*side,p.z-f[0]*side],n=Math.ceil(Math.hypot(q.x-e[0],q.z-e[1])/.1);for(let i=1;i<n;i++){const r={x:e[0]+(q.x-e[0])*i/n,z:e[1]+(q.z-e[1])*i/n,hx:.01,hz:.01,yaw:0};if(solid.some(o=>overlaps(o,r)))return false;}return true;};
 if(![0,1.25,-1.25].some(sees)){l.hidden+=1/30;if(s.need.left<3.5)l.close+=1/30;}
}
async function play(n:number,hands:boolean){
 vi.useFakeTimers();let state:ToiletState={...startShift(initialToilets({finished:[1,2],hands},n),n),finished:[]};let robot:ForkliftAssist|null=null,t=0,idle=0,last='';const host=document.createElement('div'),s=await ToiletScene.create(host,state,{} as never,CREW_KITS[0]) as any,mine=new Set<string>();s.loop=()=>{};/* only this test moves it on, so its clock is the job's */const notes:string[]=[],events:Record<string,number>={};const note=(t:string)=>{if(!notes.includes(t)&&notes.length<40)notes.push(t);};
 const log:string[]=[];s.onEvent=(e:string)=>{events[e]=(events[e]??0)+1;if(/pickup|knock|over|up/.test(e))log.push(t.toFixed(0)+' '+e+' '+(s.motion.bump??'')+' '+s.motion.pose.x.toFixed(1)+','+s.motion.pose.z.toFixed(1));};s.onDrop=(u:any,d:any,by:boolean)=>{log.push(t.toFixed(0)+' drop '+u.id+' '+d.result+' '+d.off.toFixed(2)+' '+d.turn.toFixed(2));const was=state.done.length;state=setDown(state,u,d,by);if(state.done.length===was&&state.stage==='place')note('dropped '+u.id+' '+d.result);s.sync(state);};s.onDone=(id:string)=>{state=finishTask(state,id,mine.delete(id));s.sync(state);};
 const seen:Seen={signs:{},loads:[]},spent:Record<string,number>={},was=new Map<any,[number,number]>();
 for(;state.stage!==COMPLETE&&t<2400;/* a shift at normal speed; the crew go three times quicker */t+=1/30){
  const dt=1/30,stage=state.stage;spent[stage]=(spent[stage]??0)+dt;
  if(s.driving&&stage==='place'){
   if(!hands){if(!s.crewDriving)void s.crewDrive();}
   else{const lots=[...s.waiting].sort((a:any,b:any)=>a.unit.lot-b.unit.lot),live=s.onForks??lots[0];if(!robot||robot.done){if(live&&live.place==='stock'){const next=s.units.filter((u:any)=>u!==live&&u.place==='stock').sort((a:any,b:any)=>a.unit.lot-b.unit.lot)[0],h=homeFor(live.unit),p=s.motion.pose;if(Math.hypot(p.x-h.x,p.z-h.z)>1.2)Object.assign(p,h);robot=new ForkliftAssist(trip(live.unit,live.unit.mark,next?.unit));(robot as any).live=live;}else robot=null;}s.input=robot?robot.input(s.motion,(robot as any).live.at,dt):{throttle:0,steer:0,lift:0};}
  }else if(s.driving&&stage==='pull-out'&&!s.claimed.length){if(hands)Object.assign(s.motion.pose,{x:s.plan.out.x,z:s.plan.out.z});else void s.crewDrive();}
  else if(!s.driving&&stage!=='pull-out'&&stage!=='place'){for(const next of s.crank())if(next.yours)mine.add(next.task.id);
   const h=s.you;s.hand={throttle:0,steer:0,spray:false};if(h){if(h.press!==null)s.hand={throttle:0,steer:0,spray:true};else{const to=h.route.length>1?h.route[0]:[h.goal.x,h.goal.z],d=Math.hypot(to[0]-h.body.x,to[1]-h.body.z),want=h.route.length<2&&d<.5?h.goal.yaw:Math.atan2(to[0]-h.body.x,to[1]-h.body.z),off=turn(want-h.body.yaw);/* the last half metre: on to it, or back to it if they have gone past */const ahead=(to[0]-h.body.x)*Math.sin(h.body.yaw)+(to[1]-h.body.z)*Math.cos(h.body.yaw);s.hand={throttle:Math.abs(off)>.7?0:h.route.length<2&&d<.5?(d<.3?0:Math.sign(ahead)*.5):Math.max(.25,1-Math.abs(off)),steer:Math.max(-1,Math.min(1,-off*2.5)),spray:false};}}}
  s.time+=dt;s.advance(dt);s.pointTheWay();s.passing.update(dt);s.film(dt);vi.advanceTimersByTime(dt*1000);await Promise.resolve();await Promise.resolve();
  const key=state.stage+state.done.length;idle=key===last?idle+dt:0;last=key;if(idle>75){const h=s.you;note('STUCK '+key+' '+JSON.stringify({busy:s.busy.size,crew:s.crew.map((a:any)=>[a.root.position.x.toFixed(1),a.root.position.z.toFixed(1),s.loaded.has(a),s.busy.has(a)].join()),claimed:s.claimed,you:h&&{l:h.label,b:h.body,g:h.goal,r:h.route,p:h.press},pose:s.motion.pose}));break;}
  watchBanksman(s,t,seen,note);
  const people=[...s.crew.map((a:any,i:number)=>['crew'+i,a]),...s.mates.map((a:any,i:number)=>['mate'+i,a])].filter(([,a])=>a.root.visible) as [string,any][];
  for(const [i,[name,a]] of people.entries()){const p=s.passing.seen(a);if(!Number.isFinite(p.x+p.z))note('NaN '+name);const q=was.get(a);if(q&&Math.hypot(q[0]-p.x,q[1]-p.z)>.45)note('hop '+name+' '+stage+' '+q.map((v:number)=>v.toFixed(1))+' > '+p.x.toFixed(1)+','+p.z.toFixed(1));was.set(a,[p.x,p.z]);
   for(const [o,b] of people.slice(i+1)){const q2=s.passing.seen(b),d=Math.hypot(q2.x-p.x,q2.z-p.z);if(d<.2)note('people '+name+'-'+o+' '+stage+' '+d.toFixed(2)+' at '+p.x.toFixed(1)+','+p.z.toFixed(1));}
   for(const u of s.units)if(u.place!=='forks'&&overlaps({x:p.x,z:p.z,hx:.12,hz:.12,yaw:0},{x:u.at.x,z:u.at.z,hx:HALF[u.unit.kind as 'wc'],hz:DEEP[u.unit.kind as 'wc'],yaw:u.at.yaw})&&u.place!=='fallen')note(name+' in '+u.unit.id+' '+stage);
   if(stage!=='place'&&stage!=='pull-out')for(const [k,g] of s.panels.entries()){const placed=(state.stage!=='blocks'&&state.stage!=='panels')||state.done.includes('panel-'+(k+1));if(placed&&overlaps({x:p.x,z:p.z,hx:.08,hz:.08,yaw:0},{x:g.position.x,z:g.position.z,hx:1.5,hz:.03,yaw:g.rotation.y}))note(name+' through panel '+(k+1)+' '+stage+' '+p.x.toFixed(1)+','+p.z.toFixed(1));}}
 }
 vi.useRealTimers();s.destroy();return {log,state,notes,events,spent,t,seen};
}
describe.each(SHIFTS.map(p=>p.n))('Toilet Compound shift %i, played through',n=>{
 it.each([['by hand',true],['watching the crew',false]] as const)('%s: finishes with nobody walking through anything',async(_,hands)=>{
  const r=await play(n,hands);if(process.env.TC_OUT)(await import('node:fs')).writeFileSync(process.env.TC_OUT+'-'+n+(hands?'h':'w')+'.json',JSON.stringify(r,null,1));
  expect(r.notes).toEqual([]);expect(r.state.stage).toBe(COMPLETE);
  // Nobody plays on through slow waits: a shift has a length, at normal speed with no speed button.
  expect(r.t/60,'minutes').toBeLessThan((hands?[8,10,12]:[9,11,12.5])[n-1]);
  // Every load: the banksman is there for the last bit, in sight, and it ends on "stop".
  /* the crew choose their own order */expect(r.seen.loads.map(l=>l.id).sort()).toEqual(SHIFTS[n-1].units.filter(u=>!u.set).map(u=>u.id).sort());for(const l of r.seen.loads){expect(l.halt,l.id+' ends on stop').toBe('stop');expect(l.signs,l.id).toEqual(expect.arrayContaining(hands?['stop']:['come','slow','stop']));expect(l.signs.length,l.id+' told more than stop').toBeGreaterThan(1);// By hand the robot sometimes crosses in front of a nearer mark first, and the banksman has to move over.
   expect(l.late,l.id+' waited for').toBeLessThan(hands?3:.7);expect(l.close,l.id+' out of sight on the last bit').toBeLessThan(.1);expect(l.hidden,l.id+' out of sight coming across').toBeLessThan(1.5);
   // Tommy: turn round, reverse the whole way, nose in for the last bit.
   if(!hands)expect(l.reversed,l.id).toBeGreaterThan(l.metres*.35);
   // And check both sides at the very end to get it right.
   if(!hands)expect(l.sides,l.id+' looked down').toHaveLength(2);}if(hands)expect(r.state.byHand).toBeGreaterThan(SHIFTS[n-1].units.filter(u=>!u.set).length+16);else expect(r.state.byHand).toBe(0);
 },60000);
});
describe('Toilet Compound from where the machine is parked',()=>{
 it.each([1,2,3])('shift %i: forks left down or raised first, the first one goes on and is set by hand',async n=>{
  for(const low of [true,false]){
   vi.useFakeTimers();let state:ToiletState=startShift(initialToilets(),n);const s=await ToiletScene.create(document.createElement('div'),state,{} as never,CREW_KITS[0]) as any,hits:string[]=[];s.onDrop=(u:any,d:any,by:boolean)=>{state=setDown(state,u,d,by);s.sync(state);};
   const live=[...s.waiting].sort((a:any,b:any)=>a.unit.lot-b.unit.lot)[0],steps=trip(live.unit,live.unit.mark),bot=new ForkliftAssist(low?steps.slice(1):steps);
   for(let t=0;t<60&&!state.done.length;t+=1/30){s.input=bot.input(s.motion,live.at,1/30);s.time+=1/30;s.advance(1/30);if(state.knocks&&!hits.length)hits.push(low+' '+t.toFixed(1)+' '+JSON.stringify(s.motion.pose));}
   const at=JSON.stringify([s.motion.pose,live.at,live.unit.id,bot.step?.kind,s.motion.carrying]);s.destroy();vi.useRealTimers();expect(hits).toEqual([]);expect(state.done,low+at).toHaveLength(1);
  }
 });
});
describe('Toilet Compound on a slow machine',()=>{
 it.each([60,12,2])('%i pictures a second: the crew set the first one in the same time on the clock',async fps=>{
  vi.useFakeTimers();let now=0;const real=vi.spyOn(performance,'now').mockImplementation(()=>now),pending:(()=>void)[]=[];vi.stubGlobal('requestAnimationFrame',(f:()=>void)=>{pending.push(f);return pending.length;});
  let state:ToiletState=startShift(initialToilets(),1);const s=await ToiletScene.create(document.createElement('div'),state,{} as never,CREW_KITS[0]) as any;s.onDrop=(u:any,d:any,by:boolean)=>{state=setDown(state,u,d,by);s.sync(state);};
  void s.crewDrive();while(!state.done.length&&now<60000){now+=1000/fps;vi.advanceTimersByTime(1000/fps);await Promise.resolve();await Promise.resolve();pending.splice(0).forEach(f=>f());}
  s.destroy();real.mockRestore();vi.unstubAllGlobals();vi.useRealTimers();expect(state.done).toHaveLength(1);expect(now/1000).toBeLessThan(38);expect(state.over+state.knocks).toBe(0);
 },30000);
});
describe('Toilet Compound, when it goes wrong',()=>{
 const start=async()=>{vi.useFakeTimers();let state:ToiletState={...startShift(initialToilets(),1)};const s=await ToiletScene.create(document.createElement('div'),state,{} as never,CREW_KITS[0]) as any,events:string[]=[],drops:string[]=[];s.onEvent=(e:string)=>events.push(e);s.onDrop=(u:any,d:any,by:boolean)=>{drops.push(d.result);state=setDown(state,u,d,by);s.sync(state);};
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
describe('Toilet Compound: a player all over the place with a toilet on',()=>{
 it.each([1,2,3])('shift %i: the banksman keeps out of the way whatever the driver does, and never stands on the mark',async n=>{
  vi.useFakeTimers();const s=await ToiletScene.create(document.createElement('div'),{...startShift(initialToilets({finished:[1,2],hands:true},n),n),finished:[]},{} as never,CREW_KITS[0]) as any;s.loop=()=>{};
  const live=s.units.find((u:any)=>u.place==='stock'),m=s.motion,notes:string[]=[],signs=new Set<string>();let seed=n*7919;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
  const drive=(d:number)=>{s.time+=d;s.advance(d);s.pointTheWay();s.passing.update(d);s.film(d);};
  const robot=new ForkliftAssist(trip(live.unit,live.unit.mark));for(let i=0;i<3000&&!m.carrying;i++){s.input=robot.input(m,live.at,1/30);drive(1/30);}expect(m.carrying).toBe(true);
  // Three minutes of wandering near the marks: a new idea every second or so, forwards and back, up to flat out.
  let throttle=0,steer=0,near=0,closest=9;const free=()=>s.bank?.mark.mark??{x:0,z:0};
  for(let t=0;t<180&&s.onForks;t+=1/30){if(rnd()<1/35){const g=free(),p=m.pose,to=turn(Math.atan2(g.x-p.x,g.z-p.z)-p.heading),off=Math.hypot(g.x-p.x,g.z-p.z);throttle=off>14?1:rnd()<.3?-1:rnd()<.2?0:.4+rnd()*.6;steer=off>8?Math.max(-1,Math.min(1,-to*1.6)):rnd()*2-1;}
   s.input={throttle,steer:s.back.sense<0?-steer:steer,lift:0};s.sway={side:0,fore:0,vs:0,vf:0};drive(1/30);if(s.sign)signs.add(s.sign);const a=s.bank?.actor;if(!a)continue;const q={x:a.root.position.x,z:a.root.position.z},x=axle(m.pose),c=m.carried(),ahead=Math.hypot(c.x-x.x,c.z-x.z),rs=footprint(x,m.pose.heading,m.cargo,ahead,0),me={...q,hx:.17,hz:.17,yaw:0};near++;
   closest=Math.min(closest,Math.hypot(q.x-m.pose.x,q.z-m.pose.z));if(rs.some(r=>overlaps(r,me)))notes.push('hit at '+t.toFixed(1)+' speed '+m.pose.speed.toFixed(1));
   const g=s.bank.mark;if(s.bank.there&&overlaps(me,{x:g.mark.x,z:g.mark.z,hx:HALF[g.kind as 'wc'],hz:DEEP[g.kind as 'wc'],yaw:g.mark.yaw}))notes.push('on the mark at '+t.toFixed(1));}
  if(process.env.TC_OUT)console.log(n,'banksman out for',(near/30).toFixed(0),'s, nearest',closest.toFixed(1),[...signs].join(),notes.length,notes.slice(0,8));
  vi.useRealTimers();s.destroy();expect(notes.slice(0,8)).toEqual([]);expect(near).toBeGreaterThan(600);expect(signs).toContain('stop');expect(signs.size).toBeGreaterThan(1);
 },60000);
});
describe('Toilet Compound: led by the pointer alone',()=>{
 it.each([1,2,3].flatMap(n=>(['words','outline'] as const).map(by=>[n,by] as const)))('shift %i: a player follows the arrow in the readout, forwards or in reverse by the %s, then the tape and the banksman, and touches no toilet and nobody',async(n,by)=>{
  vi.useFakeTimers();let state:ToiletState={...startShift(initialToilets({finished:[1,2],hands:true},n),n),finished:[]};const s=await ToiletScene.create(document.createElement('div'),state,{} as never,CREW_KITS[0]) as any,log:string[]=[],drops:string[]=[];s.loop=()=>{};
  s.onEvent=(e:string)=>{if(/knock|over/.test(e))log.push(e+' '+(s.motion.bump??'')+' at '+[s.motion.pose.x,s.motion.pose.z,s.motion.pose.heading,s.motion.pose.speed].map((v:number)=>v.toFixed(2)).join()+' '+(s.trail.visible?s.lead?.part:'tape')+' '+s.sign);};s.onDrop=(u:any,d:any,by:boolean)=>{drops.push(u.id+' '+d.result);state=setDown(state,u,d,by);s.sync(state);};
  const m=s.motion,p=m.pose,still={throttle:0,steer:0,lift:0},drive=(i:any)=>{s.input={...i,steer:s.back.sense<0?-i.steer:i.steer};s.time+=1/30;s.advance(1/30);s.pointTheWay();s.passing.update(1/30);s.film(1/30);
   const x=axle(p),c=m.carried(),rs=footprint(x,p.heading,m.carrying?m.cargo:null,Math.hypot(c.x-x.x,c.z-x.z),0);for(const a of [...s.mates,...s.crew])if(a.root.visible&&rs.some(r=>overlaps(r,{x:a.root.position.x,z:a.root.position.z,hx:.17,hz:.17,yaw:0})))log.push('into somebody at '+s.time.toFixed(1));};
  const aim=(to:{x:number;z:number},dir:1|-1)=>{const a=axle(p),f=[Math.sin(p.heading),Math.cos(p.heading)],ex=to.x-a.x,ez=to.z-a.z,along=(ex*f[0]+ez*f[1])*dir,left=ex*f[1]-ez*f[0];return Math.max(-1,Math.min(1,-Math.atan(2*left/Math.max(.05,along*along+left*left)*m.chassis.wheelbase)/m.chassis.maxSteer));};
  let shown=0,back=0,against=0,tail=false;const jobs=[...s.waiting].sort((a:any,b:any)=>a.unit.lot-b.unit.lot);
  for(const live of jobs){
   // To the next one by the crew's own way; what is tried here is the way with it on.
   for(let t=0;t<30;t+=1/30)drive(still);Object.assign(p,homeFor(live.unit));const bot=new ForkliftAssist(trip(live.unit,live.unit.mark));for(let i=0;i<1500&&!(m.carrying&&p.fork>.2);i++)drive(bot.input(m,live.at,1/30));expect(s.onForks,live.unit.id).toBe(live);tail=false;
   for(let t=0;t<150&&s.onForks;t+=1/30){
    const spot=s.tape.position,off=Math.hypot(live.at.x-spot.x,live.at.z-spot.z);
    if(s.trail.visible){shown+=1/30;expect(s.leadTurn).not.toBeNull();/* Only what the screen shows: which way the picture looks, and how far round the arrow is. */const f=s.camera.getWorldDirection(new T.Vector3()),go=Math.atan2(f.x,f.z)-s.leadTurn,x=axle(p),q={x:x.x+Math.sin(go)*1.8,z:x.z+Math.cos(go)*1.8},words=s.readout.hint;const backwards=s.outline.visible&&Math.cos(s.outline.rotation.y-go)<0;/* Two kinds of player: one goes by the outline on the ground, one by the words beside the arrow. */if(by==='outline')tail=backwards;else if(/reverse/.test(words))tail=true;else if(/swing it|straight on|turn in/.test(words))tail=false;const dir=tail?-1:1;if(s.outline.visible&&s.lead.part!=='in'&&backwards!==s.lead.reverse)against++;if(tail)back+=1/30;drive({throttle:dir*(s.sign==='stop'?0:.5),steer:aim(q,dir),lift:0});}
    else{const x=axle(p),c=m.carried(),reach=Math.hypot(c.x-x.x,c.z-x.z),h=s.tape.rotation.y+(Math.cos(s.tape.rotation.y-p.heading)<0?Math.PI:0);
     if(off<.28||s.sign==='stop'&&Math.abs(p.speed)<.02&&off<.3)drive({...still,lift:Math.abs(p.speed)<.02?-1:0});else{const togo=Math.max(.9,Math.min(1.5,off*.5)),g={x:spot.x-Math.sin(h)*(reach+off-togo),z:spot.z-Math.cos(h)*(reach+off-togo)};drive({throttle:.3,steer:aim(g,1),lift:0});}}
   }
   expect(drops.at(-1),live.unit.id+' '+log.slice(0,4)+' stands '+[p.x,p.z,p.heading,p.fork].map((v:number)=>v.toFixed(2))+' '+(s.lead?.part??'no arrow')+' '+s.sign+' '+s.readout.text+' '+s.readout.hint).toMatch(new RegExp('^'+live.unit.id+' (bang|near)$'));for(let t=0;t<5;t+=1/30)drive({throttle:-.6,steer:0,lift:0});
  }
  console.log('shift',n,by,'toilets',jobs.length,'arrows shown',shown.toFixed(0),'s, of that in reverse',back.toFixed(0),'s',drops.join(', '));
  s.destroy();vi.useRealTimers();expect(log).toEqual([]);expect(back/shown).toBeGreaterThan(.3);expect(against).toBe(0);
 },120000);
});
