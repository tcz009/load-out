import {describe,expect,it} from 'vitest';
import {LIFT,ScissorMotion,liftRect,lineUp,roll,type LiftInput} from '../src/scissor/scissor-motion';
import {Contacts,depths,near,raiseSpeed} from '../src/plant/platform-lift';
import {CLAMP_TIME,LampHand,aimAt,found,landing,miss} from '../src/plant/lamp-focus';
import {BAY,Crosser,LAMPS,PERSON,REACH,SHIFTS,STAGE,TRUSSES,beginShift,emptyTally,freshSave,gently,inBay,lampById,lampSpot,parked,reachSide,readSave,score,solidsOf,underLamp,unlocked,WALK} from '../src/scissor/scissor-plan';
import {ScissorAssist,findWayNow} from '../src/scissor/scissor-assist';
import {overlaps,type Solid} from '../src/plant/forklift-motion';
const go=(m:ScissorMotion,s:number,i:Partial<LiftInput>,solids:readonly Solid[]=[])=>{for(let t=0;t<s;t+=1/60)m.step(1/60,{throttle:0,steer:0,lift:0,...i},solids);};
describe('scissor lift motion',()=>{
 it('drives slowly, in proportion to the lever, and stops',()=>{const m=new ScissorMotion(0,0,0);go(m,3,{throttle:1});expect(m.pose.speed).toBeCloseTo(LIFT.forward,2);expect(m.pose.z).toBeGreaterThan(3);go(m,2,{throttle:.4});expect(m.pose.speed).toBeCloseTo(LIFT.forward*.4,2);go(m,1.5,{});expect(m.stopped).toBe(true);go(m,3,{throttle:-1});expect(m.pose.speed).toBeCloseTo(-LIFT.reverse,2);});
 it('steers right with the stick right and nearly turns on its back wheels',()=>{const m=new ScissorMotion(0,0,0);go(m,2.6,{throttle:1,steer:1});expect(m.pose.heading).toBeLessThan(-1);expect(Math.hypot(m.pose.x,m.pose.z)).toBeLessThan(2);const b=roll({x:0,z:0,heading:0},.5,0);expect(b.z).toBeCloseTo(.5);});
 it('will not travel until the platform is right down, and says so once',()=>{const m=new ScissorMotion(0,0,0);go(m,2,{lift:1});const z=m.pose.z,up=m.pose.floor;expect(up).toBeGreaterThan(LIFT.down+.8);go(m,2,{throttle:1});expect(m.pose.z).toBe(z);expect(m.events.filter(e=>e.kind==='raised')).toHaveLength(1);go(m,4,{lift:-1});expect(m.lowered).toBe(true);expect(m.events.some(e=>e.kind==='landed')).toBe(true);go(m,1,{throttle:1});expect(m.pose.z).toBeGreaterThan(z+.3);});
 it('will not raise until the wheels have stopped, and lifts in proportion',()=>{const m=new ScissorMotion(0,0,0);go(m,2,{throttle:1});m.step(1/60,{throttle:1,steer:0,lift:1},[]);expect(m.pose.floor).toBe(LIFT.down);go(m,2,{});go(m,2,{lift:.3});expect(m.pose.rise).toBeCloseTo(LIFT.up*.3,2);});
 it('stops at a case, counts one bump, and can always back away',()=>{const m=new ScissorMotion(0,0,0),s=[{id:'case',x:0,z:3,hx:.5,hz:.5}];go(m,5,{throttle:1},s);expect(m.events.filter(e=>e.kind==='bump')).toHaveLength(1);expect(m.pose.z+LIFT.long).toBeLessThanOrEqual(2.5001);go(m,2,{throttle:-1},s);expect(m.pose.z).toBeLessThan(.3);});
 it('stops under steel before the rails or the person reach it',()=>{const s=[{id:'truss',x:0,z:.75,hx:4,hz:.17,y0:4}],m=new ScissorMotion(0,0,0);go(m,12,{lift:1},s);expect(m.pose.floor+LIFT.rail).toBeLessThanOrEqual(4.0001);expect(m.events.some(e=>e.kind==='overhead')).toBe(true);go(m,2,{lift:-1},s);expect(m.pose.floor).toBeLessThan(2.5);const h=new ScissorMotion(0,0,0);go(h,12,{lift:1},[{id:'pipe',x:0,z:.1,hx:.1,hz:.1,y0:4}]);expect(h.pose.floor+LIFT.head).toBeLessThanOrEqual(4.0001);});
 it('puts itself back exactly',()=>{const m=new ScissorMotion(1,2,.4);go(m,1,{throttle:1,steer:.5});go(m,1,{});const s=JSON.parse(JSON.stringify(m.save())),n=new ScissorMotion(0,0,0);n.restore(s);expect(n.pose).toEqual({...m.pose,speed:0,rise:0});});
});
describe('lamp focus plan',()=>{
 it('gives every lamp a clear place to stand and a clear way up',()=>{for(const s of SHIFTS){const solids=solidsOf(s);for(const id of s.lamps){const l=lampById(id),m=new ScissorMotion(l.x,l.z+REACH.ahead,Math.PI);expect(m.clear(solids,.02),'lamp '+id).toBe(true);for(let i=0;i<60*20&&m.pose.floor<l.y-REACH.best;i++)m.step(1/60,{throttle:0,steer:0,lift:1},solids);expect(reachSide(m.pose.floor,l)).toBe(0);expect(m.events.filter(e=>e.kind==='overhead')).toEqual([]);}const b=new ScissorMotion(BAY.x,BAY.z,BAY.heading);expect(b.clear(solids,.05)).toBe(true);}});
 it('lets nothing on the floor stand inside anything else',()=>{for(const s of SHIFTS){const f=solidsOf(s).filter(q=>!q.y0&&!q.id.startsWith('wall'));for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)expect(overlaps({...f[i],yaw:f[i].yaw??0},{...f[j],yaw:f[j].yaw??0}),s.id+' '+f[i].id+' '+f[j].id).toBe(false);}});
 it('sends every beam to its mark under the nearer trusses',()=>{for(const l of LAMPS){expect(miss(l,aimAt(l))).toBeLessThan(1e-9);expect(miss(l,found(l))).toBeGreaterThan(1.1);const p=landing(l,found(l));expect(Math.abs(p.x)).toBeLessThan(STAGE.x);for(const t of Object.values(TRUSSES))if(t.z<l.z-.5){const u=(l.z-t.z)/(l.z-l.mark.z),y=l.y+(STAGE.y-l.y)*u;expect(y+.35*u,'lamp '+l.id).toBeLessThan(t.bottom);}}});
 it('needs the aim on the mark before the clamp will bite, then holds it for good',()=>{const l=lampById(1),h=new LampHand(l),s=SHIFTS[0];for(let i=0;i<200;i++)expect(h.step(1/60,true,s,i/60)).toBe(false);expect(h.clamp).toBe(0);const a=aimAt(l);h.swing(a.pan-h.want.pan,a.tilt-h.want.tilt);for(let i=0;i<120;i++)h.step(1/60,false,s,0);expect(h.miss).toBeLessThan(.05);let done=0;for(let i=0;i<60*(CLAMP_TIME+.3);i++)if(h.step(1/60,true,s,0))done++;expect(done).toBe(1);const kept={...h.aim};h.swing(.5,.2);h.step(1/60,false,s,0);expect(h.aim).toEqual(kept);});
 it('creeps while tightening in the later shifts, so it wants a nudge',()=>{const l=lampById(5),h=new LampHand(l,aimAt(l));let n=0;while(!h.step(1/60,true,SHIFTS[2],n/60)&&n<600)n++;expect(h.clamp).toBe(1);expect(h.miss).toBeGreaterThan(SHIFTS[2].spot);});
 it('makes the crew stop rather than walk into the lift, and lets nobody be pinned',()=>{const c=new Crosser(SHIFTS[1].walk!),m=new ScissorMotion(1.35,6,0),inWay=(x:number,z:number,g:number)=>overlaps(liftRect(m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0});let cuts=0;for(let i=0;i<60*20;i++){if(c.step(1/60,inWay))cuts++;expect(overlaps(liftRect(m.pose),{x:c.x,z:c.z,hx:PERSON,hz:PERSON,yaw:0})).toBe(false);}expect(cuts).toBeGreaterThan(0);const had=cuts;m.pose.x=-4;for(let i=0;i<60*8;i++)if(c.step(1/60,inWay))cuts++;expect(cuts).toBe(had);});
 it('lets a person with ordinary hands stop where both hands reach the lamp, going up or coming back down',()=>{
  const stop=(l:typeof LAMPS[number],from:number,late:number,ease:boolean)=>{const q=lampSpot(l),m=new ScissorMotion(q.x,q.z,q.heading);m.pose.floor=from;const dir=from<l.y-REACH.best?1:-1;let seen=-1;for(let t=0;t<20;t+=1/60){if(seen<0&&reachSide(m.pose.floor,l)===0)seen=t;const i:LiftInput={throttle:0,steer:0,lift:seen>=0&&t-seen>=late?0:dir};m.step(1/60,ease?gently(i,m.pose,q,l):i,[]);if(seen>=0&&t-seen>late+1)break;}return reachSide(m.pose.floor,l);};
  let missed=0;for(const l of LAMPS)for(const late of [0,.25,.35,.5])for(const from of [LIFT.down,l.y-REACH.low-.1,l.y-REACH.high+.1]){expect(stop(l,from,late,true),[l.id,late,from].join(' ')).toBe(0);if(stop(l,from,late,false))missed++;}expect(missed).toBeGreaterThan(20);
 });
 it('never thinks it is there while the game still says it is too close',()=>{
  const stuck:string[]=[];for(const s of SHIFTS)for(const id of s.lamps)for(let near=.1;near<.3;near+=.01)for(const x of [-.1,0,.1]){const l=lampById(id),q=lampSpot(l),solids=solidsOf(s),m=new ScissorMotion(q.x+x,q.z-near,q.heading),a=new ScissorAssist(),t={spot:q,hand:new LampHand(l),shift:s,solids,crosser:null};let up=false;for(let i=0;i<40*40&&!up;i++){let o=a.next(1/40,m,t);for(let k=0;k<4000&&o.thinking;k++)o=a.next(0,m,t);m.step(1/40,o.input,solids);up=!m.lowered&&reachSide(m.pose.floor,l)===0&&Math.abs(m.pose.rise)<.02;}if(!up||!underLamp(m.pose,q))stuck.push([id,x,near.toFixed(2),'ends',(q.z-m.pose.z).toFixed(3),up].join(' '));}expect(stuck).toEqual([]);});
 it('waits for somebody on their way when it has stopped just short of the walkway, and does not push on in front of them',()=>{const s=SHIFTS[2],solids=solidsOf(s),cut:string[]=[];for(let x=3.4;x<3.71;x+=.02)for(const back of [.4,.8,1.2,2]){const m=new ScissorMotion(x,5.63,-1.6),c=new Crosser(s.walk!),a=new ScissorAssist();c.u=c.length-back;c.dir=-1;c.wait=0;let home=false;for(let i=0;i<40*40&&!home;i++){let o=a.next(1/40,m,{spot:BAY,hand:null,shift:s,solids,crosser:c});for(let k=0;k<4000&&o.thinking;k++)o=a.next(0,m,{spot:BAY,hand:null,shift:s,solids,crosser:c});m.step(1/40,o.input,[...solids,c.solid()]);if(c.step(1/40,(px,pz,g)=>overlaps(liftRect(m.pose),{x:px,z:pz,hx:PERSON+g,hz:PERSON+g,yaw:0})))cut.push(x.toFixed(2)+' from '+back);home=m.lowered&&m.stopped&&inBay(m.pose);}if(!home)cut.push(x.toFixed(2)+' never home');}expect(cut).toEqual([]);});
 it('scores accuracy, clean driving, giving way and the clock',()=>{const s=SHIFTS[2];expect(score(s,[.1,.12],emptyTally())).toMatchObject({total:100,stars:3,lines:[]});const bad=score(s,[.4,.5],{bumps:3,cuts:2,raised:1,time:s.doors!+20});expect(bad.stars).toBe(1);expect(bad.lines).toHaveLength(6);expect(score(s,[.1,.1],{...emptyTally(),time:s.doors!+1}).stars).toBeLessThan(3);expect(score(SHIFTS[0],[.1,.1],{...emptyTally(),time:9999}).stars).toBe(3);});
});
describe('lamp focus save',()=>{
 it('opens shifts in order and keeps finished lamps',()=>{const s=freshSave();expect([1,2,3].map(n=>unlocked(s,n))).toEqual([true,false,false]);s.stars=[2,0,0];expect(unlocked(s,2)).toBe(true);s.aims={1:{pan:0,tilt:.5},2:{pan:0,tilt:.5},3:{pan:0,tilt:.5}};expect(Object.keys(beginShift(s,2).aims)).toEqual(['1','2']);});
 it('reads back what it wrote and starts afresh on nonsense',()=>{const s={...freshSave(),phase:'work' as const,done:1,misses:[.1],aims:{1:{pan:.1,tilt:.5}}};expect(readSave(JSON.stringify(s))).toEqual(s);for(const t of [null,'','{','{}','[]',JSON.stringify({...s,done:2}),JSON.stringify({...s,aims:{}}),JSON.stringify({...s,pose:{...parked(),x:500}})])expect(readSave(t)).toMatchObject({shift:1,done:0,phase:'brief'});
  // A locked shift cannot be opened by an old or edited save, and stars survive a broken one.
  expect(readSave(JSON.stringify({...s,shift:3})).shift).toBe(1);expect(readSave(JSON.stringify({...s,stars:[3,1,0],done:9})).stars).toEqual([3,1,0]);});
});
/** The walker as they are `f` of the way through one round: there, a wait, back, a wait. */
const midway=(walk:NonNullable<typeof SHIFTS[number]['walk']>,f:number)=>{const c=new Crosser(walk),go=c.length/WALK,all=2*(go+walk.wait);let t=f*all;c.wait=0;if(t<go)c.u=t*WALK;else if((t-=go)<walk.wait){c.u=c.length;c.dir=-1;c.wait=walk.wait-t;}else if((t-=walk.wait)<go){c.u=c.length-t*WALK;c.dir=-1;}else c.wait=go+walk.wait-t;return c;};
/** Anybody who stands longer than this looks as if the job has stopped, in seconds. */
const STAND=4;
describe('crew does it',()=>{
 for(const s of SHIFTS)it('never stands about in shift '+s.id+', whenever the crew member starts to cross, and never cuts them up',()=>{
  const solids=solidsOf(s),long:string[]=[];for(const f of s.walk?[0,.12,.25,.37,.5,.62,.75,.87]:[0]){const c=s.walk?midway(s.walk,f):null,m=new ScissorMotion(BAY.x,BAY.z,BAY.heading);let time=0,still=0,most=0,where='',cuts=0;
   for(const id of [...s.lamps,0]){const hand=id?new LampHand(lampById(id)):null,t={spot:id?lampSpot(lampById(id)):BAY,hand,shift:s,solids,crosser:c},a=new ScissorAssist();let done=false;
    for(let i=0;i<40*150&&!done;i++){const dt=1/40;let o=a.next(dt,m,t);for(let k=0;k<4000&&o.thinking;k++)o=a.next(0,m,t);if(o.stay)c?.stay(o.stay);m.step(dt,o.input,[...solids,...c?[c.solid()]:[]]);m.events=[];if(c?.step(dt,(x,z,g)=>overlaps(liftRect(m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0})))cuts++;time+=dt;
     still=m.stopped&&o.doing!=='lamp'?still+dt:0;if(still>most){most=still;where='at '+time.toFixed(0)+' s, to '+(id||'the bay');}
     if(hand){hand.swing(o.swing.pan,o.swing.tilt);done=hand.step(dt,o.clamp,s,time);}else done=m.lowered&&m.stopped&&inBay(m.pose);}
    if(!done)long.push(f+' never done with '+id);}
   if(most>STAND||cuts)long.push(f+': '+most.toFixed(1)+' s '+where+', '+cuts+' cut up');}
  expect(long).toEqual([]);
 });
 for(const s of SHIFTS)it('finishes shift '+s.id+' by the same controls, clean',()=>{
  const solids=solidsOf(s),m=new ScissorMotion(BAY.x,BAY.z,BAY.heading),c=s.walk?new Crosser(s.walk):null,misses:number[]=[];let time=0,cuts=0;const bad:string[]=[],marks:number[]=[];
  for(const id of [...s.lamps,0]){const hand=id?new LampHand(lampById(id)):null,spot=id?lampSpot(lampById(id)):BAY,a=new ScissorAssist();let done=false;
   for(let i=0;i<40*150&&!done;i++){const dt=1/40,o=a.next(dt,m,{spot,hand,shift:s,solids,crosser:c});expect(o.lost,'lost on lamp '+id).toBe(false);m.step(dt,o.input,[...solids,...c?[c.solid()]:[]]);if(c&&c.step(dt,(x,z,g)=>overlaps(liftRect(m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0})))cuts++;
    for(const e of m.events)if(e.kind!=='landed')bad.push(e.kind+' '+e.id+' lamp '+id);m.events=[];time+=dt;
    if(hand){hand.swing(o.swing.pan,o.swing.tilt);if(hand.step(dt,o.clamp,s,time)){done=true;misses.push(hand.miss);const e=lineUp(m.pose,spot);marks.push(Math.hypot(e.across,e.along));}}else done=m.lowered&&m.stopped&&inBay(m.pose);}
   expect(done,'finished '+id+' at '+JSON.stringify(m.pose)).toBe(true);}
  expect(bad).toEqual([]);expect(cuts).toBe(0);expect(Math.max(...marks)).toBeLessThan(.25);expect(score(s,misses,{...emptyTally(),cuts,time}).stars).toBe(3);
 });
 it('knows when there is no way through',()=>{const s:Solid[]=[{id:'a',x:0,z:3,hx:9,hz:.3},{id:'b',x:0,z:-3,hx:9,hz:.3},{id:'c',x:4,z:0,hx:.3,hz:9},{id:'d',x:-4,z:0,hx:.3,hz:9}];expect(findWayNow(parked(),{x:0,z:0,heading:0},s)).toBeNull();});
});
describe('shared platform lift parts',()=>{
 const low={id:'case',x:0,z:0,hx:.5,hz:.5,y0:0,y1:1},steel={id:'truss',x:0,z:0,hx:2,hz:.2,y0:4,y1:4.6},rect={x:0,z:0,hx:.4,hz:.4,yaw:0};
 it('a basket in the air goes over low things and meets steel overhead',()=>{expect(depths([{rect,top:3,bottom:2}],[low,steel]).size).toBe(0);expect([...depths([{rect,top:4.2,bottom:3}],[low,steel]).keys()]).toEqual(['truss']);expect([...depths([{rect,top:3}],[low,steel]).keys()]).toEqual(['case']);expect([...near([{rect,top:3.98,bottom:3}],[steel],.05)]).toEqual(['truss']);});
 it('stops a move that goes deeper, lets one that backs out, and tells a contact once',()=>{const c=new Contacts(),part=(x:number)=>[{rect:{...rect,x},top:2}];expect(c.stops(part(-1),part(-.85),[low])).toBe('case');expect(c.stops(part(-.85),part(-.88),[low])).toBeNull();expect(c.fresh('case')).toBe(true);expect(c.fresh('case')).toBe(false);c.settle(part(-3),[low]);expect(c.fresh('case')).toBe(true);});
 it('raises in proportion to the lever and eases off at the top',()=>{const rule={down:1,top:10,up:.6,lower:.6,liftAccel:1},run=(lift:number,floor=5)=>{const p={floor,rise:0};for(let i=0;i<60;i++)p.rise=raiseSpeed(p,lift,1/30,rule,false);return p.rise;};expect(run(1)).toBeCloseTo(.6);expect(run(.5)).toBeCloseTo(.3);expect(run(1,9.95)).toBeLessThan(.2);expect(run(-1)).toBeCloseTo(-.6);});
});
describe('nose against a flight case on the way to lamp one',()=>{
 // The places a slow browser test once stopped at. Nobody may be stuck there.
 const spots=[[5.013,9.114,.495,-.376],[5.11,9.114,.501,-.375],[6.635,1.173,2.123,-.338]] as const,shift=SHIFTS[0],solids=solidsOf(shift);
 const put=([x,z,heading,steer]:readonly [number,number,number,number])=>{const m=new ScissorMotion(x,z,heading);m.pose.steer=steer;return m;};
 it('stops the machine going on, and lets the player back straight out',()=>{for(const p of spots){const a=put(p);go(a,2,{throttle:1},solids);expect(Math.hypot(a.pose.x-p[0],a.pose.z-p[1])).toBeLessThan(.1);const b=put(p);go(b,3,{throttle:-.6},solids);expect(Math.hypot(b.pose.x-p[0],b.pose.z-p[1])).toBeGreaterThan(1);}});
 it('and the crew get from there to the lamp without touching anything',()=>{for(const p of spots){const m=put(p),lamp=lampById(1),hand=new LampHand(lamp),a=new ScissorAssist();let t=0;for(;t<30&&!(lineUp(m.pose,lampSpot(lamp)).along**2+lineUp(m.pose,lampSpot(lamp)).across**2<.09&&Math.abs(m.pose.speed)<.02);t+=1/40)m.step(1/40,a.next(1/40,m,{spot:lampSpot(lamp),hand,shift,solids,crosser:null}).input,solids);expect(t).toBeLessThan(30);expect(m.events.filter(e=>e.kind==='bump')).toEqual([]);}});
});

