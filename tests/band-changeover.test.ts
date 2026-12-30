import {besideDrape} from '../src/changeover/changeover-plan';
import {describe,expect,it} from 'vitest';
import {ChangeAssist,RiserPilot,clearRun} from '../src/changeover/changeover-assist';
import {BAY,BLOCK_SIZE,MC,PIECES,SHIFTS,SOCKETS,WALLS,fixedSolids,socketName,type ShiftPlan} from '../src/changeover/changeover-plan';
import {SAVE_KEY,TIP,activeRiser,beginShift,CLEAR,calling,errandOver,freshSave,itemsOf,pushing,readSave,riserMiss,score,shiftOf,solidsNow,targets,tipFor,touch,unlocked,type ChangeSave} from '../src/changeover/changeover-state';
import {MARK,RISER,RiserMotion,markGrade,markMiss,pusherSpot,still,type RiserInput} from '../src/changeover/riser-motion';
import {StageWalk,walkable} from '../src/changeover/stage-walk';
import {Follower,MANAGER,PACE,STANDING,SecondHand,actRoles,doorSpot,person,rollingRiser} from '../src/changeover/stage-crew';
import {wrapAngle} from '../src/plant/forklift-motion';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
const IDLE:RiserInput={throttle:0,steer:0,side:0},body={hx:1,hz:1,top:2},DT=1/60,HALF=Math.PI/2;
const run=(m:RiserMotion,n:number,i:RiserInput,solids:Parameters<RiserMotion['step']>[2]=[],braked=false)=>{for(let t=0;t<n;t+=DT)m.step(DT,i,solids,braked);return m;};
const begin=(id:1|2|3)=>{const s=beginShift({stars:[3,3,3],tips:[0,0,0]},id);s.phase='clear';return s;};
const ok=(s:ChangeSave,thing:string,by={})=>{const d=touch(s,thing,by);expect(d.ok,thing+': '+d.say).toBe(true);return d.s;};
const no=(s:ChangeSave,thing:string,by={})=>{const d=touch(s,thing,by);expect(d.ok,thing).toBe(false);return d;};
/** Touches the right thing each time, putting risers straight on their marks. */
function clean(s:ChangeSave,until:(s:ChangeSave)=>boolean){
 for(let i=0;i<400&&!until(s);i++){const r=activeRiser(s);if(r&&s.risers[r.id].step==='rolling'){Object.assign(s.risers[r.id],r.to);s=ok(s,'brake:'+r.id+':0');continue;}
  if(r&&s.phase!=='on'||r&&!targets(s)[0]?.thing.startsWith('skirt')){const n=s.risers[r!.id],b=n.brakes.findIndex(q=>q===(n.step==='locked'));s=ok(s,'brake:'+r!.id+':'+b);continue;}
  const t=targets(s)[0];expect(t,'something to do in '+s.phase).toBeTruthy();s=t.thing==='box'?ok(s,'sock:'+itemsOf(shiftOf(s)).find(o=>o.key===s.hold!.id)!.item.socket):ok(s,t.thing);}
 return s;
}
describe('pushing a riser',()=>{
 it('is heavy: slow to start, slow to stop, and carries on the way it was going',()=>{
  const m=new RiserMotion(still(0,0,0),body);run(m,.5,{...IDLE,throttle:1});expect(m.speed).toBeGreaterThan(.1);expect(m.speed).toBeLessThan(.45);
  run(m,3,{...IDLE,throttle:1});expect(m.speed).toBeCloseTo(RISER.forward,1);const z=m.pose.z;run(m,1,IDLE);expect(m.stopped).toBe(false);expect(m.pose.z-z).toBeGreaterThan(.8);run(m,4,IDLE);expect(m.stopped).toBe(true);
 });
 it('kicks to one side until the castors have swung round, then runs straight',()=>{
  const m=new RiserMotion({...still(0,0,0),castor:HALF},body);let most=0;for(let t=0;t<1;t+=DT){m.step(DT,{...IDLE,throttle:1},[]);most=Math.max(most,Math.abs(m.pose.vx));}
  expect(most).toBeGreaterThan(.03);run(m,2,{...IDLE,throttle:1});expect(Math.abs(m.pose.vx)).toBeLessThan(.02);expect(Math.abs(m.pose.castor)).toBeLessThan(.05);
 });
 it('will not move with the brakes on, and says so once',()=>{const m=new RiserMotion(still(0,0,0),body);run(m,1,{...IDLE,throttle:1},[],true);expect(m.pose).toMatchObject({x:0,z:0});expect(m.events).toEqual([{kind:'braked',id:'brakes',hit:0}]);});
 it('stops against solid things and reports one bump, not sixty',()=>{const m=new RiserMotion(still(0,0,0),body);run(m,5,{...IDLE,throttle:1},[{id:'case',x:0,z:3,hx:.5,hz:.5}]);expect(m.pose.z).toBeLessThanOrEqual(1.51);expect(m.pose.z).toBeGreaterThan(1.3);expect(m.events.filter(e=>e.kind==='bump')).toHaveLength(1);expect(m.events[0].hit).toBeGreaterThan(.3);});
 it('steers and walks sideways, and creeps for the last bit',()=>{
  const a=run(new RiserMotion(still(0,0,0),body),2,{...IDLE,steer:1});expect(a.pose.heading).toBeLessThan(-.5);const b=run(new RiserMotion(still(0,0,0),body),3,{...IDLE,side:1});expect(b.pose.x).toBeGreaterThan(.6);
  const c=run(new RiserMotion(still(0,0,0),body),4,{...IDLE,throttle:1,creep:true});expect(c.speed).toBeLessThan(.6);
 });
 it('scores square and close above merely near',()=>{
  const g=(x:number,yaw:number)=>markGrade(markMiss({x,z:0,heading:yaw},{x:0,z:0,heading:0},MARK));expect(g(.03,.01)).toBe(1);expect(g(.15,.05)).toBeLessThan(.9);expect(g(.3,.18)).toBeLessThan(.3);expect(g(.5,0)).toBe(0);expect(g(.03,.15)).toBeLessThan(g(.03,.02));
 });
});
describe('the plan',()=>{
 it('gives every channel once, from the changeover sheet, and leaves Mic 1 to the MC',()=>{
  expect(SOCKETS.map(s=>s.id).sort()).toEqual(['I1','I2','I3','L1','L2','M1','M2','M3']);expect(socketName('M1')).toBe('Mic 1');expect(socketName('I2')).toBe('Monitor 2');
  for(const p of SHIFTS)for(const list of [p.clear,p.set]){const used=list.map(i=>i.socket);expect(new Set(used).size).toBe(used.length);expect(used).not.toContain('M1');}
 });
 it('has one more thing to push each shift: none, one off and one on, then two and the cart',()=>{expect(SHIFTS.map(p=>[p.risersOff.length,p.risersOn.length,p.prop?1:0])).toEqual([[0,0,0],[1,1,0],[1,2,1]]);expect(SHIFTS[2].blocks.length).toBeGreaterThan(SHIFTS[1].blocks.length);expect(Math.hypot(MC.x,MC.z)).toBeGreaterThan(3);});
 for(const p of SHIFTS)it(p.name+': every riser has a clear way, past the parked one',()=>{
  const s=begin(p.id);for(const r of p.risersOff){const all=solidsNow(s,r.id).filter(o=>!o.id.startsWith('item-clear'));let q=r.from;for(const w of r.route){expect(clearRun(q,w,r,all),r.id+' to '+w.x).toBe(true);q=w;}Object.assign(s.risers[r.id],r.to);}
  for(const r of [...p.risersOn,...p.prop?[p.prop]:[]]){const all=solidsNow(s,r.id).filter(o=>!o.id.startsWith('item-clear'));let q=r.from;for(const w of r.route){expect(clearRun(q,w,r,all),r.id+' to '+w.x+','+w.z).toBe(true);q=w;}Object.assign(s.risers[r.id],r.to);}
 });
});
describe('the order of work',()=>{
 it('front line first: the riser will not be touched until mics, wedges and pedals are cleared',()=>{
  let s=begin(2);const d=no(s,'brake:old:0');expect(d.say).toMatch(/Front line first/);expect(d.s).toBe(s);
  s=clean(s,q=>q.phase!=='clear');expect(s.phase).toBe('off');expect(shiftOf(s).clear.every(i=>s.items['clear:'+i.id].at==='case')).toBe(true);no(s,'brake:keys:0');ok(s,'brake:old:0');
 });
 it('unplugs before lifting, and only into the right case',()=>{
  let s=begin(1);const id='item:clear:vox';s=ok(s,id);expect(s.items['clear:vox']).toMatchObject({at:'stage',lead:null});s=ok(s,id);expect(s.hold).toEqual({kind:'item',id:'clear:vox'});no(s,'item:clear:gtr');no(s,'case:wedge');s=ok(s,'case:mic');expect(s.items['clear:vox'].at).toBe('case');expect(s.hold).toBeNull();
 });
 it('rolls the old riser to the bay, brakes on all four, before the next one moves',()=>{
  let s=clean(begin(2),q=>pushing(q));const r=activeRiser(s)!;expect(r.id).toBe('old');expect(no(s,'brake:old:0').say).toMatch(/bay/);Object.assign(s.risers.old,BAY);expect(no(s,'brake:old:0',{moving:true}).say).toMatch(/stop/);
  s=ok(s,'brake:old:0');s=ok(s,'brake:old:1');s=ok(s,'brake:old:2');expect(s.phase).toBe('off');s=ok(s,'brake:old:3');expect(s.phase).toBe('on');expect(s.risers.old.brakes).toEqual([true,true,true,true]);
  expect(no(s,'piece:kick').say).toMatch(/next act is on/);no(s,'item:set:mic-a');no(s,'steps');
 });
 it('will not brake a new riser off its marks, then wants skirt and steps before the front line',()=>{
  let s=clean(begin(2),q=>q.phase==='on'&&pushing(q));const r=activeRiser(s)!;Object.assign(s.risers.keys,{x:r.to.x+.5,z:r.to.z,heading:r.to.heading});expect(no(s,'brake:keys:0').say).toMatch(/green marks/);
  Object.assign(s.risers.keys,{x:r.to.x+.12,z:r.to.z,heading:r.to.heading+.05});for(const i of [0,1,2,3])s=ok(s,'brake:keys:'+i);expect(s.risers.keys.off).toBeCloseTo(.12,2);expect(s.phase).toBe('on');no(s,'steps');
  s=ok(s,'skirt:keys:0');expect(s.hold?.kind).toBe('skirt');no(s,'skirt:keys:0');s=ok(s,'skirt:keys:1');expect(s.hold).toBeNull();s=ok(s,'steps');s=ok(s,'steps-mark');expect(s.phase).toBe('set');expect(riserMiss(r,s.risers.keys).inside).toBe(true);
 });
 it('finds crossed leads at the line check, and lets them be put right',()=>{
  let s=clean(begin(1),q=>q.phase==='set');for(const [i,sock] of [['mic-a','M3'],['mic-b','M2'],['keys','L1'],['wedge-a','I1'],['wedge-b','I2']]){s=ok(s,'item:set:'+i);s=ok(s,'mark:'+i);s=ok(s,'item:set:'+i);if(i==='mic-b')no(s,'sock:M3');s=ok(s,'sock:'+sock);}
  expect(s.phase).toBe('check');expect(calling(s)!.id).toBe('mic-a');const wrong=touch(s,'item:set:mic-b');expect(wrong.ok).toBe(false);expect(wrong.s.tally.calls).toBe(1);
  s=ok(s,'item:set:mic-a');expect(s.phase).toBe('set');expect(s.tally.patch).toBe(1);s=clean(s,q=>q.phase==='check');expect(s.items['set:mic-a'].lead).toBe('M2');expect(s.items['set:mic-b'].lead).toBe('M3');s=clean(s,q=>q.phase==='stand');s=ok(s,'wing');expect(s.phase).toBe('result');
 });
 it('leaves the MC’s mic live',()=>{const s=begin(3),d=no(s,'mc');expect(d.s.tally.mc).toBe(1);expect(no(d.s,'mc').s.tally.mc).toBe(1);const t=clean(s,q=>q.hold?.kind==='lead');expect(no(t,'sock:M1').say).toMatch(/MC/);});
 it('strips the old riser only after the go, and keeps the cart for last',()=>{
  let s=clean(begin(3),q=>q.phase==='prop');expect(s.checked).toBe(shiftOf(s).set.length);expect(activeRiser(s)!.id).toBe('cart');s=clean(s,q=>q.phase==='stand');s=ok(s,'wing');expect(s.phase).toBe('strip');s=clean(s,q=>q.phase==='result');expect(s.cased.length).toBe(PIECES.length);expect(s.oldSteps).toBe('away');expect(score(s).total).toBe(100);
 });
});
describe('score, clock and save',()=>{
 it('lateness costs the tip and nothing else',()=>{const s=clean(begin(1),q=>q.phase==='result');s.tally.time=10;const a=score(s);s.tally.time=9999;const b=score(s);expect(a).toMatchObject({total:100,stars:3,tip:TIP,late:0});expect(b).toMatchObject({total:100,stars:3,tip:0});expect(b.late).toBeGreaterThan(0);expect(tipFor(SHIFTS[0],SHIFTS[0].seconds+30)).toBe(TIP/2);});
 it('takes stars for bumps, sloppy marks and crossed leads',()=>{const s=clean(begin(2),q=>q.phase==='result');s.tally.bumps=2;expect(score(s).stars).toBe(3);s.risers.keys.off=.3;s.risers.keys.yaw=.15;expect(score(s).stars).toBe(2);s.tally.bumps=5;s.tally.patch=1;expect(score(s).stars).toBe(1);});
 it('comes back exactly where it was, at every step of every shift',()=>{for(const p of SHIFTS){let s=begin(p.id);clean(s,q=>{s=q;expect(readSave(JSON.stringify(q))).toEqual(q);return q.phase==='result';});expect(s.phase).toBe('result');}});
 it('starts the shift again on a damaged save, but keeps the stars',()=>{
  expect(readSave(null)).toEqual(freshSave());expect(readSave('{nope')).toEqual(freshSave());const s=clean(begin(2),q=>q.phase==='set');expect(SAVE_KEY).toMatch(/v1$/);
  for(const bad of [{items:{}},{phase:'later'},{hold:{kind:'item',id:'set:mic-a'}},{phase:'result'},{me:{x:NaN,z:0}},{cased:['kick','kick']},{risers:{...s.risers,old:{...s.risers.old,x:900}}}]){const b=readSave(JSON.stringify({...s,...bad}));expect(b.phase).toBe('brief');expect(b.shift).toBe(2);expect(b.stars).toEqual([3,3,3]);}
  expect(readSave(JSON.stringify({...s,stars:[0,0,0]})).shift).toBe(1);expect(unlocked({stars:[1,0,0]},2)).toBe(true);expect(unlocked({stars:[1,0,0]},3)).toBe(false);
 });
});
describe('on foot',()=>{
 it('goes round solid things and never through them',()=>{const w=new StageWalk({x:0,z:0}),box=walkable([{id:'b',x:0,z:2,hx:1,hz:.4}]);for(let i=0;i<300;i++)w.step(DT,{x:0,z:1},box);expect(w.z).toBeLessThan(1.34);expect(w.goTo({x:0,z:4},null,box)).toBe(true);for(let i=0;i<400&&w.busy;i++)w.step(DT,{x:0,z:0},box);expect(w.z).toBeCloseTo(4,1);});
 it('a push on the stick takes over from a walk',()=>{const w=new StageWalk({x:0,z:0});w.goTo({x:0,z:5},null,[]);w.step(DT,{x:1,z:0},[]);expect(w.route).toBeNull();});
});
/** The whole job at normal speed through motion, walking and touch, with nothing placed by hand. */
export function crewRun(p:ShiftPlan,watch:(s:ChangeSave,people:[string,StageWalk][],solid:PedestrianSolid[])=>void=()=>{}){
 let s=begin(p.id),m:RiserMotion|null=null,time=0,gripped=false;const crew=new ChangeAssist(),me=new StageWalk(s.me,PACE.walk,PACE.turn),second=new SecondHand(),up=new Follower();let bumps=0;
 while(s.phase!=='result'&&time<900){
  time+=DT;const r=activeRiser(s),n=r&&s.risers[r.id];if(r&&n!.step==='rolling'){if(!m){m=new RiserMotion(still(n!.x,n!.z,n!.heading),r.body);up.reset();gripped=false;}}else m=null;
  // The act stand waiting in the wing from the moment they are called.
  const solids=solidsNow(s,m?r!.id:null),act=s.phase==='stand'?actRoles(s,p).map((_,i)=>person('act-'+i,doorSpot(i))):[],walk=[...walkable(solids),...STANDING,...act],mine=[...walk,person('second',second.walk)],o=crew.next(DT,s,me,m,solids,mine,gripped);if(o.lost)throw new Error('lost in '+s.phase+' at '+me.x.toFixed(1)+','+me.z.toFixed(1)+' going for '+targets(s).map(t=>t.thing));
  if(m){m.step(DT,o.riser,solids);bumps+=m.events.filter(e=>e.kind==='bump').length;m.events=[];Object.assign(s.risers[r!.id],{x:m.pose.x,z:m.pose.z,heading:m.pose.heading});up.step(DT,me,pusherSpot(m.pose,r!.body),m.pose.heading,[...mine,...rollingRiser(s,r!,m.pose)]);if(up.there)gripped=true;}else me.step(DT,{x:0,z:0},mine,s.hold?PACE.load[s.hold.kind]:1);
  const far=second.step(DT,s,m?.pose??null,[...walk,person('me',me)]);watch(s,[['player',me],['second',second.walk]],m?[...walk,...rollingRiser(s,r!,m.pose)]:walk);
  if(o.touch){const h=me.hands(),d=touch(s,o.touch,{x:h.x,z:h.z,moving:!!m&&!m.stopped});if(!d.ok&&!/^brake/.test(o.touch))throw new Error(o.touch+': '+d.say);if(d.ok)s=d.s;}
  if(far){const d=touch(s,far);if(d.ok)s=d.s;}
 }
 return {s,time,bumps};
}
/** How deep a body of this size stands in anything solid. */
const inside=(p:{x:number;z:number},solid:readonly PedestrianSolid[],r=.17)=>solid.filter(b=>!pedestrianClear(p,[b],r)).map(b=>b.id);
describe('nobody walks through anything solid',()=>{
 for(const p of SHIFTS)it(p.name+': player and second stagehand, start to finish',()=>{const seen=new Map<string,string>(),was=new Map<string,{x:number;z:number}>();
  const {s}=crewRun(p,(q,people,solid)=>{for(const [who,w] of people){for(const id of inside(w,solid))seen.set(who+' in '+id,q.phase+' at '+w.x.toFixed(2)+','+w.z.toFixed(2));const o=was.get(who);if(o&&Math.hypot(w.x-o.x,w.z-o.z)>PACE.keep*DT+.001)seen.set(who+' jumped '+Math.hypot(w.x-o.x,w.z-o.z).toFixed(2)+' m',q.phase);was.set(who,{x:w.x,z:w.z});}});
  expect(s.phase).toBe('result');expect([...seen]).toEqual([]);});
 for(const p of SHIFTS)it(p.name+': the act have a clear way from the wing to every place',()=>{const s=clean(begin(p.id),q=>q.phase==='strip'||q.phase==='result'),solid=[...walkable(solidsNow(s)),...STANDING,person('me',CLEAR),person('second',{x:8.4,z:.3})],roles=actRoles(s,p);expect(roles.length).toBeGreaterThan(1);
  roles.forEach((r,i)=>{const w=new StageWalk(doorSpot(i),PACE.walk,PACE.turn),to=r.path[0];expect(w.goTo(to,null,solid),r.part+' '+i).toBe(true);for(let t=0;t<40&&!w.arrived;t+=DT){w.step(DT,{x:0,z:0},solid,.92);expect(inside(w,solid),r.part+' '+i).toEqual([]);}expect(w.arrived,r.part+' '+i).toBe(true);});});
 it('people turn at a walking pace and never stand in each other',()=>{for(const p of SHIFTS){const was=new Map<string,number>(),top=new Map<string,number>();let close=9,where='';crewRun(p,(q,people)=>{for(const [who,w] of people){const h=was.get(who);if(h!==undefined)top.set(who,Math.max(top.get(who)??0,Math.abs(wrapAngle(w.heading-h))/DT));was.set(who,w.heading);}const [a,b]=[people[0][1],people[1][1]],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<close){close=d;where=q.phase+' '+a.x.toFixed(1)+','+a.z.toFixed(1);}});
  console.log(p.name,[...top].map(([k,v])=>k+' '+Math.round(v*57.3)+' deg/s').join(', '),'closest',close.toFixed(2),where);expect(Math.max(...top.values()),p.name).toBeLessThan(3.4);expect(close,p.name+' '+where).toBeGreaterThan(.32);}});
 it('no two things that stay put stand in each other',()=>{for(const p of SHIFTS){const all=fixedSolids(p).filter(o=>!WALLS.includes(o));for(const a of all)for(const b of all)if(a.id<b.id&&!a.yaw&&!b.yaw)expect(Math.abs(a.x-b.x)<a.hx+b.hx-.01&&Math.abs(a.z-b.z)<a.hz+b.hz-.01,p.name+': '+a.id+' in '+b.id).toBe(false);}});
 it('no riser is pushed through the stage manager',()=>{for(const p of SHIFTS)for(const r of [...p.risersOff,...p.risersOn,...p.prop?[p.prop]:[]])for(let i=1;i<r.route.length;i++)for(let u=0;u<=1;u+=.02){const a=r.route[i-1],b=r.route[i],q={x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,heading:a.heading};expect(inside(MANAGER,rollingRiser(begin(p.id),r,q)),p.name+' '+r.id).toEqual([]);}});
});
describe('crew does it',()=>{for(const p of SHIFTS)it(p.name+' from start to finish, on time and without a bump',()=>{const {s,time,bumps}=crewRun(p);expect(s.phase).toBe('result');expect(bumps).toBe(0);s.tally.time=0;expect(score(s).total).toBeGreaterThanOrEqual(97);console.log(p.name,Math.round(time)+' s');});});
describe('wedged against the cases',()=>{
 // Where the browser tests really got stuck: one corner caught on the stack beside the way on by 2 cm, so the way round looked clear and the crew kept shoving.
 it.each([.0005,.004,.012])('the crew free a riser wedged with a gap of %s m and still get it on to its marks',gap=>{
  const p3=SHIFTS[2],s=beginShift({stars:[3,3,0],tips:[0,0,0]},3),plan=p3.risersOn[0],stack=p3.blocks[0];for(const i of p3.clear)s.items['clear:'+i.id].at='case';Object.assign(s.risers.old,{...p3.risersOff[0].to,step:'done'});s.phase='on';s.risers[plan.id].step='rolling';
  const solids=solidsNow(s,plan.id),m=new RiserMotion({...still(stack.x+BLOCK_SIZE.case.hx+plan.body.hz+gap,stack.z-BLOCK_SIZE.case.hz-plan.body.hx+.022,-HALF),castor:-1.17},plan.body),from=m.pose.x;expect(m.clear(solids)).toBe(true);
  // Straight ahead there is no way through it.
  for(let i=0;i<40;i++)m.step(1/40,{throttle:1,steer:0,side:0},solids);expect(from-m.pose.x).toBeLessThan(.013);m.halt();m.pose.castor=-1.17;
  const p=new RiserPilot(plan);let t=0;for(;t<90&&!p.done&&!p.lost;t+=1/40)m.step(1/40,p.next(1/40,m,solids),solids);expect(p.lost).toBe(false);expect(p.done).toBe(true);expect(m.clear(solids)).toBe(true);
 });
});
it('one next move is a whole errand: unplug, carry and case one thing, or roll a riser and brake it',()=>{
 let s=begin(2);const go=(thing:string)=>{const d=touch(s,thing);expect(d.ok,thing+': '+d.say).toBe(true);s=d.s;return errandOver(s,d.cue);};let cased=0;
 while(s.phase==='clear'){const t=targets(s)[0],over=go(t.thing);expect(over,t.verb).toBe(t.verb==='CASE IT');cased+=Number(over);}
 expect(cased).toBe(shiftOf(s).clear.length);const r=activeRiser(s)!;expect(go('brake:'+r.id+':0')).toBe(false);expect(go('brake:'+r.id+':1')).toBe(false);
 while(!s.risers[r.id].brakes.every(b=>!b))expect(go('brake:'+r.id+':'+s.risers[r.id].brakes.findIndex(Boolean))).toBe(false);
 Object.assign(s.risers[r.id],r.to);expect(go('brake:'+r.id+':0')).toBe(false);let over=false;while(s.risers[r.id].step!=='done')over=go('brake:'+r.id+':'+s.risers[r.id].brakes.findIndex(b=>!b));expect(over).toBe(true);
});
describe('the picture beside the black drape',()=>{
 it('stays on the side the player is on, and leaves the way through alone',()=>{const a=besideDrape({x:9,z:2.2},{x:6,z:1.6});expect(a.x).toBeLessThan(6.6);expect(a.up).toBeGreaterThan(1);const b=besideDrape({x:4,z:2.4},{x:8,z:2});expect(b.x).toBeGreaterThan(7.2);expect(besideDrape({x:9,z:-2},{x:5.5,z:-2})).toEqual({x:9,up:0});});
});
