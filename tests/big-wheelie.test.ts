import {describe,expect,it} from 'vitest';
import {FAULT_POD,NYE_VARIANTS,POD_COUNT,advanceNye,count,destination,diagnoseNye,faultPod,initialNye,moveNye,repairNye,returnNyeSpare,validNye,type NyePhase,type NyeState,type NyeVariant} from '../src/nye/nye-state';
import {CREEP,EARLY_OFF,EARLY_IN,earlyHome,earlyOut,EDGE,OPEN,PACE,PITCH,POD,SILL,TRUCK,doorX,freshStart,lateStart,podAt,restAt,tidy} from '../src/nye/wheelie-plan';
import {wheelieHand} from '../src/nye/wheelie-hand';
import {WheelieShift,type ShiftEvent} from '../src/nye/wheelie-shift';
import {Watch} from './wheelie-watch';
/** Big Wheelie by hand: the whole shift played with nothing drawn. The player's
 * part is done through the same stick and button a thumb uses. */
const DT=1/40,variants=NYE_VARIANTS.map(v=>v.id);
/** A shift moved on, the plain way, to the start of some part of the night. */
function upTo(v:NyeVariant,phase:NyePhase,some=0):NyeState{
 let s=initialNye(v);const one=()=>{for(let id=0;id<POD_COUNT;id++){const n=moveNye(s,id,destination(s,id),true);if(n!==s&&n.mistakes===s.mistakes&&n.stock!==s.stock)return s=n;}return null;};
 for(let i=0;i<400&&s.phase!==phase;i++)if(!one())s=s.spare==='used'&&s.phase==='pack'?returnNyeSpare(s):faultPod(s)!==null?repairNye(diagnoseNye(s),FAULT_POD):advanceNye(s);
 for(let i=0;i<some;i++)one();return s;
}
function play(s:WheelieShift,o:{until?:()=>boolean;limit?:number;each?:()=>void}={}){
 let tick=0,phase='',from=s.time;const end=s.time+(o.limit??1500);
 while(s.state.phase!=='complete'&&s.time<end&&!o.until?.()){if(!s.auto)s.hand=wheelieHand(s.you,tick++);s.step(DT);o.each?.();if(s.state.phase!==phase){phase=s.state.phase;from=s.time;}if(phase==='show'&&faultPod(s.state)===null&&s.time-from>8)s.endShow();}
}
describe('Big Wheelie by hand',()=>{
 for(const v of variants)for(const auto of [false,true])it(v+(auto?', the crew do it all':', the player does their share'),()=>{
  const s=new WheelieShift(freshStart(initialNye(v))),w=new Watch(s),heard=new Map<ShiftEvent,number>(),inPods=new Set<number>();s.auto=auto;s.onEvent=(e,id)=>{heard.set(e,(heard.get(e)??0)+1);if(e==='brake'&&s.state.phase==='pods')inPods.add(id!);};
  // Nothing pops into place: a light moves no faster than somebody can push it.
  let jump=0,still=0,turn=s.turn,phase=s.state.phase;const was=s.kit.map(k=>k.position.clone());
  play(s,{each:()=>{w.look(DT);/* The wheel never stops, whatever anybody is doing. */if(s.state.phase===phase&&Math.abs(s.turn-turn-CREEP/PITCH*DT)>1e-9)still++;turn=s.turn;phase=s.state.phase;s.kit.forEach((k,i)=>{if(k.visible&&s.holder(i))jump=Math.max(jump,Math.hypot(k.position.x-was[i].x,k.position.z-was[i].z)/DT);was[i].copy(k.position);});expect(validNye(s.state)).toBe(true);}});
  expect(still).toBe(0);expect(s.state.phase).toBe('complete');expect(count(s.state,'packed')).toBe(POD_COUNT);expect(s.state.sent).toHaveLength(4);expect(inPods.size).toBe(POD_COUNT-EARLY_IN);
  /* Between eight and ten minutes with a steady hand, whichever shift it is. */expect(s.time).toBeGreaterThan(465);expect(s.time).toBeLessThanOrEqual(600);expect(s.lost).toBe(0);expect(jump).toBeLessThan(6);
  if(!auto){expect(s.state.manual).toBeGreaterThanOrEqual(11);expect(s.state.manual).toBeLessThanOrEqual(17);/* One stiff brake, and one called in as the last. */expect(heard.get('stiff')).toBe(1);expect(heard.get('last')).toBe(1);}else expect(s.state.manual).toBe(0);
  if(v==='midnight-recovery'){expect(s.state.spare).toBe('returned');expect(heard.get('fixed')).toBe(1);}
  // Shoulders may brush; nobody goes through anybody or anything.
  const deep=(what:string)=>w.worst.get(what)?.deep??0,list=[...w.worst.values()].map(c=>JSON.stringify(c)).join('\n');
  expect(deep('light in light'),list).toBeLessThan(.07);expect(deep('light in solid'),list).toBeLessThan(.06);expect(deep('person in solid'),list).toBeLessThan(.12);expect(deep('person in person'),list).toBeLessThan(.2);expect(deep('person in light'),list).toBeLessThan(.2);
  // Nobody and nothing past the edge but through a pod's own open doorway, and between its glass walls.
  expect(deep('person off the platform'),list).toBeLessThan(.06);expect(deep('light off the platform'),list).toBeLessThan(.06);
  expect(w.spin,w.spun).toBeLessThan(10);expect(w.pace,w.paced).toBeLessThan(9.5);s.dispose();
 },60000);
 it('an old save with every truck still full plays through to the end',()=>{
  const s=new WheelieShift(initialNye('classic')),w=new Watch(s);play(s,{each:()=>w.look(DT)});
  expect(s.state.phase).toBe('complete');expect(count(s.state,'packed')).toBe(POD_COUNT);expect(s.time).toBeLessThan(1200);
  const list=[...w.worst.values()].map(c=>JSON.stringify(c)).join('\n'),deep=(what:string)=>w.worst.get(what)?.deep??0;
  expect(deep('light in light'),list).toBeLessThan(.05);/* Once in eleven minutes somebody back from a pod squeezes past the player. */for(const what of ['person in person','person in light'])expect(deep(what),list).toBeLessThan(.3);expect(deep('light in solid'),list).toBeLessThan(.06);expect(deep('person in solid'),list).toBeLessThan(.12);s.dispose();
 },60000);
 it('the sign over a push never calls the pod before the edge, at any speed of picture',()=>{
  // It used to say POD for one picture and then THE EDGE.
  for(const rate of [60,5]){const s=new WheelieShift(upTo('classic','pods'));let tick=0,edge=0,pod=0,was:unknown=null,sign='';
   while(!(edge&&pod)&&s.time<200){s.hand=wheelieHand(s.you,tick++);s.step(1/rate);const h=s.you;if(h?.kind==='push'&&h.verb&&h.to!=='THE LIFT'){if(h!==was)sign='';if(h.to==='THE EDGE'){edge++;expect(sign,'at '+s.time.toFixed(2)).not.toMatch(/^POD/);expect(h.goal.z).toBeLessThan(EDGE);}else if(edge)pod++;sign=h.to;}was=h;}
   expect(edge,'rate '+rate).toBeGreaterThan(0);expect(pod,'rate '+rate).toBeGreaterThan(0);s.dispose();}
 },30000);
 it('hands over and takes back in the middle of every kind of move',()=>{
  for(const [v,phase] of [['classic','unload'],['classic','pods'],['classic','ready'],['classic','strike'],['classic','pack'],['classic','dispatch'],['midnight-recovery','show'],['midnight-recovery','pack']] as const){
   const s=new WheelieShift(phase==='unload'?freshStart(initialNye(v)):upTo(v,phase)),w=new Watch(s);let swaps=0,at=s.time+4;
   // Every few seconds the crew take it, then the player has it back.
   play(s,{limit:900,until:()=>s.state.phase!==phase,each:()=>{w.look(DT);if(s.time>at){s.auto=!s.auto;swaps++;at=s.time+(s.auto?1.7:3.1);}}});
   expect(s.state.phase,v+' '+phase).not.toBe(phase);expect(swaps).toBeGreaterThan(0);expect(w.pace,phase+' '+w.paced).toBeLessThan(9.5);s.dispose();
  }
 },60000);
 it('a player who stops, wanders off or comes back late never hangs the job: every step ends, and the night gets done',()=>{
  // An early version went round for ever inside one step when a player stood still at the edge and the pod went by.
  for(let seed=0;seed<3;seed++){
   const s=new WheelieShift(freshStart(initialNye(variants[seed%3]))),raw=s as unknown as {door(p:number):number},door=raw.door;let asked=0,r=seed*7919+1,mode=0,until=0,live=0;raw.door=function(p){if(++asked>50000)throw Error('hangs in '+s.state.phase+' at '+s.time.toFixed(1));return door.call(this,p);};
   const next=()=>(r=r*48271%2147483647)/2147483647;let away={throttle:0,steer:0,spray:false};
   for(let n=0;n<60000&&s.state.phase!=='complete';n++){
    if(s.time>until){mode=Math.floor(next()*4);until=s.time+3+next()*(mode?22:60);away=mode===1?{throttle:0,steer:0,spray:false}:{throttle:next()*2-1,steer:next()*2-1,spray:false};}
    s.hand=mode===1?away:mode===2?{...away,spray:n%30<3}:wheelieHand(s.you,n);asked=0;s.step(DT);if(s.state.phase!=='show')live=s.time;else if(faultPod(s.state)===null&&s.time-live>10)s.endShow();}
   expect(s.state.phase,'seed '+seed).toBe('complete');s.dispose();
  }
 },60000);
 it('flat out at the edge with no pod in front: it stops at the yellow, and nobody goes in the gap',()=>{
  const s=new WheelieShift(upTo('classic','pods')),w=new Watch(s);play(s,{limit:60,until:()=>s.you?.kind==='push'});
  const id=s.kit.findIndex((_,i)=>s.holder(i)===s.me);let far=-99,near=0;
  for(let i=0;i<40*30&&s.you?.kind==='push';i++){const h=s.you!,off=Math.min(...s.seat.map((_,p)=>Math.abs(s.door(p)-h.body.x)));/* Hold back while a doorway is there, shove when it is not. */const shove=off>.75;s.hand={throttle:shove?1:-1,steer:0,spray:true};s.step(DT);w.look(DT);far=Math.max(far,s.kit[id].position.z);if(shove)near++;}
  expect(near).toBeGreaterThan(100);expect(s.state.stock[id]).toBe('staged');expect(far).toBeLessThan(EDGE-.4);expect(w.worst.get('light off the platform')?.deep??0).toBeLessThan(.02);expect(w.worst.get('person off the platform')?.deep??0).toBeLessThan(.06);
  play(s,{limit:120,until:()=>s.state.stock[id]==='pod'});expect(s.state.stock[id]).toBe('pod');s.dispose();
 },30000);
 it('every light has its own pod: that is the one it goes in, and the one it comes out of',()=>{
  for(const v of variants)for(const auto of [false,true]){const s=new WheelieShift(freshStart(initialNye(v)));s.auto=auto;let wrong=0,said=0;play(s,{until:()=>s.state.phase==='pack',each:()=>{s.seat.forEach((id,p)=>{if(id!==null&&s.number(p)!==id+1)wrong++;});const h=s.you;if(h?.verb==='BRAKE ON'&&s.target>=0){said++;if(h.to!=='POD '+h.label&&h.to!=='THE EDGE'||s.number(s.target)!==Number(h.label))wrong++;}}});expect(s.state.phase,v).toBe('pack');expect(wrong,v).toBe(0);if(!auto)expect(said).toBeGreaterThan(100);s.dispose();}
 },60000);
 it('the pods come round in the order of their numbers',()=>{
  const s=new WheelieShift(freshStart(initialNye('classic')));for(let p=0;p<POD_COUNT;p++)expect(s.number((p+1)%POD_COUNT)).toBe(s.number(p)%POD_COUNT+1);s.dispose();
 });
 it('a missed pod is no harm: its own light still goes in, and the player has the next',()=>{
  // Left standing at the edge, left standing in the block, and never even picked up.
  for(const when of ['edge','block','never'] as const){
   const s=new WheelieShift(upTo('classic','pods')),heard=new Set<ShiftEvent>();s.onEvent=e=>heard.add(e);play(s,{limit:60,until:()=>when==='never'?s.you?.verb==='TAKE HOLD':s.you?.kind==='push'&&(when==='block'||s.you.body.z>EDGE-1.7)});
   const id=Number(s.you!.label||s.you!.to.replace('LIGHT ',''))-1,own=s.podOf(id),turn=s.turn;expect(own,when).toBeGreaterThanOrEqual(0);
   for(let i=0;i<40*60&&!heard.has(when==='never'?'missed':'helped');i++){s.hand={throttle:0,steer:0,spray:false};s.step(DT);}expect(heard.has(when==='never'?'missed':'helped'),when).toBe(true);expect(s.state.mistakes).toBe(0);
   const w=new Watch(s);play(s,{limit:60,until:()=>s.state.stock[id]==='pod',each:()=>w.look(DT)});expect(s.state.stock[id],when).toBe('pod');expect(s.seat[own],when).toBe(id);/* On the same turn of the wheel, not the next. */expect(s.turn-turn,when).toBeLessThan(POD_COUNT/2);
   for(const [what,c] of w.worst)expect(c.deep,when+' '+what+' '+JSON.stringify(c)).toBeLessThan(/* Somebody squeezed between the player and a light, or two coming out past them: shoulder to shoulder. */when==='edge'?.4:.3);
   const n=s.state.manual;play(s,{limit:90,until:()=>s.state.manual>n});expect(s.state.manual,when).toBe(n+1);s.dispose();
  }
 },60000);
 it('the light goes along with its pod from the doorstep in, and one light to a pod',()=>{
  const s=new WheelieShift(upTo('classic','pods'));s.auto=true;let rode=0,worst=0;
  play(s,{limit:200,each:()=>{s.seat.forEach((id,p)=>{if(id!==null&&!s.holder(id)&&Math.abs(s.door(p))<8){rode++;worst=Math.max(worst,Math.abs(s.kit[id].position.x-s.door(p)-POD.side));}});const on=s.seat.filter(i=>i!==null);expect(new Set(on).size).toBe(on.length);}});
  expect(rode).toBeGreaterThan(100);expect(worst).toBeLessThan(.02);s.dispose();
 },30000);
 it('somebody is inside to take the front of the player’s light, and the first light is in hand soon after the start',()=>{
  const s=new WheelieShift(upTo('classic','pods')),took=new Set<number>(),held=new Set<number>();
  play(s,{limit:200,each:()=>{const t=s.touching(s.all[4]);if(t?.on==='front')took.add(t.id!);s.kit.forEach((_,i)=>{if(s.holder(i)===s.me)held.add(i);});}});
  const mine=[...held].filter(i=>s.state.stock[i]==='pod');expect(mine.length).toBeGreaterThan(2);expect(mine.filter(i=>took.has(i)).length).toBeGreaterThanOrEqual(mine.length-1);s.dispose();
  for(const v of variants){const n=new WheelieShift(freshStart(initialNye(v)));play(n,{limit:14,until:()=>n.you?.kind==='push'});expect(n.time,v).toBeLessThan(12);n.dispose();}
 },30000);
 it('the wheel closes: every pod a good step from the next, all the way round, and a clear gap between them at the platform',()=>{
  expect(PITCH-2*POD.half).toBeGreaterThan(POD.half);const at=(p:number)=>podAt(p,.37);
  for(let p=0;p<POD_COUNT;p++){const a=at(p),b=at((p+1)%POD_COUNT),d=Math.hypot(a.x-b.x,a.y-b.y);expect(d,'pod '+p).toBeGreaterThan(3.4);/* Dead even along the platform; the flat part is taken up on the way over the top, which gives a tenth there. */if(a.y===0&&b.y===0)expect(d,'pod '+p).toBeCloseTo(PITCH,6);else expect(d,'pod '+p).toBeLessThan(PITCH*1.12);}
 });
 it('nobody stands about: hands on within five seconds, and never more than fifteen with nothing to do, quick or slow',()=>{
  for(const v of variants)for(const slow of [0,3]){
   const s=new WheelieShift(freshStart(initialNye(v)));let tick=0,idle=0,most=0,first=-1,off=0,live=0;s.onEvent=e=>{if(e==='grab')off=slow;};
   while(s.time<900&&s.state.phase!=='complete'){off-=DT;s.hand=off>0?{throttle:0,steer:0,spray:false}:wheelieHand(s.you,tick++);s.step(DT);const at=s.you||s.busy;if(at&&first<0)first=s.time;if(s.state.phase==='show'){idle=0;if(faultPod(s.state)===null){if(!live)live=s.time;if(s.time-live>10)s.endShow();}}else idle=at?0:idle+DT;most=Math.max(most,idle);}
   expect(s.state.phase,v).toBe('complete');expect(first,v).toBeLessThan(5);expect(most,v+' '+slow).toBeLessThan(15);s.dispose();
  }
 },60000);
 it('left standing in the pod with a stiff brake, the player is off again before the doors shut',()=>{
  const s=new WheelieShift(upTo('classic','pods'));play(s,{limit:120,until:()=>s.state.manual===1});play(s,{limit:120,until:()=>!!s.you?.hold});expect(s.you?.hold).toBe(true);
  // A tap is not enough, and letting go for good is no trap either.
  s.hand={throttle:0,steer:0,spray:true};for(let i=0;i<8;i++)s.step(DT);s.hand={throttle:0,steer:0,spray:false};expect(s.you?.hold).toBe(true);for(let i=0;i<40*45;i++){s.step(DT);expect(s.me.root.position.x).toBeGreaterThan(OPEN.to-.2);}expect(s.me.root.position.z).toBeLessThan(EDGE);s.dispose();
 },30000);
 it('the strike opens with the first trucks loaded, and a saved one opens the same',()=>{
  for(const v of variants){const s=new WheelieShift(lateStart(upTo(v,'strike')));expect(s.kit.filter((k,i)=>s.aboardTruck(i)&&k.position.z<TRUCK.tail).length).toBe(v==='split-loads'?20:earlyHome(v));expect(count(s.state,'returned')).toBe(earlyOut(v));expect(s.wagons.filter(w=>w.here).length).toBe(v==='split-loads'?4:1);s.dispose();}
 });
 it('the wrong spare is refused and stays where it is',()=>{
  const s=new WheelieShift(diagnoseNye(upTo('midnight-recovery','show')));play(s,{limit:40,until:()=>s.you?.verb==='PICK UP'});const before=s.spares.map(c=>c.position.toArray());
  // Walk there as if the first case were the one wanted.
  const z=s.spares[0].position.z;for(let i=0;i<40*30&&!(s.you!.ready&&Math.abs(s.you!.body.z-z)<.2);i++){const h=s.you!,off=Math.hypot(h.goal.x-h.body.x,z-h.body.z),route=h.route.length>1?h.route:[[h.goal.x,z] as [number,number]];s.hand=wheelieHand({...h,goal:{...h.goal,z},route,fit:{...h.fit,off,on:false},ready:false},0);s.step(DT);}
  s.hand={throttle:0,steer:0,spray:false};for(let i=0;i<40;i++)s.step(DT);s.hand={throttle:0,steer:0,spray:true};s.step(DT);expect(s.state.mistakes).toBe(1);expect(faultPod(s.state)).toBe(FAULT_POD);expect(s.spares.map(c=>c.position.toArray())).toEqual(before);s.dispose();
 },30000);
 it('there is a clear way through the crew to the desk when a pod stays dark',()=>{
  const s=new WheelieShift(upTo('midnight-recovery','show'));let tick=0,walk=0,slow=0;
  while(s.state.cue==='pending'&&s.time<40){s.hand=wheelieHand(s.you,tick++);s.step(DT);if(s.you?.to==='THE DESK'){walk+=DT;if(s.you.body.speed<1)slow+=DT;}}
  expect(s.state.cue).toBe('diagnosed');expect(walk).toBeLessThan(12);expect(slow).toBeLessThan(1.5);s.dispose();
 },30000);
 it('somebody slow on the stick, who runs past the mark, still comes away with the right spare',()=>{
  for(const late of [.1,.15,.2,.25,.3]){
   const s=new WheelieShift(diagnoseNye(upTo('midnight-recovery','show')));let next=0,seen=JSON.stringify(s.you);
   // Acts on what was on the screen a moment ago, and holds that until the next look.
   while(faultPod(s.state)!==null&&s.time<120){if(s.time>=next){next=s.time+late;const h=JSON.parse(seen??'null');s.hand=wheelieHand(h,0);seen=JSON.stringify(s.you&&{...s.you,own:undefined});}else if(!s.you?.hold)s.hand={...s.hand,spray:false};s.step(DT);}
   expect(faultPod(s.state),'late by '+late+' '+JSON.stringify(s.you?.body)).toBeNull();expect(s.state.mistakes,'late by '+late).toBe(0);s.dispose();
  }
 },60000);
 it('every saved shift opens: any phase, part way through, in any order the old screen allowed',()=>{
  for(const v of variants)for(const [phase,some] of [['unload',0],['unload',5],['pods',0],['pods',7],['ready',0],['show',0],['strike',0],['strike',9],['pack',0],['pack',11],['dispatch',0],['complete',0]] as const){
   const old=upTo(v,phase,some),kept=JSON.stringify(old),s=new WheelieShift(old);expect(validNye(s.state),v+phase).toBe(true);expect(JSON.stringify(old)).toBe(kept);
   for(const p of ['truck','staged','pod','returned','packed'] as const)/* Never more than the last two still on the lorries: the rest are taken as brought up. */{const [from,to,most]=phase==='unload'?['truck','staged',2] as const:phase==='pack'?['returned','packed',POD_COUNT-earlyHome(v)] as const:['truck','truck',99] as const,over=from===to?0:Math.max(0,count(old,from)-most);expect(count(s.state,p),v+phase+p).toBe(count(old,p)-(p===from?over:0)+(p===to?over:0));}
   s.auto=true;const w=new Watch(s);play(s,{limit:6,each:()=>w.look(DT)});expect(w.worst.get('light in light')?.deep??0,v+phase+some).toBeLessThan(.05);s.dispose();
  }
  // The old screen let lights be taken in any order.
  let odd=upTo('classic','pods');for(const id of [30,3,17,9])odd=moveNye(odd,id,id);const t=tidy(odd);expect(count(t,'pod')).toBe(4);expect(validNye(t)).toBe(true);
 },60000);
 it('starts with trucks already off, slow creep, walking pace, and the guesses are one setting each',()=>{
  const s=freshStart(initialNye('classic'));expect(count(s,'staged')).toBe(EARLY_OFF-EARLY_IN);expect(count(s,'pod')).toBe(EARLY_IN);const late=lateStart(upTo('classic','strike'));expect(count(late,'returned')).toBe(earlyOut('classic'));expect(validNye(late)).toBe(true);expect(validNye(s)).toBe(true);expect(CREEP).toBeGreaterThanOrEqual(.3);expect(CREEP).toBeLessThanOrEqual(.4);expect(PACE.walk).toBeLessThanOrEqual(1.6);expect(PACE.push).toBeLessThan(PACE.walk);
  // Pods run dead level all along the way in, and there is a real gap under every doorstep.
  for(let p=0;p<POD_COUNT;p++){const x=doorX(p,3.3);if(x<OPEN.from+.5&&x>OPEN.to-.5)expect(podAt(p,3.3).y).toBe(0);}expect(SILL-EDGE).toBeGreaterThan(.3);expect(TRUCK.tail).toBeLessThan(-10);
  const spots=s.stock.map((_,i)=>restAt(s,i)).map(p=>p.x.toFixed(1)+','+p.z.toFixed(1)+','+p.y.toFixed(1));expect(new Set(spots).size).toBe(POD_COUNT-EARLY_IN+1);
 });
});
