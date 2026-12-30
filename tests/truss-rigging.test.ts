import {describe,expect,it} from 'vitest';
import {TrussAssist} from '../src/hoists/truss-assist';
import {STILL,TrussJob,type JobEvent,type JobInput} from '../src/hoists/truss-job';
import {BEAMS,LIFT_TOP,ORDER,RIGGED,RIG_PARTS,SHIFTS,beginShift,controlAt,emptyTally,freshSave,parkedLift,readSave,solidsOf,stepsOf,toDo,trolleyStart,type TrussSave} from '../src/hoists/truss-plan';
import {CARRY,CHAIN_TOP,LAY,OVER,PIN_Y,RigHands,SCREW,UNDER,along,inParking,markOf,onMark,wayLength,type P} from '../src/hoists/truss-rigging';
import {PushMotion} from '../src/hoists/truss-push';
import {overlaps} from '../src/plant/forklift-motion';
import {LIFT,ScissorMotion,liftRect} from '../src/scissor/scissor-motion';
const DT=1/60,go=(h:RigHands,d:P,s:number)=>{const out:string[]=[];for(let t=0;t<s;t+=DT)out.push(...h.step(DT,{x:d.x*DT,y:d.y*DT}));return out;};
const input=(i:Partial<JobInput>={}):JobInput=>({...STILL,...i});
const work=(id:1|2|3,step=0):TrussSave=>({...beginShift({...freshSave(),stars:[3,3,3]},id),phase:'work',step});
/** Straight on to the mark of a hoist, as if driven there. */
const place=(j:TrussJob,hoist:number,floor:number=LIFT.down)=>{const m=markOf(j.plan.hoists[hoist]);Object.assign(j.lift.pose,{x:m.x,z:m.z,heading:m.heading,floor,speed:0,rise:0,steer:0});};
describe('timbers and trolley while the chains go up',()=>{
 it('has them in the way only once they are out on the floor, and never under the parked lift',()=>{for(const s of SHIFTS)for(let k=0;k<4;k++){const j=new TrussJob(work(s.id,k)),wood=(l:readonly {id:string}[])=>l.filter(o=>o.id.startsWith('timber')).length;
  if(k<3){expect(j.rigging).toBe(true);expect(wood(j.solids)+wood(j.liftSolids)).toBe(0);expect(j.push).toBeNull();}else{expect(j.rigging).toBe(false);expect(wood(j.solids)).toBe(s.lengths.length*2);for(const o of solidsOf(s,j.laid).filter(o=>o.id.startsWith('timber')))expect(overlaps(liftRect(parkedLift(s).pose,.05),{...o,yaw:o.yaw??0})).toBe(false);}}});
});
describe('by hand at the beam',()=>{
 it('takes the strap up and over, and only the way round the steel counts',()=>{
  const h=new RigHands();expect(go(h,{x:1,y:0},1)).toEqual([]);expect(h.part).toBeLessThan(.05);go(h,{x:0,y:.6},.62);expect(h.part).toBeGreaterThan(.4);expect(h.at.y).toBeGreaterThan(BEAMS.top);
  const p=h.part;go(h,{x:.4,y:-.3},.3);expect(h.part).toBeLessThan(p);expect(go(h,{x:-.5,y:.5},1.6)).toEqual(['over']);expect(h.doing).toBe('under');});
 it('never takes the hand or the strap end through the steel',()=>{for(const w of [OVER,UNDER])for(let u=0;u<=1;u+=.01){const q=along(w,u);expect(Math.abs(q.x)<BEAMS.half+.03&&q.y>BEAMS.under-.03&&q.y<BEAMS.top+.03,JSON.stringify(q)).toBe(false);}expect(LAY.x).toBeGreaterThan(BEAMS.half);expect(LAY.hi).toBeGreaterThan(BEAMS.top);});
 it('brings the far end back underneath to meet the near one',()=>{const h=new RigHands(1);expect(h.at.x).toBeLessThan(-BEAMS.half);expect(go(h,{x:.4,y:.1},1.4)).toEqual(['met']);expect(h.doing).toBe('shackle');});
 it('needs the shackle held on the ends, not waved past them',()=>{const h=new RigHands(2);expect(go(h,{x:0,y:0},1)).toEqual([]);const {from,to}=CARRY.shackle;h.step(DT,{x:to.x-from.x,y:to.y-from.y});expect(go(h,{x:0,y:0},1)).toEqual(['shackled']);});
 it('screws the pin with the finger: back strokes do nothing, and letting go stops it',()=>{const h=new RigHands(3);go(h,{x:-1,y:0},1);expect(h.part).toBe(0);go(h,{x:.3,y:0},.5);const p=h.part;expect(p).toBeGreaterThan(.2);expect(p).toBeLessThan(.6);go(h,{x:0,y:0},1);expect(h.part-p).toBeLessThan(.1);go(h,{x:-1,y:0},1);expect(h.part).toBeGreaterThanOrEqual(p);expect(go(h,{x:.5,y:0},SCREW.travel/.5)).toEqual(['screwed']);});
 it('hangs the chain hook in the bow, and then there is nothing left to do',()=>{const h=new RigHands(4),{from,to}=CARRY.hook;h.step(DT,{x:to.x-from.x,y:to.y-from.y});expect(go(h,{x:0,y:0},1)).toEqual(['hooked']);expect(h.done).toBe(true);expect(h.did).toBe(RIG_PARTS);expect(go(h,{x:1,y:1},1)).toEqual([]);});
 it('does nothing by itself: no button, no watching',()=>{for(let did=0;did<RIG_PARTS;did++){const h=new RigHands(did);expect(go(h,{x:0,y:0},6)).toEqual([]);expect(h.did).toBe(did);}});
 it('hangs strap, shackle, hook and chain one under the other',()=>{expect(BEAMS.under).toBeGreaterThan(PIN_Y);expect(-CHAIN_TOP).toBeLessThan(CARRY.hook.to.y);expect(CARRY.hook.to.y).toBeLessThan(PIN_Y);expect(wayLength(OVER)).toBeGreaterThan(.4);});
});
describe('the lift under the beam',()=>{
 it('comes in true to its mark on the way up from every place that counts, clear of the chain and the steel',()=>{for(const s of SHIFTS)for(let h=0;h<RIGGED;h++){const x=s.hoists[h],m=markOf(x);for(const [a,yaw] of [[-.15,.15],[0,0],[.115,-.15]]){const j=new TrussJob(work(s.id,h)),p=j.lift.pose;Object.assign(p,{x:m.x-a,z:m.z+.1,heading:m.heading+yaw});expect(onMark(p,m)).toBe(true);const was={...p};
   let most=0,last=p.x;for(let t=0;t<30&&!(j.rigPart==='hands'&&p.floor>LIFT_TOP-.01);t+=1/40){j.update(1/40,input({all:1}));/* a creep, never a slide */most=Math.max(most,Math.abs(p.x-last)*40);last=p.x;if(p.floor<=LIFT.down+.01)expect(p.x).toBeCloseTo(was.x,6);}for(let t=0;t<1.5;t+=1/40)j.update(1/40,input({}));
   expect(p.floor,s.id+' '+h+' '+a).toBeCloseTo(LIFT_TOP,1);expect(p.x).toBeCloseTo(m.x,2);expect(p.heading).toBeCloseTo(m.heading,2);expect(p.x-LIFT.long-x).toBeGreaterThan(.1);expect(most).toBeLessThan(.16);expect(j.save.tally.bumps).toBe(0);}}});
 it('is stopped by the steel when it goes up right underneath it',()=>{const j=new TrussJob(work(1)),lift=new ScissorMotion(-3.5+.6,0,-Math.PI/2,LIFT_TOP,{x:0,z:.6,half:.4});for(let t=0;t<14;t+=1/40)lift.step(1/40,{throttle:0,steer:0,lift:1},j.liftSolids);expect(lift.events.some(e=>e.kind==='overhead')).toBe(true);expect(lift.pose.floor+LIFT.head).toBeLessThanOrEqual(BEAMS.y+BEAMS.under);});
 it('has a parking place clear of the kit, the trolleys, the walkways and the hoist control',()=>{for(const s of SHIFTS){const r=liftRect({...s.bay},.15);for(const q of solidsOf(s,s.lengths.map((_,i)=>i)))expect(overlaps(r,{...q,yaw:q.yaw??0}),s.id+' '+q.id).toBe(false);
  for(const i of s.lay)expect(new PushMotion(s.lengths[i],trolleyStart(s,i)).clear([{id:'lift',...liftRect(s.bay)}],.2)).toBe(true);for(const w of s.walks)for(let u=0;u<=1;u+=.02)expect(overlaps(r,{x:w.path.from.x,z:w.path.from.z+(w.path.to.z-w.path.from.z)*u,hx:.3,hz:.3,yaw:0})).toBe(false);void controlAt;
  expect(inParking(s.bay,s.bay)).toBe(true);expect(inParking({...s.bay,heading:s.bay.heading+Math.PI},s.bay)).toBe(true);expect(inParking({...s.bay,x:s.bay.x+1},s.bay)).toBe(false);}});
});
describe('the step in the job',()=>{
 it('comes first: two chains, then the lift away, then the truss',()=>{for(const s of SHIFTS){expect(stepsOf(s).slice(0,4).map(q=>q.do)).toEqual(['rig','rig','park','lay']);expect(toDo(s)[0]).toContain('scissor lift');}expect(toDo(SHIFTS[0])[0]).not.toContain('crew');expect(toDo(SHIFTS[1])[0]).toContain('The crew have put up the other one');expect(toDo(SHIFTS[2])[0]).toContain('The crew have put up the other two');});
 it('has nothing laid in the way while the lift is about',()=>{const j=new TrussJob(work(3));expect(j.laid).toEqual([]);expect(new TrussJob(work(3,3)).laid).toEqual([0,1,2,3,4,5]);});
 it('will not drive with the platform up, will not work from the floor, and wants it right down again',()=>{
  const j=new TrussJob(work(1)),seen:JobEvent[]=[],run=(s:number,i:Partial<JobInput>)=>{for(let t=0;t<s;t+=1/40){j.update(1/40,input(i));seen.push(...j.events);j.events=[];}};place(j,0);run(4,{drag:{x:0,y:.01}});expect(j.save.rig.did).toBe(0);expect(j.rigPart).toBe('up');
  run(12,{all:1});expect(j.rigPart).toBe('hands');const x=j.lift.pose.x;run(1,{throttle:1});expect(j.lift.pose.x).toBe(x);
  j.hands=new RigHands(RIG_PARTS);run(.1,{});expect(j.rigPart).toBe('down');run(1,{throttle:1});expect(j.lift.pose.x).toBe(x);expect(j.save.tally.raised).toBe(1);expect(j.save.step).toBe(0);run(12,{all:-1});expect(j.save.step).toBe(1);expect(j.save.rig.did).toBe(0);expect(seen.some(e=>e.kind==='step')).toBe(true);});
 it('waits for the chain to be handed up, and nobody is ever under the platform',()=>{const j=new TrussJob(work(1));place(j,0);let up=0;for(let t=0;t<14;t+=1/40){j.update(1/40,input({all:1}));const f=j.lift.pose.floor;expect(overlaps(liftRect(j.lift.pose),{x:j.mate.x,z:j.mate.z,hx:.24,hz:.24,yaw:0})).toBe(false);if(f>LIFT.down+.05){up++;expect(j.mate.pass).toBe(1);}}expect(up).toBeGreaterThan(100);expect(j.mate.x).toBeLessThan(j.plan.hoists[0]-.6);});
 it('comes back to the same place after a break, half way through the strap',()=>{const j=new TrussJob(work(1));place(j,0,LIFT_TOP);for(let t=0;t<.6;t+=1/40)j.update(1/40,input({drag:{x:0,y:.012}}));expect(j.hands!.part).toBeGreaterThan(.1);const s=readSave(JSON.stringify(j.save)),k=new TrussJob(s);expect(k.rigPart).toBe('hands');expect(k.hands!.part).toBeCloseTo(j.hands!.part,3);expect(k.lift.pose.floor).toBeCloseTo(LIFT_TOP);});
});
describe('older saves',()=>{
 /** As the job wrote them before the chains were the player's to put up. */
 const old=(o:object)=>{const {raised:_,...tally}=emptyTally();return JSON.stringify({v:1,shift:1,phase:'work',step:0,pin:0,hooks:[],hookMiss:[],lamps:[],final:{height:0,level:0},tally,stars:[3,2,0],...o});};
 it('carry on at the very same place, with the lift parked out of the way',()=>{for(const s of SHIFTS){const steps=stepsOf(s),was=steps.slice(3);for(let n=0;n<was.length;n++){const past=was.slice(0,n),r=readSave(old({shift:s.id,step:n,hookMiss:past.filter(q=>q.do==='hook').map(()=>.01),lamps:past.flatMap(q=>q.do==='lamp'?[{x:s.lamps[q.lamp].x,aim:{pan:0,tilt:.7},miss:.01}]:[]),stars:[3,3,0]}));expect(r).toMatchObject({order:ORDER,phase:'work',step:n+3,stars:[3,3,0],rig:parkedLift(s)});expect(stepsOf(s)[r.step]).toEqual(was[n]);expect(readSave(JSON.stringify(r))).toEqual(r);}}});
 it('keep a half-driven pin, the marks and the stars',()=>{const t={...emptyTally(),bumps:2,glances:3,time:91} as Record<string,number>;delete t.raised;const r=readSave(old({step:2,pin:.62,tally:t}));expect(r).toMatchObject({step:5,pin:.62,stars:[3,2,0]});expect(r.tally).toEqual({...emptyTally(),bumps:2,glances:3,time:91});expect(new TrussJob(r).pin!.depth).toBeCloseTo(.62);});
 it('not yet started begin with the new part, and finished ones stay finished',()=>{expect(readSave(old({phase:'brief'}))).toMatchObject({phase:'brief',step:0,stars:[3,2,0]});const r=readSave(old({phase:'result',step:10,hooks:[4.2,4.2],hookMiss:[.01,.01]}));expect(r).toMatchObject({phase:'result',step:13});});
 it('from the first version, whose platform stood 10 cm higher at the beam, come back at the beam',()=>{const s=work(1),r=readSave(JSON.stringify({...s,rig:{pose:{x:-2.225,z:.2,heading:-Math.PI/2,speed:0,steer:0,roll:0,floor:6.6,rise:0},did:0,part:.4}}));expect(r).toMatchObject({phase:'work',step:0,rig:{did:0,part:.4}});expect(r.rig.pose.floor).toBe(LIFT_TOP);const j=new TrussJob(r);j.update(1/60,input({}));expect(j.rigPart).toBe('hands');});
 it('are not trusted when they make no sense, but the stars are kept',()=>{for(const o of [{step:99},{step:-1},{step:1.5},{step:'2'},{order:7},{order:ORDER}])expect(readSave(old(o)),JSON.stringify(o)).toMatchObject({phase:'brief',step:0,stars:[3,2,0]});});
});
describe('crew does it',()=>{
 for(const s of SHIFTS)it('puts both chains up and the lift away in shift '+s.id+', clean',()=>{
  const j=new TrussJob(work(s.id)),a=new TrussAssist(),bad:string[]=[],when:string[]=[];let part='';
  for(let i=0;i<40*300&&j.save.step<3;i++){j.update(1/40,a.next(1/40,j));const p=j.save.step+(j.rigPart??'park')+(j.rigPart==='hands'?j.save.rig.did:'');if(p!==part){part=p;when.push(p+' '+j.time.toFixed(1));}
   if(j.lift.pose.floor>LIFT.down+.05&&overlaps(liftRect(j.lift.pose),{x:j.mate.x,z:j.mate.z,hx:.24,hz:.24,yaw:0}))bad.push('under');
   for(const q of j.liftSolids)if((q.y0??0)<j.lift.pose.floor+LIFT.rail&&overlaps(liftRect(j.lift.pose),{...q,yaw:q.yaw??0}))bad.push('through '+q.id);
   for(const e of j.events)if(['bump','over','raised'].includes(e.kind))bad.push(JSON.stringify(e));j.events=[];}
  console.log('shift '+s.id+': '+when.join(' | ')+' | end '+j.time.toFixed(1));expect(j.save.step,JSON.stringify([j.lift.pose,when])).toBe(3);expect(bad).toEqual([]);expect(j.save.tally.bumps+j.save.tally.raised).toBe(0);if(s.id===1){expect(j.time).toBeGreaterThan(60);expect(j.time).toBeLessThan(125);}
 },60000);
 it('takes over from wherever the player left it',()=>{for(const [x,z,h,f] of [[-2.2,.5,-1.2,1.19],[-1.9,0,-Math.PI/2,4],[3,2.5,.4,1.19],[-6.6,1.5,2.4,1.19],[-2.225,0,-Math.PI/2,6.4]]){const j=new TrussJob(work(1)),a=new TrussAssist();Object.assign(j.lift.pose,{x,z,heading:h,floor:f});for(let i=0;i<40*160&&j.save.step<1;i++)j.update(1/40,a.next(1/40,j));expect(j.save.step,JSON.stringify([x,z,h,f,j.lift.pose,j.rigPart])).toBe(1);}},60000);
});