/** Anywhere the screen says "lined up, raise it" must really have a clear way up:
 * a hand's width too far forward used to bring the guard rail up under the lamp. */
it('has a clear way up to every lamp from anywhere that counts as lined up',()=>{
 for(const shift of SHIFTS)for(const id of shift.lamps){const l=lampById(id),q=lampSpot(l),solids=solidsOf(shift);let tried=0;
  for(let x=-.29;x<.3;x+=.145)for(let z=-.29;z<.3;z+=.0483)for(const yaw of [-.24,-.12,0,.12,.24]){
   const m=new ScissorMotion(q.x+x,q.z+z,q.heading+yaw);if(!underLamp(m.pose,q))continue;tried++;
   for(let i=0;i<900&&reachSide(m.pose.floor,l)<0;i++)m.step(1/30,{throttle:0,steer:0,lift:1},solids);
   expect({id,x,z,yaw,met:m.events.map(e=>e.id)}).toEqual({id,x,z,yaw,met:[]});}
  expect(tried).toBeGreaterThan(100);}
});

/** Saves made when the platform still worked lower: 1.38 to 1.78 m under the lamp, up to 30 cm to either side. */
it('loads a save from the old, lower platform, and it only has to go up a bit',()=>{
 for(const shift of SHIFTS)for(const [n,id] of shift.lamps.entries())for(const x of [0,.29])for(const under of [1.55,1.65,1.77]){const l=lampById(id),q=lampSpot(l),solids=solidsOf(shift),why=[id,x,under].join(' ');
  const s=readSave(JSON.stringify({...freshSave(),shift:shift.id,phase:'work',done:n,misses:shift.lamps.slice(0,n).map(()=>.1),aims:Object.fromEntries(shift.lamps.slice(0,n+1).map(i=>[i,aimAt(lampById(i))])),stars:[2,2,0],pose:{...parked(),x:q.x+x,z:q.z,heading:q.heading,floor:l.y-under}}));
  expect({done:s.done,phase:s.phase},why).toEqual({done:n,phase:'work'});const m=new ScissorMotion(BAY.x,BAY.z,BAY.heading);m.restore(s);expect(reachSide(m.pose.floor,l),why).toBe(-1);
  // By hand from straight under it; from further out than now counts, the crew show it is still a way on.
  if(!x){for(let i=0;i<200&&reachSide(m.pose.floor,l)<0;i++)m.step(1/60,{throttle:0,steer:0,lift:.5},solids);expect(underLamp(m.pose,q)&&!reachSide(m.pose.floor,l),why).toBe(true);}
  const c=new ScissorMotion(BAY.x,BAY.z,BAY.heading),a=new ScissorAssist();c.restore(s);let ok=false;for(let t=0;t<120&&!ok;t+=1/40){const o=a.next(1/40,c,{spot:q,hand:new LampHand(l,aimAt(l)),shift,solids,crosser:null});c.step(1/40,o.input,solids);ok=o.doing==='lamp';}expect(ok,'crew '+why).toBe(true);}
});
