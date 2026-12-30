import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {penetration} from '../src/plant/forklift-motion';
import {LorryMotion,fitOf,newLift,startOf,lineOut,stepLift} from '../src/refuse/lorry-drive';
import {signalFor,signalHands} from '../src/refuse/refuse-banksman';
import {HOOKS_BINS,LORRY_COMES,SEQUENCE,SHIFTS,STAGES,local,standOf,tasksOf,thingSolid} from '../src/refuse/refuse-plan';
import {AT_DOOR,DOOR} from '../src/refuse/cab-door';
import {BAGGED,FEET,IDLE,PACE,RefuseSim,WHEEL} from '../src/refuse/refuse-sim';
import {COMPLETE,bagCount,finishTask,initialRefuse,isOpen,levelFor,putLorry,starsFor,startShift,tasksNow,validRefuse,type RefuseState} from '../src/refuse/refuse-state';
import {arrowBot,bankedBot,bot,lateHand,overlapsOf,play,slowly} from './refuse-round-play';
/** Names and sizes of the parts of a model, straight from the file. */
function glbNodes(file:string){const b=readFileSync(file),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());return (j.nodes as {name:string;mesh?:number;translation?:number[]}[]).filter(n=>n.mesh!==undefined).map(n=>{const at=n.translation??[0,0,0],a=j.meshes[n.mesh!].primitives.map((p:{attributes:{POSITION:number}})=>j.accessors[p.attributes.POSITION]),pick=(k:'min'|'max')=>[0,1,2].map(i=>Math[k](...a.map((q:Record<string,number[]>)=>q[k][i]))+at[i]);return {name:n.name,min:pick('min'),max:pick('max')};});}
const kinds=(list:string[])=>[...new Set(list.map(o=>o.replace(/ @.*/,'')))];
describe('rubbish round plan',()=>{
 it('marks every step as known or a guess, and keeps the two open questions as single settings',()=>{
  expect(LORRY_COMES).toBe('after-roads-open');expect(HOOKS_BINS).toBe('lorry-crew');expect(new Set(SEQUENCE.map(s=>s.stage))).toEqual(new Set(STAGES.map(s=>s.id)));
  for(const word of ['waits for the public','own crew hook'])expect(SEQUENCE.find(s=>s.step.includes(word))?.source).toBe('GUESS');for(const word of ['fill up','Pull the full','hooks on the back','off site'])expect(SEQUENCE.find(s=>s.step.includes(word))?.source).toBe('KNOWN');
 });
 it('three growing shifts, nothing standing inside anything else',()=>{
  expect(SHIFTS.map(s=>s.litter.length)).toEqual([4,8,10]);expect(SHIFTS.map(s=>s.big.length)).toEqual([1,2,3]);
  for(const s of SHIFTS){const all=[...s.things.map(thingSolid).map(o=>({id:o.id,x:o.x,z:o.z,hx:o.halfX,hz:o.halfZ,yaw:0})),...s.litter.map((l,i)=>({id:'bin '+i,x:l.x,z:l.z,hx:.31,hz:.31,yaw:0})),...s.big.map((b,i)=>({id:'big '+i,x:b.x,z:b.z,hx:.71,hz:.65,yaw:0})),{id:'lorry',...local(s.stop,0,0),hx:1.26,hz:4.6,yaw:s.stop.yaw}];
   all.forEach((a,i)=>all.slice(i+1).forEach(b=>expect(penetration(a,b),s.n+': '+a.id+' in '+b.id).toBeLessThan(.001)));}
 });
});
describe('rubbish round, played right through',()=>{
 for(const n of [1,2,3])for(const hands of [false,true])it('shift '+n+(hands?' by hand':' by the crew')+': finishes, and nobody is ever inside anything',()=>{
  const r=play(n,hands);expect(r.trace).toEqual([]);expect(r.state.stage).toBe(COMPLETE);expect(kinds(r.overlaps)).toEqual([]);expect(r.closest).toBeGreaterThan(.5);
  // Nobody left standing about: every worker frozen at once for no more than a couple of seconds.
  expect(r.stillest).toBeLessThan(2.5);expect(r.seconds).toBeLessThan(SHIFTS[n-1].seconds);expect(r.state.stars[n]).toBe(3);if(hands)expect(r.byHand).toBeGreaterThanOrEqual(4);else expect(r.byHand).toBe(0);
  for(const e of ['tied','bag-in','crowd-gone','lorry-in','back-up','hooked','shook','empty','pack','leaving'] as const)expect(r.events,e).toContain(e);
 },30000);
 it('anybody who just follows the arrow gets there, on every shift, and is never stuck',()=>{for(const n of [1,2,3])for(const every of [1,4]){const r=play(n,true,{input:slowly(arrowBot,every),limit:420});expect(r.trace,'shift '+n+' every '+every).toEqual([]);expect(kinds(r.overlaps)).toEqual([]);}},60000);
 it('even a player who answers one to two seconds late gets it parked on the harder shifts',()=>{for(const n of [2,3])for(const [every,wait] of [[24,12],[30,12],[30,20],[36,24]] as const){const r=play(n,true,{input:lateHand(bankedBot,every,wait),limit:420}),who='shift '+n+', '+every+'/'+wait;expect(r.trace,who).toEqual([]);expect(r.stages.reverse,who).toBeLessThan(75);}},60000);
 it('a player whose hand is half a second behind the banksman still gets it parked, and never goes to and fro for ever',()=>{for(const n of [1,2,3]){const r=play(n,true,{input:lateHand(bankedBot,18,9),limit:420});expect(r.trace,'shift '+n).toEqual([]);expect(r.stages.reverse,'shift '+n).toBeLessThan(60);}},60000);
 it('anybody who just does what the banksman shows gets the lorry parked, with keys, on every shift',()=>{for(const n of [1,2,3])for(const every of [1,4]){const r=play(n,true,{input:slowly(bankedBot,every),limit:420});expect(r.trace,'shift '+n+' every '+every).toEqual([]);expect(kinds(r.overlaps)).toEqual([]);expect(r.stages.reverse,'shift '+n+' every '+every).toBeLessThan(110);}},60000);
 it('the banksman never says hold it where the lorry cannot stay, and sends it forward again when it is past',()=>{
  const s=SHIFTS[0],path=lineOut(s,s.run).reverse();for(let along=-3;along<=6;along+=.1)for(let across=-2;across<=2;across+=.1)for(const turn of [-.3,-.1,0,.1,.3]){const p={...local(s.stop,across,along),yaw:s.stop.yaw+turn,speed:0,steer:0,rolled:0},g=signalFor(p,s,path);if(g.signal==='hold')expect(fitOf(p,s.stop).on).toBe(true);if(along<-.6)expect(g.signal).toBe('forward');}
 });
 it('comes out the same on a slow phone and a fast one',()=>{for(const dt of [1/20,1/60]){const r=play(1,true,{dt});expect(r.state.stage).toBe(COMPLETE);expect(kinds(r.overlaps)).toEqual([]);}},30000);
 it('the check itself notices somebody inside a stall, a bin or another person',()=>{
  const sim=new RefuseSim(startShift(initialRefuse(),1));expect(overlapsOf(sim).bad).toEqual([]);const [a,b]=sim.cleaners;Object.assign(a,{x:-9.4,z:-2});expect(overlapsOf(sim).bad.join()).toContain('cleaner-0 in coffee');Object.assign(a,{x:0,z:2.8});expect(overlapsOf(sim).bad.join()).toContain('in big-0');Object.assign(a,{x:b.x+.2,z:b.z});expect(overlapsOf(sim).bad.join()).toContain('cleaner-0 in cleaner-1');
 });
 it('the lorry never moves on site while the public are in',()=>{
  let s=startShift({...initialRefuse(),hands:false},2);const sim=new RefuseSim(s);let seen=0;sim.onLorry=p=>{s=putLorry(s,p);};sim.onDone=id=>{s=finishTask(s,id,false);sim.sync(s);};
  for(let i=0;i<30*120;i++){sim.step(1/30);const inside=sim.public.filter(a=>!a.gone).length;if(sim.lorryHere){seen++;expect(inside).toBe(0);}}expect(seen).toBeGreaterThan(100);
 });
 it('people turn and walk like people: no spinning, no sliding, no jumping',()=>{
  const s=startShift({...initialRefuse(),hands:false},3),sim=new RefuseSim(s);let st:RefuseState=s;sim.onDone=id=>{st=finishTask(st,id,false);sim.sync(st);};sim.onLorry=p=>{st=putLorry(st,p);};const dt=1/60;let spin=0,fast=0;
  for(let i=0;i<60*150;i++){const was=sim.people.map(a=>({x:a.x,z:a.z,yaw:a.yaw,with:a.with}));sim.step(dt);sim.people.forEach((a,k)=>{const w=was[k];if(a.with||w.with)return;spin=Math.max(spin,Math.abs(Math.atan2(Math.sin(a.yaw-w.yaw),Math.cos(a.yaw-w.yaw)))/dt);fast=Math.max(fast,Math.hypot(a.x-w.x,a.z-w.z)/dt);});}
  expect(spin).toBeLessThan(PACE.turn+.1);expect(fast).toBeLessThan(PACE.walk+.01);
 },20000);
 it('a site walk for everybody, the player too, and slower with a load',()=>{expect(PACE.walk).toBe(1.55);expect(FEET.forward).toBe(PACE.walk);expect(BAGGED.forward).toBeLessThan(PACE.walk);expect(WHEEL.forward).toBeLessThan(PACE.walk);});
 it('the lorry crew open the door, climb up and pull it to: nobody just vanishes',()=>{
  let s=startShift({...initialRefuse(),hands:false},1),last=0,wide=0;const sim=new RefuseSim(s);sim.onLorry=p=>{s=putLorry(s,p);};sim.onDone=id=>{s=finishTask(s,id,false);sim.sync(s);};
  for(let i=0;i<30*200&&s.stage!==COMPLETE;i++){const was=sim.crew.map(a=>({x:a.x,z:a.z,gone:a.gone,up:a.aboard}));sim.step(1/30);if(!sim.lorryHere||s.stage!=='away')continue;wide=Math.max(wide,sim.door);sim.crew.forEach((a,k)=>{const w=was[k];if(a.gone&&!w.gone){last++;expect(w.up).toBe(AT_DOOR.floor);expect(sim.door).toBeLessThan(.05);}else if(!a.gone&&!w.gone){expect(Math.hypot(a.x-w.x,a.z-w.z)).toBeLessThan(.09);expect(Math.abs((a.aboard??0)-(w.up??0))).toBeLessThan(.08);}});}
  expect(last).toBe(2);expect(wide).toBeGreaterThan(.99);
 });
 it('the door on the model is where the crew open it',()=>{const cab=glbNodes('public/assets/cleaning-kit/models/dustbin-lorry.glb').find(n=>n.name==='Cab')!;expect(cab).toBeTruthy();expect(cab.min[2]).toBeLessThan(DOOR.z0);expect(cab.max[2]).toBeGreaterThan(DOOR.z1);expect(cab.min[1]).toBeLessThan(DOOR.y0);expect(cab.max[1]).toBeGreaterThan(DOOR.y1);});
 it('the crew take the lorry over from wherever it has been left, and drive it back on to the line',()=>{
  for(const n of [1,2,3])for(const [throttle,steer,secs] of [[-1,.8,3],[-1,-.8,3],[-1,1,5],[-1,-1,5],[1,.7,4]] as const){
   let s=startShift(initialRefuse(),n),from=-1,far=0,t=0;const sim=new RefuseSim(s);sim.onEvent=()=>{};sim.onLorry=p=>{s=putLorry(s,p);};sim.onDone=id=>{s=finishTask(s,id,false);sim.sync(s);};
   while(t<400&&(s.stage==='bags'||s.stage==='reverse')){const drive=sim.you?.mode==='drive';if(drive&&from<0)from=t;sim.input=!drive?bot(sim):t-from<secs?{...IDLE,throttle,steer}:IDLE;if(drive&&t-from>=secs&&!sim.crewDriving)sim.crewDrive();const p={...sim.lorry.pose},here=sim.lorryHere;sim.step(1/30);t+=1/30;if(here&&from>=0)far=Math.max(far,Math.hypot(sim.lorry.pose.x-p.x,sim.lorry.pose.z-p.z));}
   const which='shift '+n+' '+[throttle,steer,secs];expect(from,which).toBeGreaterThan(0);expect(s.stage,which).toBe('bins');expect(far,which).toBeLessThan(.2);expect(t-from,which).toBeLessThan(110);}
 },60000);
 it('the player can let go half way through anything and the crew finish it',()=>{
  for(const at of [2,6,9,14,20,34,40,47,60,70,80,92]){const r=play(1,true,{input:s=>{if(Math.abs(s.time-at)<.02)s.letCrew();return bot(s);}});expect(r.state.stage,'let go at '+at).toBe(COMPLETE);expect(kinds(r.overlaps),'let go at '+at).toEqual([]);}
 },60000);
 it('a player who only leans on the stick never ends up inside anything',()=>{
  for(const [throttle,steer] of [[1,0],[1,.35],[1,-.2],[-1,.1]]){const r=play(2,true,{limit:45,input:s=>s.you?.press!==null&&s.you?{...IDLE,spray:true}:{...IDLE,throttle,steer:steer*Math.sin(s.time*1.7)}});expect(kinds(r.overlaps)).toEqual([]);}
 },30000);
});
describe('rubbish round, saved and counted',()=>{
 it('every bag is somewhere at every step, and all of them leave on the lorry',()=>{
  for(const n of [1,2,3]){let s=startShift(initialRefuse(),n);const all=SHIFTS[n-1].litter.length;for(let i=0;s.stage!==COMPLETE;i++){const c=bagCount(s);expect(c.site+c.inBig.reduce((a,b)=>a+b,0)+c.lorry+c.gone).toBe(all);if(s.stage==='reverse')s=putLorry(s,SHIFTS[n-1].stop);expect(validRefuse(JSON.parse(JSON.stringify({...s,at:s.stage==='reverse'?null:s.at}))),s.stage+i).toBe(true);s=finishTask(s,tasksNow(s)[s.done.length].id,true);}
   expect(bagCount(s)).toEqual({total:all,site:0,inBig:SHIFTS[n-1].big.map(()=>0),lorry:0,gone:all});expect(s.finished).toContain(n);expect(validRefuse(s)).toBe(true);}
 });
 it('leaving and coming back carries on from the last finished piece',()=>{
  let s:RefuseState=startShift(initialRefuse(),2);let k=0;while(s.stage!==COMPLETE){if(s.stage==='reverse')s=putLorry(s,SHIFTS[1].stop);s=finishTask(s,tasksNow(s)[s.done.length].id,true);k++;if(k%3||s.stage===COMPLETE)continue;const r=play(2,true,{from:JSON.parse(JSON.stringify(s))});expect(r.state.stage,'from '+s.stage+' '+s.done).toBe(COMPLETE);expect(kinds(r.overlaps)).toEqual([]);}
 },60000);
 it('refuses a damaged save',()=>{
  const s=startShift(initialRefuse(),1);for(const bad of [{...s,version:2},{...s,shift:9},{...s,stage:'bins'},{...s,done:['bag-1','bag-1']},{...s,done:['big-1']},{...s,knocks:-1},{...s,stars:{1:9}},{...s,at:{x:0,z:0,yaw:0}},{...s,stage:'bins',at:{x:90000,z:0,yaw:0}},null,'x'])expect(validRefuse(bad)).toBe(false);
  expect(isOpen(s,1)).toBe(true);expect(isOpen(s,2)).toBe(false);expect(isOpen({...s,finished:[1]},2)).toBe(true);
 });
 it('stars: clean is three, mistakes cost, nobody gets none',()=>{const s=startShift(initialRefuse(),1);expect(starsFor(s)).toBe(3);expect(starsFor({...s,knocks:3})).toBe(2);expect(starsFor({...s,knocks:30,spills:4,slams:3,seconds:9999})).toBe(1);expect([0,1,2,3,4].map(levelFor)).toEqual([0,1,2,3,3]);expect(tasksOf(SHIFTS[2],'bins')).toHaveLength(3);});
});
describe('the lorry and its lift',()=>{
 it('steers the way the stick points, turns about its back wheels and stops at things',()=>{
  const m=new LorryMotion({x:0,z:0,yaw:0});for(let i=0;i<120;i++)m.step(1/60,{throttle:1,steer:1},[]);expect(m.pose.yaw).toBeLessThan(-.2);expect(m.pose.x).toBeLessThan(0);
  const b=new LorryMotion({x:0,z:0,yaw:0});for(let i=0;i<600;i++)b.step(1/60,{throttle:-1,steer:0},[{id:'barrier-1',x:0,z:-8,hx:1,hz:.3}]);expect(b.pose.z).toBeGreaterThan(-3.3);expect(b.pose.z).toBeLessThan(-3);expect(b.bumps).toHaveLength(1);
  for(let i=0;i<60;i++)b.step(1/60,{throttle:1,steer:0},[{id:'barrier-1',x:0,z:-8,hx:1,hz:.3}]);expect(b.pose.z).toBeGreaterThan(-2.6);
 });
 it('the banksman says back, then steady, then hold it, and asks for the wheel when it is off line',()=>{
  const s=SHIFTS[0],path=lineOut(s,s.run).reverse(),at=(p:{x:number;z:number;yaw:number})=>signalFor({...p,speed:0,steer:0,rolled:0},s,path);
  expect(at(startOf(s)).signal).toBe('back');expect(at(local(s.stop,0,1.4) as never&&{...local(s.stop,0,1.4),yaw:s.stop.yaw}).signal).toBe('steady');expect(at(s.stop).signal).toBe('hold');const off=[at({...local(s.stop,1.3,5),yaw:s.stop.yaw}).signal,at({...local(s.stop,-1.3,5),yaw:s.stop.yaw}).signal];expect(new Set(off)).toEqual(new Set(['left','right']));expect(signalHands('right',0)[0][0]).toBeLessThan(-.5);expect(signalHands('left',0)[1][0]).toBeGreaterThan(.5);
  expect(fitOf(s.stop,s.stop).bang).toBe(true);const p=standOf(s.stop);expect(Math.hypot(p.x-s.stop.x,p.z-s.stop.z)).toBeCloseTo(5.044,3);
 });
 it('needs a shake for the last of it, and coming down hard counts',()=>{
  const l=newLift(),run=(lever:number,s:number)=>{for(let i=0;i<s*60;i++)stepLift(l,lever,1/60);};run(1,9);expect(l.u).toBe(1);expect(l.left).toBeCloseTo(.28,2);run(0,4);expect(l.left).toBeCloseTo(.28,2);for(let i=0;i<4;i++){run(-1,.2);run(1,.3);}expect(l.left).toBe(0);expect(l.shakes).toBeGreaterThanOrEqual(3);run(-1,9);expect(l.done).toBe(true);expect(l.slams).toBe(1);
  const soft=newLift();soft.left=0;soft.u=.3;for(let i=0;i<60*12&&!soft.done;i++)stepLift(soft,soft.u>.17?-1:-.45,1/60);expect(soft.done).toBe(true);expect(soft.slams).toBe(0);
 });
});
