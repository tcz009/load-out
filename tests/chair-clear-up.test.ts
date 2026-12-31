import {describe,expect,it} from 'vitest';
import {ChairHand} from '../src/chairs/chair-assist';
import {ChairJob,LEAN_MAX,MOVER,ahead,docksOf,handleOf,hallSolids,leanOf,newHall,turned,type Event,type Input} from '../src/chairs/chair-job';
import {BIN_HOME,BIN_OUT,CURTAIN,SETTINGS,SHIFTS,crewOf,noTally,score,stagesOf,type Settings,type Shift} from '../src/chairs/chair-plan';
import {freshSave,readSave,unlocked,validHall} from '../src/chairs/chair-save';
type Stuck={push:unknown;walker:unknown;given:number};
import {pedestrianClear,pedestrianSegmentClear} from '../src/render/pedestrian-nav';

/** Works a whole shift with the stick and the button, watching every stride. */
function play(shift:Shift,o:Settings=SETTINGS,limit=1500){
 const j=new ChairJob(newHall(shift,o),o),hand=new ChairHand(),events:Event[]=[],marks:Record<string,number>={};let t=0,through=0,lost=false;
 while(!j.done&&t<limit){
  const before=[j.h.me,...j.h.crew].map(p=>({x:p.x,z:p.z})),pushed=j.h.push,held=j.hands.length,pre=hallSolids(j.h,shift,o);
  const input=hand.next(1/40,j);j.step(1/40,input);t+=1/40;events.push(...j.events);for(const e of j.events)if(e.kind==='stage'||e.kind==='done')marks[e.id??'done']=Math.round(t);const swap=j.events.some(e=>e.kind==='swap');/* the player is somebody else now, and starts where they came in */j.events=[];
  // Where everybody is must be clear floor, and so must the way they took.
  const solids=hallSolids(j.h,shift,o,j.h.push);[j.h.me,...j.h.crew].forEach((p,i)=>{if(!pedestrianClear(p,i?hallSolids(j.h,shift,o):solids,.265))through++;else if(!(i===0&&(pushed||j.h.push||swap))&&!pedestrianSegmentClear(before[i],p,pre,.265))through++;});void held;
  if(hand.lost){lost=true;break;}
 }
 return {j,t,events,through,lost,marks};
}
const n=(l:Event[],k:Event['kind'])=>l.filter(e=>e.kind===k).length;
describe('chair clear-up',()=>{
 for(const shift of SHIFTS)it('shift '+shift.id+' can be worked from start to finish',()=>{
  const r=play(shift),c=r.j.h;const dbg={t:Math.round(r.t),marks:r.marks,lost:r.lost,through:r.through,stage:c.stage,push:c.push,hands:r.j.hands.length,loose:c.chairs.filter(x=>x.at==='floor').length,stacks:c.stacks.map(s=>s.slot+':'+s.items.length).join(' '),me:c.me,trolley:c.trolley,tally:c.tally,stars:score(shift,c.tally).stars};
  if(process.env.SHOW)process.stderr.write(JSON.stringify(dbg)+'\n');
  expect(dbg).toMatchObject({lost:false,through:0,stage:'lights'});expect(r.j.done).toBe(true);void n;
 });

 // The four guesses are one setting each. Turning any of them round still gives a shift that can be finished.
 for(const [name,change] of [['stacks of six',{stackHeight:6}],['carried by hand',{movedBy:'carried'}],['chairs that link',{chairsLink:true}],['rubbish before chairs',{first:'rubbish'}],['rubbish off the seat into the sack',{seatRubbish:'sack'}],['rows before the cleaners',{rowsAfterClean:false}]] as const)it('still works with '+name,()=>{
  const o={...SETTINGS,...change} as Settings,r=play(SHIFTS[0],o);expect({lost:r.lost,through:r.through,stage:r.j.h.stage}).toEqual({lost:false,through:0,stage:'lights'});expect(r.j.done).toBe(true);
 });
 it.each([77,311,507])('nobody gets through anything solid, however hard the stick is pushed (run %i)',by=>{
  // Three hundred wild charges about each hall: on foot, with chairs in hand, behind the stack mover and with the button mashed.
  for(const shift of SHIFTS){
   let seed=shift.id*by;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;const h=newHall(shift);h.stage='chairs';h.litter=[];const j=new ChairJob(h);let bad=0,pushedInto=0,moved=0;
   for(let k=0;k<300;k++){const a=r()*Math.PI*2,act=r()<.4,letGo=r()<.12;for(let t=0;t<40;t++){const was=[h.me,...h.crew].map(p=>({x:p.x,z:p.z})),pre=hallSolids(h,shift),p0=h.push;j.step(1/30,{x:Math.sin(a),z:Math.cos(a),act:act&&t%9<6,letGo:letGo&&t===0});
    const solids=hallSolids(h,shift,SETTINGS,h.push==='trolley'?'trolley-0':h.push);[h.me,...h.crew].forEach((p,i)=>{if(!pedestrianClear(p,i?hallSolids(h,shift,SETTINGS,h.crew[i-1].push?'trolley-'+i:''):solids,.265)||!(i?h.crew[i-1].push:p0||h.push)&&!pedestrianSegmentClear(was[i],p,pre.filter(b=>solids.some(s=>s.id===b.id&&s.x===b.x&&s.z===b.z)),.265))bad++;moved+=Math.hypot(p.x-was[i].x,p.z-was[i].z);});
    for(const g of j.rigs)if(j.pushes(g)&&j.blocks(g,g.cart,g.cart.tilt,undefined,.265))pushedInto++;}}
   expect({shift:shift.id,bad,pushedInto}).toEqual({shift:shift.id,bad:0,pushedInto:0});expect(moved).toBeGreaterThan(150);
  }
 },120000);
 /** A hall with a full stack on the mover, balanced on its wheels. */
 const loaded=(lean=0)=>{const s=SHIFTS[0],h=newHall(s);h.stage='chairs';h.litter=[];h.chairs.slice(0,8).forEach(c=>{c.at='stack';});h.chairs.slice(8,23).forEach((c,i)=>{c.x=-5.4+i*.7;c.z=i<4||i>10?-4.2:-3.4;c.yaw=0;});h.stacks=[{slot:'trolley-0',items:Array.from({length:8},(_,i)=>({id:i+1,dx:i===3?lean:0,dz:0}))}];h.trolley={x:0,z:2.4,yaw:0,tilt:MOVER.balance};h.push='trolley';Object.assign(h.me,handleOf(h.trolley));return new ChairJob(h);};
 /** A hall with one full stack on its tape and the player holding the empty mover, arms in under it. */
 const under=()=>{const s=SHIFTS[0],h=newHall(s),d=docksOf('spot',s)[0];h.stage='chairs';h.litter=[];h.chairs.slice(0,8).forEach(c=>{c.at='stack';});h.stacks=[{slot:d.id,items:h.chairs.slice(0,8).map(c=>({id:c.id,dx:0,dz:0}))}];h.trolley={...d.pose,tilt:MOVER.ride};h.push='trolley';Object.assign(h.me,handleOf(h.trolley));return new ChairJob(h);};
 it('a stack is tipped back to the balance point: let go early it sits down, too far and the top shifts, right and it rides',()=>{
  const tip=(to:number)=>{const j=under(),seen:string[]=[];const go=(act:boolean)=>{j.events=[];j.step(1/60,{x:0,z:0,act});seen.push(...j.events.map(e=>e.kind));};for(let t=0;t<4&&j.h.trolley.tilt>.01||!j.ride.tipping&&t<4;t+=1/60)go(true);expect(j.ride.tipping).toBe('spot-1');for(let t=0;t<3&&j.h.trolley.tilt<to;t+=1/60)go(true);for(let t=0;t<1.5;t+=1/60)go(false);return {j,seen};};
  const short=tip(.2);expect(short.seen).toContain('back');expect(short.j.stackAt('spot-1')?.items).toHaveLength(8);
  const right=tip(MOVER.balance);expect(right.seen).toContain('load');expect(right.seen).not.toContain('over');expect(right.j.stackAt('trolley-0')?.items).toHaveLength(8);expect(right.j.h.trolley.tilt).toBeCloseTo(MOVER.balance,2);
  const far=tip(MOVER.far+.04);expect(far.seen.filter(k=>k==='over')).toHaveLength(1);expect(far.j.stackAt('trolley-0')?.items).toHaveLength(8);
  // A good second and more to let go in.
  expect((MOVER.far-MOVER.short)/.55).toBeGreaterThan(.5);
 });
 it('the mover only goes in under a stack square on from behind',()=>{
  const {j,d}=(()=>{const j=under();return {j,d:docksOf('spot',SHIFTS[0])[0]};})();j.h.trolley.tilt=0;expect(j.blocks(j.ride,d.pose,0)).toBeNull();
  for(const turn of [.5,1.2,Math.PI])expect(j.blocks(j.ride,{...ahead({...d.slot,yaw:d.slot.yaw+turn},0,-MOVER.dock),yaw:d.slot.yaw+turn},0),'turned '+turn).toBe('stack-spot-1');
 });
 it('a chair set down square stays square, and crooked ones lean until the top comes off',()=>{
  const j=new ChairJob(newHall(SHIFTS[0]));j.h.stage='chairs';j.h.litter=[];const put=(x:number)=>{const c=j.h.chairs.find(c=>c.at==='floor')!;c.at='you';const slot=j.places()[0];j.aim={kind:'stack',to:slot,x,z:0,drop:-1,t:0};j.step(1/60,{x:0,z:0,act:false,release:true});for(let i=0;i<20;i++)j.step(1/60,{x:0,z:0,act:false});return j.stackAt(slot)!;};
  const lean=(k:ReturnType<typeof put>)=>Math.hypot(leanOf(k).x,leanOf(k).z);put(0);expect(lean(put(.02))).toBeLessThan(.02);expect(j.h.tally).toMatchObject({clean:2,crooked:0});expect(lean(put(.12))).toBeGreaterThan(.1);expect(j.h.tally.crooked).toBe(1);
  put(.12);const k=put(.12);expect(j.h.tally.spills).toBe(1);expect(lean(k)).toBeLessThanOrEqual(LEAN_MAX);expect(j.h.chairs.filter(c=>c.at==='floor'&&c.tip).length).toBeGreaterThan(0);
  // Let go of one that is nowhere near and it stays in the player's hands.
  const c=j.h.chairs.find(c=>c.at==='floor')!;c.at='you';j.aim={kind:'stack',to:k.slot,x:.3,z:0,drop:-1,t:0};j.events=[];j.step(1/60,{x:0,z:0,act:false,release:true});expect(j.events.some(e=>e.kind==='miss')).toBe(true);expect(j.hands).toHaveLength(1);
 });
 it('a stack on the mover sways on a hard corner and rides level on a gentle one; a leaning stack sheds its top first',()=>{
  const corner=(j:ChairJob,push:number,turn:number)=>{let most=0;const go=(i:Input,s:number)=>{for(let t=0;t<s;t+=1/60){j.step(1/60,i);most=Math.max(most,Math.abs(j.sway.x));}};go({x:0,z:-push,act:false},0);for(let t=0;t<2.6;t+=1/60){const a=j.h.trolley.yaw+(t>.5?turn:0);go({x:Math.sin(a)*push,z:Math.cos(a)*push,act:false},1/60);}return most;};
  const hard=corner(loaded(),1,.55),soft=corner(loaded(),.45,.2);expect(hard).toBeGreaterThan(soft*2);expect(soft).toBeLessThan(.08);
  const j=loaded(.24);corner(j,1,.6);const straight=loaded();corner(straight,1,.6);expect(j.h.tally.spills).toBeGreaterThanOrEqual(straight.h.tally.spills);
 });
 it('two chairs can be carried, and are dropped by rushing about with them',()=>{
  const j=new ChairJob(newHall(SHIFTS[0]));j.h.stage='chairs';j.h.litter=[];j.h.chairs[0].at='you';j.h.chairs[1].at='you';for(let t=0;t<9;t+=1/60){const a=Math.floor(t*4)%2?1:-1;j.step(1/60,{x:a,z:0,act:false});if(j.h.tally.drops)break;}expect(j.h.tally.drops).toBe(1);expect(j.hands).toHaveLength(1);
 });
 it('the last chair is behind the curtain, and the count comes up one short without it',()=>{
  const r=play(SHIFTS[0]),kinds=r.events.map(e=>e.kind);expect(kinds.indexOf('short')).toBeGreaterThan(-1);expect(kinds.indexOf('curtain')).toBeGreaterThan(kinds.indexOf('short'));expect(r.j.counted).toBe(24);const last=newHall(SHIFTS[0]).chairs[23];expect(last.x).toBeLessThan(CURTAIN.x);
 });
 it('shift three ends with two straight rows on the tape',()=>{
  const {j}=play(SHIFTS[2]),out=j.h.chairs.filter(c=>c.at==='row');expect(out).toHaveLength(12);for(const m of SHIFTS[2].rows){const c=out.find(c=>Math.hypot(c.x-m.x,c.z-m.z)<.1);expect(c).toBeDefined();expect(Math.abs(turned(c!.yaw-m.yaw))).toBeLessThan(.2);}
 });
 it('chairs come first and the cleaners last, and what was on the seats is on the floor for them',()=>{
  expect(stagesOf(SHIFTS[0]).map(s=>s.id)).toEqual(['chairs','count','litter','sweep','bin','lights']);expect(stagesOf(SHIFTS[2]).map(s=>s.id)).toEqual(['chairs','count','litter','sweep','bin','rows','lights']);
  for(const s of SHIFTS){expect(crewOf('chairs',s)).toBe('chairs');expect(crewOf('sweep',s)).toBe('cleaners');expect(crewOf('lights',s)).toBe(s.rows.length?'chairs':'cleaners');}
  const h=newHall(SHIFTS[0]),j=new ChairJob(h);while(h.stage!=='litter'){expect(h.binned).toBe(0);j.wrapUp();}
  expect(h.fallen.map(f=>f.id).sort()).toEqual([...h.litter].sort());expect(h.litter).toHaveLength(8);expect(j.events.filter(e=>e.kind==='swap').map(e=>e.id)).toEqual(['cleaners']);for(const f of h.fallen)expect(pedestrianClear(f,hallSolids(h,SHIFTS[0]),.5)).toBe(true);
 });
 it('a shift saved in the old order opens with nothing lost',()=>{
  const old=(stage:string,change:(h:Record<string,unknown>)=>void=()=>{})=>{const h=JSON.parse(JSON.stringify(newHall(SHIFTS[2])));delete h.fallen;h.stage=stage;change(h);return readSave(JSON.stringify({...freshSave(3,[3,3,0]),phase:'work',hall:h}));};
  // Half the seats cleared, three bits in the sack.
  const a=old('litter',h=>{h.litter=[1,2,3];h.sack=3;h.binned=6;});expect(a).toMatchObject({phase:'work',stars:[3,3,0]});expect(a.hall).toMatchObject({stage:'chairs',litter:[1,2,3],sack:0,binned:9,fallen:[]});
  // Rows already going out, which used to come before the bin.
  const j=new ChairJob(newHall(SHIFTS[2]));while(j.h.stage!=='rows')j.wrapUp();const b=old('rows',h=>{Object.assign(h,JSON.parse(JSON.stringify(j.h)),{bin:{...BIN_HOME}});delete h.fallen;});expect(b.phase).toBe('work');expect(b.hall.bin).toEqual(BIN_OUT);const k=new ChairJob(b.hall);k.wrapUp();k.wrapUp();expect(k.done).toBe(true);
 });
 it('a shift saved when stacks went on a flat trolley opens with every chair still there',()=>{
  type H=ReturnType<typeof newHall>;const flat=(n:number,stage:string,build:(h:H)=>void)=>{const h=newHall(SHIFTS[n]);h.stage=stage as H['stage'];build(h);const o=JSON.parse(JSON.stringify(h));delete o.trolley.tilt;for(const c of o.crew){delete c.cart;delete c.push;}return readSave(JSON.stringify({...freshSave(SHIFTS[n].id,[3,3,0]),phase:'work',hall:o}));};
  const stack=(h:H,slot:string,from:number)=>{const l=h.chairs.slice(from,from+8);l.forEach(c=>{c.at='stack';});h.stacks.push({slot,items:l.map(c=>({id:c.id,dx:0,dz:0}))});};
  // Two stacks on the trolley: both keep their chairs, each on tape of its own.
  const a=flat(0,'chairs',h=>{stack(h,'trolley-0',0);stack(h,'trolley-1',8);h.push='trolley';});expect(a.phase).toBe('work');expect(a.hall.push).toBe('');expect(a.hall.stacks.map(k=>k.items.length)).toEqual([8,8]);expect(new Set(a.hall.stacks.map(k=>k.slot)).size).toBe(2);
  // Chairs away and the cleaners in: all of them are still away, ten high now.
  const b=flat(1,'sweep',h=>{h.litter=[];for(let i=0;i<48;i+=8)stack(h,'bay-'+(i/8+1),i);h.open=true;});expect(b.phase).toBe('work');expect(b.hall.stage).toBe('sweep');expect(b.hall.stacks.reduce((n,k)=>n+k.items.length,0)).toBe(48);
  for(const save of [a,b]){const j=new ChairJob(save.hall);for(let n=0;!j.done&&n<9;n++)j.wrapUp();expect(j.done).toBe(true);}
 });
 it('the crew can always finish the step in hand, from anywhere in it',()=>{
  for(const shift of SHIFTS)for(const start of stagesOf(shift)){const h=newHall(shift),j=new ChairJob(h);while(h.stage!==start.id)j.wrapUp();j.wrapUp();const s=hallSolids(h,shift);expect(pedestrianClear(h.me,s)).toBe(true);for(const c of h.crew)expect(pedestrianClear(c,s)).toBe(true);expect(validHall(JSON.parse(JSON.stringify(h)))).toBe(true);if(start.id!=='lights')expect(h.stage).not.toBe(start.id);else expect(j.done).toBe(true);}
  // Half way through, with hands full and the mover loaded.
  const j=loaded();j.wrapUp();expect(j.h.stage).toBe('count');expect(j.h.stacks.reduce((k,s)=>k+s.items.length,0)).toBe(23);
 });
 it('a shift can be left and picked up again at any moment',()=>{
  const shift=SHIFTS[1];let j=new ChairJob(newHall(shift)),hand=new ChairHand(),t=0,saves=0;while(!j.done&&t<900){j.step(1/40,hand.next(1/40,j));t+=1/40;if(Math.floor(t/7)>saves){saves++;const text=JSON.stringify({...freshSave(2,[3,0,0]),phase:'work',hall:j.h}),back=readSave(text);expect(back.phase).toBe('work');expect(back.hall).toEqual(JSON.parse(JSON.stringify(j.h)));j=new ChairJob(back.hall);hand=new ChairHand();}}
  expect(j.done).toBe(true);expect(saves).toBeGreaterThan(30);
 },120000);
 it('a shift saved with fewer of the crew on it opens where it was, with the others walked in',()=>{
  for(const [n,had] of [[0,0],[1,1]] as const){const s=SHIFTS[n],j=new ChairJob(newHall(s)),hand=new ChairHand();for(let i=0;i<60*3;i++)j.step(1/60,hand.next(1/60,j));const h=JSON.parse(JSON.stringify(j.h));for(const c of h.chairs)if(/^crew-/.test(c.at))c.at='floor';h.crew=h.crew.slice(0,had).map((c:object)=>({...c,hand:0}));
   const back=readSave(JSON.stringify({...freshSave(s.id as 1|2,[3,0,0]),phase:'work',hall:h}));expect(back.phase).toBe('work');expect(back.hall.crew).toHaveLength(s.crew);expect(back.hall.me).toEqual(h.me);const k=new ChairJob(back.hall),again=new ChairHand();for(let t=0;t<700&&!k.done;t+=1/40)k.step(1/40,again.next(1/40,k));expect(k.done).toBe(true);}
 });
 it('nobody waits for ever on one of the crew who has got their empty mover boxed in',()=>{
  // A player who decides ten or five times a second leaves the crew in different places from one who never blinks.
  for(const every of [6,12]){const j=new ChairJob(newHall(SHIFTS[2])),hand=new ChairHand();let i:Input={x:0,z:0,act:false};for(let n=0;n<60*700&&!j.done;n++){if(n%every===0)i=hand.next(every/60,j);j.step(1/60,i);if(i.letGo)i={...i,letGo:false};j.events=[];}expect(j.done,'every '+every+' steps, at '+j.h.stage).toBe(true);}
 },120000);
 it.each([['never lets go of a mover',(w:Stuck)=>{w.push={next:()=>({x:0,z:0,act:false})};}],['never gets anywhere on foot',(w:Stuck)=>{w.walker={step:(p:object)=>({...p})};}]] as const)('the job still gets done when one of the crew %s',(_,jam)=>{
  for(const s of SHIFTS.slice(1)){/* A quick player takes every stack themselves, so this one looks the other way until a mate has had to take one. */let had=0;for(let who=0;who<s.crew;who++){const j=new ChairJob(newHall(s)),hand=new ChairHand(),w=(j as unknown as {workers:Stuck[]}).workers[who];let t=0,given=0;for(;t<1500&&!j.done;t+=1/60){jam(w);const i=hand.next(1/60,j);j.step(1/60,_.includes('mover')&&!given&&t>20&&t<200&&!j.h.push?{x:0,z:0,act:false}:i);given=Math.max(given,Number(j.h.crew[who].push));j.events=[];}had+=given;expect(j.done,'shift '+s.id+', crew '+who+', at '+j.h.stage).toBe(true);}console.log('shift '+s.id+': '+had+' of '+s.crew+' held on to a mover');if(_.includes('mover'))expect(had,'shift '+s.id+': nobody ever had a mover').toBeGreaterThan(0);}
 },240000);
 it('a damaged save starts the shift afresh and keeps the stars',()=>{
  const good={...freshSave(2,[2,0,0]),phase:'work' as const};for(const spoil of [(h:typeof good.hall)=>{h.chairs.pop();},(h:typeof good.hall)=>{h.chairs[3].x=NaN;},(h:typeof good.hall)=>{h.chairs[3].at='stack';},(h:typeof good.hall)=>{h.stacks=[{slot:'moon-1',items:[{id:1,dx:0,dz:0}]}];},(h:typeof good.hall)=>{h.stage='rows';}]){const o=JSON.parse(JSON.stringify(good));spoil(o.hall);const s=readSave(JSON.stringify(o));expect(s.phase).toBe('brief');expect(s.shift).toBe(2);expect(s.stars).toEqual([2,0,0]);}
  expect(readSave('not json')).toEqual(freshSave());expect(readSave(JSON.stringify({...freshSave(3),phase:'work'})).shift).toBe(1);expect(unlocked({stars:[1,0,0]},2)).toBe(true);expect(unlocked({stars:[1,0,0]},3)).toBe(false);
 });
 it('stars fall for crooked chairs, spills and the crew doing it, never below one',()=>{
  const s=SHIFTS[0],t=noTally();expect(score(s,t)).toMatchObject({total:1000,stars:3,lines:[]});expect(score(s,{...t,helped:6})).toMatchObject({total:1000,stars:3,lines:[]});expect(score(s,{...t,crooked:3}).stars).toBe(3);expect(score(s,{...t,crooked:6,spills:2}).stars).toBe(2);expect(score(s,{...t,crooked:40,spills:9,drops:9,knocks:20,helped:6})).toMatchObject({stars:1});expect(score(SHIFTS[2],{...t,time:840}).lines).toHaveLength(1);
 });
 it('every dock can be stood in without touching a stack',()=>{
  for(const shift of SHIFTS)for(const kind of ['spot','bay','set'] as const)for(const d of docksOf(kind,shift)){const h=newHall(shift),j=new ChairJob(h);for(const c of h.chairs)c.at='you';expect(j.blocks(j.ride,d.pose,0),shift.id+' '+d.id).toBeNull();}
 });
 it('the crew can take over a mess: they straighten a leaning stack and finish without knocking it down',()=>{
  const s=SHIFTS[0],h=newHall(s);h.stage='chairs';h.litter=[];h.chairs.slice(0,6).forEach(c=>{c.at='stack';});h.stacks=[{slot:'spot-1',items:h.chairs.slice(0,6).map((c,i)=>({id:c.id,dx:i%2?.09:.1,dz:.02}))}];const j=new ChairJob(h),hand=new ChairHand();let t=0;while(j.h.stage==='chairs'&&t<400){j.step(1/40,hand.next(1/40,j));t+=1/40;}
  expect(j.h.stage).toBe('count');expect(j.h.tally.spills).toBeLessThanOrEqual(1);
 });
 it('a bin against the wall still goes where it is pushed',()=>{
  const h=newHall(SHIFTS[0]);h.stage='bin';h.litter=[];h.chairs.forEach((c,i)=>{c.at='stack';void i;});h.push='bin';Object.assign(h.bin,{x:-4.06,z:8.4,yaw:1.99});const j=new ChairJob(h);for(let t=0;t<3;t+=1/60)j.step(1/60,{x:.63,z:-.52,act:false});expect(h.bin.x).toBeGreaterThan(-2);
 });
});
