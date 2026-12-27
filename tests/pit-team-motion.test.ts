import {afterAll,describe,expect,it} from 'vitest';
import {ForkliftAssist,ForkliftMotion,F25,MAST,STILLAGE,axle,mastPoint,type StillagePose} from '../src/plant/forklift-motion';
import {CROWD_IN,CROWD_OUT,crowdArc,crowdPath} from '../src/barrier/pit-audience';
import {FENCE_FEET,FENCE_PANELS,IN_BODY,LEG_START,ON_LIFT,PARK,SITE_SOLIDS,TRUCK,TAIL_EDGE,assistPlan,assistReaches,delivered,tailZone,gateSolid,parked,stackY,truckSolids,truckSupport,type Leg} from '../src/barrier/pit-team-plan';
import {STRIDE,gaitSwing,walkPhase} from '../src/barrier/mojo-motion';
import {foldLinkage} from '../src/barrier/pit-fold-linkage';
import {PitTeamShift,missedChannels,setDownWords,tailWords} from '../src/barrier/pit-team-shift';
const dt=1/60;
function legRun(leg:Leg){
 const truck=leg==='unload'||leg==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[];
 const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);let s:StillagePose={...LEG_START[leg]},time=0;const events:string[]=[],log:string[]=[];
 for(const part of ['fetch','deliver','park'] as const){
  const a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));let t=0;
  while(!a.done&&t<140){const r=m.step(a.input(m,s,dt),dt,solids,supports,s);s=r.stillage!;if(r.event){events.push(r.event);if(r.event==='bump')log.push(part+' '+m.bump+' '+JSON.stringify(m.pose)+JSON.stringify(a.step?.kind));}t+=dt;if(log.length>2)break;}
  time+=t;if(!a.done)log.push(part+' stuck '+JSON.stringify(m.pose)+' '+JSON.stringify(a.step).slice(0,60));
  if(log.length)break;
 }
 return {m,s,events,log,time};
}
describe('Pit Team forklift',()=>{
 for(const leg of ['unload','collect','bring','load'] as const)it(leg+' leg is drivable from the bay with ordinary inputs and touches nothing',()=>{
  const r=legRun(leg);expect(r.log).toEqual([]);expect(r.events).toEqual(['pickup','drop']);
  expect(delivered(leg,r.s,r.m.carrying)).toBe(true);if(leg!=='load')expect(parked(r.m.pose)).toBe(true);
  expect(r.time).toBeLessThan(190);console.info(leg,r.time.toFixed(0)+'s');
 });
 // A full recording jammed here: the bay accepts a dolly set down a little
 // crooked, but the next approach assumed it was perfectly square.
 it('Assist lines up with a dolly wherever the bays accept it, and takes it on',()=>{
  for(const leg of ['collect','bring','load'] as const)for(const [dx,dz,dy] of [[0,0,.067],[0,0,-.067],[.4,.4,.27],[-.4,-.4,-.27],[.3,-.5,.2],[-.3,.5,-.2]]){
   const base=LEG_START[leg];let s:StillagePose={...base,x:base.x+dx,z:base.z+dz,yaw:base.yaw+dy};const label=[leg,dx,dz,dy].join(' ');expect(delivered(leg==='bring'?'collect':'unload',s,false),label).toBe(true);
   const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),solids=[...SITE_SOLIDS,...gateSolid(true),...leg==='load'?truckSolids(TRUCK.z):[]],a=new ForkliftAssist(assistPlan(leg,'fetch',s,axle(m.pose)));
   for(let t=0;t<90&&!m.carrying;t+=dt){const r=m.step(a.input(m,s,dt),dt,solids,[],s);s=r.stillage!;expect(r.event,label+' '+m.bump).not.toBe('bump');}
   expect(m.carrying,label).toBe(true);
  }
 },20000);
 // The machine stops hard against a dolly it is crooked to, and pushing never
 // helps. Backing off with S and coming in again must always free it, with the
 // plain on and off of W A S D and a person's reaction time.
 it('comes free of a crooked approach on the keyboard alone and still picks up',()=>{
  const solids=[...SITE_SOLIDS,...gateSolid(true)];
  for(const [x,z,heading,push] of [[-8.72,5.069,1.493,-1],[-8.601,4.965,1.998,1],[-8.75,4.45,1.2,1]])for(const delay of [.05,.15,.25]){
   const g=new ForkliftMotion(0,0,0),m=new ForkliftMotion(0,0,0),label=x+' '+delay;Object.assign(g.pose,{x,z,heading,fork:.128});let s:StillagePose={...LEG_START.collect},t=0,frames=0,wheel=0,last=0,hits=0;const key={w:0,s:0,turn:0,lift:0};
   const run=(to:number)=>{for(t=to;frames*dt<to;frames++){g.bump=null;s=g.step({throttle:key.w-key.s,steer:key.turn,lift:key.lift},dt,solids,[],s).stillage!;if(g.bump)hits++;}};
   key.w=1;key.turn=push;run(2);expect(hits,label).toBeGreaterThan(30);expect(Math.hypot(g.pose.x-x,g.pose.z-z),label).toBeLessThan(.2);expect(s).toEqual(LEG_START.collect);
   let a!:ForkliftAssist,backs=0;
   // Always out the way it came, never more than three times.
   const backOff=()=>{expect(++backs,label+' back-offs').toBeLessThan(4);const jam={...g.pose},limit=t+6;Object.assign(key,{w:0,s:1,turn:0,lift:0});while(Math.hypot(g.pose.x-jam.x,g.pose.z-jam.z)<1.3&&t<limit)run(t+delay);expect(t,label+' came free').toBeLessThan(limit);key.s=0;last=t;hits=0;wheel=0;a=new ForkliftAssist(assistPlan('collect','fetch',s,axle(g.pose)));};
   backOff();
   while(!g.carrying&&t<180){
    if(hits>20&&Math.abs(g.pose.speed)<.01&&!g.entry(s).engaged){backOff();continue;}
    const past=Math.min(.1,t-last);last=t;Object.assign(m.pose,g.pose);m.carrying=g.carrying;const step=a.step;if(step?.kind==='fork'&&Math.abs(step.top-m.pose.fork)<.025)m.pose.fork=step.top;
    const i=a.input(m,s,past),v=m.pose.speed,turn=Math.abs(i.steer-wheel)<.06?(Math.abs(i.steer)>.5?Math.sign(i.steer):0):Math.sign(i.steer-wheel),go=Math.abs(i.throttle)>.02&&v*Math.sign(i.throttle)<Math.abs(i.throttle)*(i.throttle>0?F25.forward:F25.reverse)?Math.sign(i.throttle):0;
    run(t+delay);key.lift=Math.abs(i.lift)>.05?Math.sign(i.lift):0;key.turn=turn;key.w=+(go>0);key.s=+(go<0);wheel+=(turn-wheel)*Math.min(1,past*5);
   }
   expect(g.carrying,label+' picked up').toBe(true);
  }
 },20000);
 it('all four drives run one after another from wherever the last one really left things',()=>{
  const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);let s:StillagePose={...LEG_START.unload};
  for(const leg of ['unload','collect','bring','load'] as const){const truck=leg==='unload'||leg==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[];
   for(const part of ['fetch','deliver','park'] as const){if(leg==='load'&&part==='park')continue;const a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));
    for(let t=0;t<140&&!a.done&&!(part==='fetch'&&m.carrying);t+=dt){const r=m.step(a.input(m,s,dt),dt,solids,supports,s);s=r.stillage!;expect(r.event,leg+' '+part+' '+m.bump).not.toBe('bump');}}
   expect(delivered(leg,s,m.carrying),leg).toBe(true);}
 },20000);
 it('Assist raises the load clear of the floor or deck before it moves off, on every drive',()=>{
  for(const leg of ['unload','collect','bring','load'] as const){const truck=leg==='unload'||leg==='load',solids=[...SITE_SOLIDS,...gateSolid(true),...truck?truckSolids(TRUCK.z):[]],supports=truck?[truckSupport(TRUCK.z)]:[],m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);let s:StillagePose={...LEG_START[leg]},moved=0;const floor=s.y;
   for(const part of ['fetch','deliver'] as const){let a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));
    // The game makes a new plan as soon as the load is on the forks.
    for(let t=0;t<140&&!a.done&&(part==='deliver'||!m.carrying);t+=dt){s=m.step(a.input(m,s,dt),dt,solids,supports,s).stillage!;if(m.carrying&&Math.abs(m.pose.speed)>.4&&moved<200){moved++;expect(s.y,leg).toBeGreaterThan(floor+.07);}}}
   expect(moved,leg).toBe(200);expect(delivered(leg,s,m.carrying),leg).toBe(true);}
 });
 it('assist aims at the tail lift even when it sets off before the driver has rolled the load out',()=>{
  const from=axle(new ForkliftMotion(PARK.x,PARK.z,PARK.yaw).pose);expect(assistPlan('unload','fetch',{...IN_BODY},from)).toEqual(assistPlan('unload','fetch',{...ON_LIFT},from));
 });
 it('takes the weight only when the forks are home under the slab',()=>{
  const m=new ForkliftMotion(0,-4,0),s:StillagePose={x:0,z:0,y:0,yaw:0};m.pose.fork=F25.minTop;
  for(let i=0;i<60;i++)m.step({throttle:0,steer:0,lift:1},dt,[],[],s);
  expect(m.carrying).toBe(false);m.pose.fork=F25.minTop;
  for(let i=0;i<900;i++)m.step({throttle:.4,steer:0,lift:0},dt,[],[],s);
  expect(m.entry(s).engaged).toBe(true);
  const r=m.step({throttle:0,steer:0,lift:1},dt,[],[],s);expect(r.event).toBe('pickup');expect(r.stillage!.y).toBeGreaterThan(0);
 });
 it('cannot push forks through the cage or a misaligned foot',()=>{
  for(const [x,fork] of [[0,.5],[.5,.06]]){const m=new ForkliftMotion(x,-4,0),s:StillagePose={x:0,z:0,y:0,yaw:0};m.pose.fork=fork;for(let i=0;i<900;i++)m.step({throttle:.5,steer:0,lift:0},dt,[],[],s);expect(m.entry(s).inserted).toBeLessThan(.12);}
 });
 it('refuses a load half off the deck edge',()=>{
  const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+5,Math.PI),s:StillagePose={x:TRUCK.x,z:TAIL_EDGE+5-F25.face-STILLAGE.hz,y:0,yaw:Math.PI};m.pose.fork=F25.minTop;
  let cur:StillagePose|null=s;const go=(lift:number,n:number)=>{let issue='';for(let i=0;i<n;i++){const r=m.step({throttle:0,steer:0,lift},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],cur);cur=r.stillage;issue=r.issue??issue;}return issue;};
  go(1,400);expect(m.carrying).toBe(true);for(let i=0;i<240;i++)cur=m.step({throttle:.5,steer:0,lift:0},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],cur).stillage;
  m.pose.z=TAIL_EDGE+F25.face+.9;expect(go(-1,400)).toContain('Not square');expect(m.carrying).toBe(true);
 });
 it('pushing on against the tail lift says what to do there, never to come back at deck height when the forks are already home',()=>{
  const run=(fork:number,x=0)=>{const m=new ForkliftMotion(TRUCK.x+x,TAIL_EDGE+4.2,Math.PI),s:StillagePose={...ON_LIFT,x:TRUCK.x,y:TRUCK.deck,yaw:Math.PI};m.pose.fork=fork;let hit='';for(let i=0;i<900&&!hit;i++){m.bump=null;m.step({throttle:.5,steer:0,lift:0},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],s);hit=String(m.bump??'');}return {hit,m,s};};
  const home=run(TRUCK.deck+STILLAGE.slab-.03);expect(home.hit).not.toBe('');expect(home.m.entry(home.s).inserted).toBeGreaterThan(.9);expect(tailWords('unload','fetch',home.m,home.s)).toBe('Forks are home. Raise to take the weight.');expect(missedChannels(home.m.entry(home.s))).toBe('Forks are home. Raise to take the weight.');
  const low=run(F25.minTop);expect(low.hit).toBe('tail-lift');expect(tailWords('unload','fetch',low.m,low.s)).toBe('That is the tail lift. Forks go in at deck height.');
  expect(tailWords('load','deliver',low.m,{...low.s,y:.3})).toContain('raise the load above it');expect(tailWords('load','deliver',home.m,{...home.s,y:TRUCK.deck+.1})).toContain('Lower it onto the lift');expect(tailWords('unload','park',home.m,{...home.s,y:0})).toContain('Reverse clear');
 });
 it('forks under the tail lift are never called home, standing or pushing, and lifting there says to back out',()=>{
  const guide=(m:ForkliftMotion,s:StillagePose)=>(PitTeamShift.prototype as any).guide.call({state:{phase:'delivery'},leg:'unload',driving:true,motion:m,stillage:s,part:()=>m.carrying?'deliver':'fetch',truckHere:true,truckReady:true,released:false,rigid:{z:TRUCK.z}})[0] as string;
  for(const fork of [F25.minTop,.6,1])for(const secs of [2.5,12]){const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+4.2,Math.PI),s:StillagePose={...ON_LIFT,x:TRUCK.x,y:TRUCK.deck,yaw:Math.PI};m.pose.fork=fork;const step=(throttle:number,lift:number)=>m.step({throttle,steer:0,lift},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],s);
   for(let i=0;i<900&&m.entry(s).inserted<(secs>5?9:.5);i++)step(.5,0);for(let i=0;i<60;i++)step(0,0);const e=m.entry(s),at=fork+' '+secs;expect(e.inserted,at).toBeGreaterThan(.4);expect(e.engaged,at).toBe(false);
   expect(guide(m,s),at).toBe('Forks are under the tail lift. Reverse clear, then raise them.');expect(missedChannels(e),at).not.toContain('home');
   let issue='';for(let i=0;i<300;i++)issue=step(0,1).issue??issue;expect(issue,at).toBe('Something is in the way of the forks. Back out first.');expect(m.carrying,at).toBe(false);expect(guide(m,s),at).toContain('Reverse clear');}
  const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+4.2,Math.PI),s:StillagePose={...ON_LIFT,x:TRUCK.x,y:TRUCK.deck,yaw:Math.PI};m.pose.fork=TRUCK.deck+STILLAGE.slab-.03;for(let i=0;i<900;i++)m.step({throttle:.5,steer:0,lift:0},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],s);expect(guide(m,s)).toBe('Forks are home. Raise to take the weight.');
 });
 it('lowering onto the tail lift never says to raise, all the way down or stopped short, and short of the mark it says to drive on',()=>{
  const guide=(m:ForkliftMotion,s:StillagePose)=>(PitTeamShift.prototype as any).guide.call({state:{phase:'return-load'},leg:'load',driving:true,motion:m,stillage:s,part:()=>m.carrying?'deliver':'park',truckHere:true,truckReady:true,released:false,rigid:{z:TRUCK.z}})[0] as string;
  const run=(z:number)=>{const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+5,Math.PI);let s:StillagePose={x:TRUCK.x,z:TAIL_EDGE+5-F25.face-STILLAGE.hz,y:0,yaw:Math.PI};m.pose.fork=F25.minTop;const go=(throttle:number,lift:number)=>{const r=m.step({throttle,steer:0,lift},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],s);s=r.stillage!;return r;};
   const early:string[]=[],down:string[]=[];let issue='',dropped=false;while(s.y<TRUCK.deck+.12){go(0,1);if(s.y>.1&&s.y<TRUCK.deck-.05)early.push(guide(m,s));}
   for(let i=0;i<900&&s.z>z;i++)go(.4,0);for(let i=0;i<60;i++)go(0,0);
   for(let i=0;i<300&&!dropped;i++){const r=go(0,-1);issue=r.issue??issue;dropped=r.event==='drop';if(!dropped){down.push(guide(m,s));go(0,0);down.push(guide(m,s));}}return {early,down:new Set(down),issue,dropped,s};};
  const on=run(ON_LIFT.z+.03);expect(new Set(on.early)).toEqual(new Set(['Raise the load above the tail lift.']));expect(on.dropped).toBe(true);expect(delivered('load',on.s,false)).toBe(true);expect(on.down).toEqual(new Set(['On the lift. Lower it.']));
  const short=run(ON_LIFT.z+.5);expect(short.dropped).toBe(false);expect(short.down).toEqual(new Set(['Ease it fully on, then lower.']));expect(short.issue).toContain('Not square on the truck');expect(setDownWords(short.issue,short.s)).toBe('Not far enough on. Lift it a touch and drive on.');
  // Out of line it would land but not count, so it never says to lower it there.
  const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+2,Math.PI);m.carrying=true;for(const off of [{x:TRUCK.x+.35},{x:TRUCK.x-.35},{yaw:Math.PI+.2},{yaw:Math.PI-.2}])for(const z of [ON_LIFT.z,ON_LIFT.z+.3]){const s={...ON_LIFT,z,y:TRUCK.deck+.1,...off};expect(delivered('load',{...s,y:TRUCK.deck},false)).toBe(false);for(const line of [guide(m,s),tailWords('load','deliver',m,s)])expect(line).toContain('Not in line with the deck');}
  for(const off of [{x:TRUCK.x+.24},{yaw:Math.PI-.115}]){const s={...ON_LIFT,y:TRUCK.deck+.1,...off};expect(delivered('load',{...s,y:TRUCK.deck},false)).toBe(true);expect(guide(m,s)).toBe('On the lift. Lower it.');}
  expect(setDownWords(short.issue,{...short.s,yaw:Math.PI+.3})).toBe(short.issue);expect(setDownWords(short.issue,{...short.s,x:TRUCK.x+.5})).toBe(short.issue);
 });
 it('a load cannot be raised into, or lowered through, the tail lift',()=>{
  const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+2.6,Math.PI);let cur:StillagePose|null={x:TRUCK.x,z:TAIL_EDGE+2.6-F25.face-STILLAGE.hz,y:0,yaw:Math.PI};m.pose.fork=F25.minTop;
  for(let i=0;i<400;i++)cur=m.step({throttle:0,steer:0,lift:1},dt,truckSolids(TRUCK.z),[truckSupport(TRUCK.z)],cur).stillage;expect(cur!.y+STILLAGE.loaded).toBeGreaterThan(0);expect(m.pose.fork).toBeLessThan(1.3);
 });
 it('a touching machine cannot press on through a fence, loaded or not, and can always back out',()=>{
  for(const loaded of [false,true]){
   const m=new ForkliftMotion(-7,5.2,Math.PI/2);let cur:StillagePose|null=loaded?{x:-7+F25.face+STILLAGE.hz,z:5.2,y:0,yaw:Math.PI/2}:null;m.pose.fork=loaded?.144:.3;
   const go=(t:number,l:number,n:number,steer=0)=>{for(let i=0;i<n;i++)cur=m.step({throttle:t,steer,lift:l},dt,SITE_SOLIDS,[],cur).stillage;};
   if(loaded){go(0,1,40);expect(m.carrying).toBe(true);}
   go(1,0,400);for(const steer of [-1,1,-.5,.5])go(1,loaded?-1:0,240,steer);const front=m.pose.x+(loaded?F25.face+STILLAGE.hz*2:F25.tip);expect(front).toBeLessThan(-1.6);
   const x=m.pose.x;go(-1,loaded?1:0,240);expect(m.pose.x).toBeLessThan(x-.5);
  }
 });
 it('tines only enter the real channels, and side-shift covers a small miss but not a large one',()=>{
  for(const [x,ok] of [[.06,true],[-.09,true],[.16,false]] as const){const m=new ForkliftMotion(x,-4,0),s:StillagePose={x:0,z:0,y:0,yaw:0};m.pose.fork=.13;for(let i=0;i<900;i++)m.step({throttle:.4,steer:0,lift:0},dt,[],[],s);
   expect(m.entry(s).engaged).toBe(ok);if(ok)expect(Math.abs(m.pose.x+m.pose.shift)).toBeLessThan(.03);}
 });
 it('forks that arrive nearly square always run home on the pedal alone, and a poor approach never does',()=>{
  let tried=0;for(const off of [-.07,-.03,0,.04,.08])for(const yaw of [-.06,-.02,0,.03,.06])for(const steer of [-.3,0,.3]){
   const m=new ForkliftMotion(0,0,yaw),s:StillagePose={x:0,z:0,y:0,yaw:0},f={x:Math.sin(yaw),z:Math.cos(yaw)};// tips .3 m short of the dolly
   const back=F25.tip+STILLAGE.hz+.3;m.pose.x=-f.x*back+off;m.pose.z=-f.z*back;m.pose.fork=.13;if(!m.entry(s).square)continue;tried++;
   for(let i=0;i<700;i++)m.step({throttle:.35,steer,lift:0},dt,[],[],s);expect([off,yaw,steer,m.entry(s).engaged]).toEqual([off,yaw,steer,true]);
  }
  expect(tried).toBeGreaterThan(40);
  const bad=new ForkliftMotion(-.9,-3.6,.2),s:StillagePose={x:0,z:0,y:0,yaw:0};bad.pose.fork=.13;for(let i=0;i<700;i++)bad.step({throttle:.35,steer:0,lift:0},dt,[],[],s);expect(bad.entry(s).engaged).toBe(false);
 });
 it('nobody can drive into the tail while the driver works there, and the yard is closed off from the public',()=>{
  const m=new ForkliftMotion(TRUCK.x,TAIL_EDGE+6,Math.PI);m.pose.fork=1.6;for(let i=0;i<900;i++)m.step({throttle:.6,steer:0,lift:0},dt,[...truckSolids(TRUCK.z),tailZone(TRUCK.z)],[],null);expect(m.pose.z-F25.tip).toBeGreaterThan(TAIL_EDGE-.05);
  for(let z=3.7;z<15.4;z+=.2)expect(SITE_SOLIDS.some(q=>Math.abs(q.x+1.75)<=q.hx+.01&&Math.abs(q.z-z)<=q.hz+.01)).toBe(true);
 });
 it('slowing for raised forks is braking, not an instant stop',()=>{
  const m=new ForkliftMotion(0,0,0);for(let i=0;i<240;i++)m.step({throttle:1,steer:0,lift:0},dt,[],[],null);const v=m.pose.speed;expect(v).toBeGreaterThan(2.8);m.step({throttle:1,steer:0,lift:0,creep:true},dt,[],[],null);expect(m.pose.speed).toBeGreaterThan(v-.1);
 });
 it('planted feet do not slide and the folding braces keep their length',()=>{
  for(const speed of [.95,1.3,1.55]){const at=(t:number)=>STRIDE*gaitSwing(Math.PI/2+walkPhase(speed*t))+speed*t;for(let t=0;t<2*STRIDE/speed;t+=.01)expect(at(t)).toBeCloseTo(at(0),6);}
  const fold=foldLinkage;for(let t=0;t<=1.001;t+=.05)expect(fold(t).brace).toBeCloseTo(fold(1).brace,6);expect(fold(1).hinge).toBeCloseTo(0,6);
 });
 it('a wheel turned right turns the machine right, and folded stock and fence feet are complete',()=>{
  const m=new ForkliftMotion(0,0,0);for(let i=0;i<90;i++)m.step({throttle:.6,steer:1,lift:0},dt,[],[],null);expect(axle(m.pose).x).toBeLessThan(-.1);
  for(let i=1;i<4;i++)expect(stackY(i)-stackY(i-1)).toBeGreaterThan(.13);expect(stackY(3)+.13).toBeLessThan(STILLAGE.height);
  for(const f of FENCE_PANELS)for(const s of [-1,1])expect(FENCE_FEET.some(q=>Math.hypot(q.x-f.x-(f.along?0:s*f.width/2),q.z-f.z-(f.along?s*f.width/2:0))<.2)).toBe(true);
  expect(ON_LIFT.y).toBe(TRUCK.deck);
 });
});

describe('Pit Team crowd',()=>{
 it('files in and out without two guests ever sharing a space',()=>{
  for(const enter of [true,false])for(let t=0;t<(enter?CROWD_IN:CROWD_OUT)+.5;t+=.1){
   const here=[0,1,2].flatMap(row=>[0,1,2,3,4,5,6].map(k=>crowdArc(row,k,t,enter)).filter(g=>g.s>0).map(g=>crowdPath(row,g.s)));
   here.forEach((a,i)=>here.slice(i+1).forEach(b=>expect(Math.hypot(a.x-b.x,a.z-b.z)).toBeGreaterThan(.44)));
  }
 });
 it('seats everybody by the end of the walk in, and clears them all on the way out',()=>{
  for(const row of [0,1,2])for(let k=0;k<7;k++){const a=crowdArc(row,k,CROWD_IN,true);expect(a.s).toBeCloseTo(a.length,1);expect(crowdPath(row,crowdArc(row,k,CROWD_OUT,false).s).x).toBeGreaterThan(11.4);}
 });
});

describe('Route follower',()=>{
 // A run on the recorded build passed its turning point and drove on into the
 // site limit: two route points in one spot had trapped the place marker.
 it('always notices the end of a run, however slightly off the line the machine is',()=>{
  for(const leg of ['unload','collect','bring','load'] as const)for(const part of ['fetch','deliver','park'] as const){
   // Each part starts where the one before it really ends.
   const ends=(q:typeof part,from:{x:number;z:number})=>{const d=assistPlan(leg,q,LEG_START[leg],from).filter(k=>k.kind==='drive').at(-1)!;return d.kind==='drive'?d.path.at(-1)!:from;};
   const bay={x:PARK.x+.78,z:PARK.z},from=part==='fetch'?bay:part==='deliver'?ends('fetch',bay):ends('deliver',ends('fetch',bay)),steps=assistPlan(leg,part,LEG_START[leg],from);
   steps.forEach((step,index)=>{if(step.kind!=='drive')return;const path=step.path;
    for(const off of [-.3,-.11,-.02,0,.013,.07,.24]){
     const m=new ForkliftMotion(0,0,0),a=new ForkliftAssist([step]);
     for(let i=0;i<path.length;i++){const p=path[i],q=path[Math.min(i+1,path.length-1)],o=path[Math.max(0,i-1)],h=Math.atan2(q.x-o.x,q.z-o.z);
      Object.assign(m.pose,{x:p.x+Math.cos(h)*off-Math.sin(h)*.78,z:p.z-Math.sin(h)*off-Math.cos(h)*.78,heading:h,speed:0});a.input(m,LEG_START[leg],.03);}
     expect(a.done,leg+' '+part+' step '+index+' offset '+off).toBe(true);
    }});
  }
 });
 it('gives Assist a usable route even from exactly in line with the bay',()=>{
  for(const leg of ['unload','collect','bring'] as const)for(const s of assistPlan(leg,'park',LEG_START[leg],{x:1.28,z:PARK.z}))if(s.kind==='drive'){expect(s.path.length).toBeGreaterThan(1);for(const p of s.path)expect(Number.isFinite(p.x+p.z)).toBe(true);}
 });
 it('never puts two route points in the same spot',()=>{
  for(const leg of ['unload','collect','bring','load'] as const)for(const part of ['fetch','deliver','park'] as const)for(const s of assistPlan(leg,part,LEG_START[leg],{x:1.3,z:-8.6}))if(s.kind==='drive')s.path.slice(1).forEach((q,i)=>expect(Math.hypot(q.x-s.path[i].x,q.z-s.path[i].z)).toBeGreaterThan(1e-4));
 });
});

describe('Manual mast tilt and side-shift',()=>{
 const none={throttle:0,steer:0,lift:0},hold=(m:ForkliftMotion,s:StillagePose|null,input:object,seconds:number,solids:Parameters<ForkliftMotion['step']>[2]=[])=>{let issue='',event='';for(let i=0;i<seconds*60;i++){const r=m.step({...none,...input},dt,solids,[],s);s=r.stillage;issue=r.issue??issue;event=r.event??event;}return {s,issue,event};};
 const loaded=()=>{const m=new ForkliftMotion(0,0,0);let s:StillagePose|null={x:0,z:F25.face+STILLAGE.hz+.02,y:0,yaw:0};m.pose.fork=STILLAGE.slab-.004;const r=hold(m,s,{lift:1},1.2);expect(m.carrying).toBe(true);return {m,s:r.s!};};
 it('moves at lever speed to its limits, stays where it is left, and guidance does not take it back',()=>{
  const m=new ForkliftMotion(0,-6,0),s:StillagePose={x:0,z:0,y:0,yaw:0};m.pose.fork=.5;let last={...m.pose};
  for(let i=0;i<150;i++){m.step({...none,tilt:1,shift:1},dt,[],[],s);expect(Math.abs(m.pose.tilt-last.tilt)).toBeLessThan(.002);expect(Math.abs(m.pose.shift-last.shift)).toBeLessThan(.003);last={...m.pose};}
  expect(m.pose.tilt).toBeCloseTo(MAST.back,6);expect(m.pose.shift).toBeCloseTo(MAST.shift,6);
  hold(m,s,{},3);expect(m.pose.tilt).toBeCloseTo(MAST.back,6);expect(m.pose.shift).toBeCloseTo(MAST.shift,6);
  hold(m,s,{tilt:-1,shift:-1},4);expect(m.pose.tilt).toBeCloseTo(-MAST.forward,6);expect(m.pose.shift).toBeCloseTo(-MAST.shift,6);
 });
 it('settles exactly level when let go close to it',()=>{const m=new ForkliftMotion(0,0,0);m.pose.fork=.5;m.pose.tilt=.012;hold(m,null,{},1);expect(m.pose.tilt).toBe(0);});
 it('carries the load with the mast: same tilt, same place on the forks, same side',()=>{
  const {m,s}=loaded(),flat=m.carried(),at0={y:flat.y,z:flat.z};let r=hold(m,s,{tilt:1},.6);const turned=mastPoint(m.pose.tilt,at0.y,at0.z);
  expect(m.pose.tilt).toBeGreaterThan(.04);expect(r.s!.pitch).toBeCloseTo(m.pose.tilt,9);expect(r.s!.y).toBeCloseTo(turned.y,6);expect(r.s!.z).toBeCloseTo(turned.z,6);
  r=hold(m,r.s,{shift:1},.5);expect(r.s!.x-flat.x).toBeCloseTo(m.pose.shift,6);expect(m.pose.shift).toBeGreaterThan(.05);
 });
 it('a load picked up from the other side leans the right way in its own frame',()=>{
  const m=new ForkliftMotion(0,0,0);let s:StillagePose|null={x:0,z:F25.face+STILLAGE.hz+.02,y:0,yaw:Math.PI};m.pose.fork=STILLAGE.slab-.004;s=hold(m,s,{lift:1},1.2).s;s=hold(m,s,{tilt:1},.5).s;expect(s!.pitch).toBeCloseTo(-m.pose.tilt,9);
 });
 it('will not tip a load or bare tines into the floor',()=>{
  const {m,s}=loaded();m.pose.fork=STILLAGE.slab+.03;let r=hold(m,s,{tilt:-1},2);expect(r.issue).toContain('Raise the load');expect(m.pose.tilt).toBeGreaterThan(-.03);
  const e=new ForkliftMotion(0,0,0);e.pose.fork=F25.minTop+.02;r=hold(e,null,{tilt:-1},2);expect(r.issue).toContain('Raise the forks');expect(e.pose.tilt).toBeGreaterThan(-.03);
 });
 it('stops a shifted or tilted load at a solid instead of passing through',()=>{
  const {m,s}=loaded(),wall={id:'wall',x:STILLAGE.hx+.07+.1,z:s.z,hx:.1,hz:1};let r=hold(m,s,{shift:1},2,[wall]);expect(r.issue).toContain('beside the load');expect(m.pose.shift).toBeLessThan(.0701);expect(m.pose.shift).toBeGreaterThan(.06);expect(m.hit(m.pose,[wall],r.s)).toBeNull();
  const f=loaded(),ahead={id:'ahead',x:0,z:f.s.z+STILLAGE.hz+.03+.1,hx:1,hz:.1};r=hold(f.m,f.s,{tilt:-1},2,[ahead]);expect(r.issue).toContain('in the way of the load');expect(f.m.pose.tilt).toBeGreaterThan(-MAST.forward);expect(f.m.hit(f.m.pose,[ahead],r.s)).toBeNull();
 });
 it('tines cannot be shifted through a channel wall',()=>{const m=new ForkliftMotion(0,0,0),s:StillagePose={x:0,z:F25.face+STILLAGE.hz+.02,y:0,yaw:0};m.pose.fork=.1;const r=hold(m,s,{shift:1},2);expect(m.pose.shift).toBeLessThan(.025);expect(r.issue).toContain('beside the forks');});
 it('picks up and sets down only on level forks, then levels and finishes normally',()=>{
  const m=new ForkliftMotion(0,0,0);let s:StillagePose|null={x:0,z:F25.face+STILLAGE.hz+.02,y:0,yaw:0};m.pose.fork=STILLAGE.slab-.03;m.pose.tilt=.02;let r=hold(m,s,{lift:1},1);expect(m.carrying).toBe(false);expect(r.s).toEqual(s);expect(r.issue).toContain('Level the forks');
  const g=loaded();s=hold(g.m,g.s,{tilt:1},.8).s;r=hold(g.m,s,{lift:-1},3);expect(g.m.carrying).toBe(true);expect(r.issue).toContain('Level the forks');expect(r.s!.y).toBeGreaterThan(-.001);
  s=r.s;for(let i=0;i<240&&g.m.pose.tilt>.01;i++)s=g.m.step({...none,tilt:-1},dt,[],[],s).stillage;s=hold(g.m,s,{},.6).s;expect(g.m.pose.tilt).toBe(0);r=hold(g.m,s,{lift:-1},2);expect(r.event).toBe('drop');expect(r.s!.y).toBe(0);expect(r.s!.pitch).toBeUndefined();
 });
 it('Assist levels a mast the player left tilted and still finishes the leg',()=>{
  const leg='bring',solids=[...SITE_SOLIDS,...gateSolid(true)],m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw);let s:StillagePose={...LEG_START[leg]};m.pose.fork=.3;s=hold(m,s,{tilt:1,shift:-1},.7).s!;m.release();
  for(const part of ['fetch','deliver','park'] as const){const a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));for(let t=0;t<140&&!a.done;t+=dt)s=m.step(a.input(m,s,dt),dt,solids,[],s).stillage!;expect(a.done,part).toBe(true);}
  expect(delivered(leg,s,m.carrying)).toBe(true);expect(parked(m.pose)).toBe(true);
 });
 it('a brush of the side-shift lever does not switch the channel guidance off',()=>{
  const m=new ForkliftMotion(0,0,0),s:StillagePose={x:.06,z:F25.tip+STILLAGE.hz+.6,y:0,yaw:0};m.pose.fork=.13;hold(m,s,{shift:1},.05);hold(m,s,{},.1);
  for(let i=0;i<400&&!m.entry(s).engaged;i++)m.step({...none,throttle:.5},dt,[],[],s);expect(m.entry(s).engaged).toBe(true);
 });
 it('forks the player has side-shifted off the channels are named as the fault, with the way to correct it',()=>{
  const m=new ForkliftMotion(0,0,0),s:StillagePose={x:0,z:F25.tip+STILLAGE.hz+.6,y:0,yaw:0};m.pose.fork=.13;hold(m,s,{shift:1},.5);expect(m.entry(s).aside).toBeLessThan(-.03);
  let hit=false;for(let i=0;i<400&&!hit;i++){m.bump=null;m.step({...none,throttle:.5},dt,[],[],s);hit=!!m.bump;}expect(hit).toBe(true);expect(missedChannels(m.entry(s))).toBe('Forks are too far left. Back off and side-shift right.');
  hold(m,s,{throttle:-.5},1);hold(m,s,{shift:-1},.4);expect(m.entry(s).aside).toBe(0);for(let i=0;i<400&&!m.entry(s).engaged;i++)m.step({...none,throttle:.5},dt,[],[],s);expect(m.entry(s).engaged).toBe(true);
 });
 it('Assist only takes on a dolly it has a route to',()=>{
  for(const leg of ['unload','collect','bring','load'] as const)expect(assistReaches(leg,LEG_START[leg]),leg).toBe(true);
  const lift=LEG_START.unload;expect(assistReaches('unload',{...lift,y:0,z:lift.z+4})).toBe(false);expect(assistReaches('load',{...lift})).toBe(false);expect(assistReaches('collect',{...LEG_START.collect,yaw:LEG_START.collect.yaw+1.2})).toBe(false);
 });
 it('names a miss of two centimetres too, where the tines just catch the channel',()=>{
  for(const off of [.02,.025,.028,.035]){const m=new ForkliftMotion(0,0,0),s:StillagePose={x:0,z:F25.tip+STILLAGE.hz+.6,y:0,yaw:0};m.pose.fork=.13;hold(m,s,{shift:1},.5);m.pose.shift=off;
   let hit=false;for(let i=0;i<400&&!hit&&!m.entry(s).engaged;i++){m.bump=null;m.step({...none,throttle:.4},dt,[],[],s);hit=!!m.bump;}if(hit)expect(missedChannels(m.entry(s)),String(off)).toContain('side-shift right');}
 });
 describe('a forklift wedged against the gate or a fence always gets away again on the opposite pedal, whatever it hit',()=>{
  // Twelve independently timed cases, with the same exhaustive trajectories.
  const starts=[[-4.89,3.57],[-4.6,1.8],[-3.4,-3],[-4.9,-1],[-3.6,8],[-14,3]];
  const results=new Map<string,{tried:number;wedged:number;ms:number}>();
  for(const [x,z] of starts)for(const way of [1,-1])it(`start ${x},${z}; pedal ${way}`,()=>{
   const solids=[...SITE_SOLIDS,...gateSolid(true)],s:StillagePose={x:-5.4,z:5,y:0,yaw:1.2};let tried=0,wedged=0;const started=performance.now();
   for(let h=0;h<6.28;h+=.2)for(const steer of [-1,0,1]){
    tried++;
    const m=new ForkliftMotion(x,z,h);if(m.overlap(m.pose,solids,s)>.001)continue;m.pose.fork=.13;let i=0;for(;i<360;i++){m.bump=null;m.step({...none,throttle:way,steer},dt,solids,[],s);if(m.bump)break;}if(!m.bump)continue;wedged++;
    for(let j=0;j<60;j++)m.step({...none,throttle:way,steer},dt,solids,[],s);const p={...m.pose},at=[x,z,h.toFixed(1),way,steer].join();
    // On the same lock it always comes off; on the best lock it gets as far as
    // the narrowest gap in the yard allows, so it can always shuffle round.
    const back=[steer,-1,0,1].map(lock=>{const b=new ForkliftMotion(p.x,p.z,p.heading);b.pose.fork=p.fork;b.pose.shift=p.shift;for(let j=0;j<120;j++)b.step({...none,throttle:-way,steer:lock},dt,solids,[],s);return Math.hypot(b.pose.x-p.x,b.pose.z-p.z);});
    expect(back[0],at).toBeGreaterThan(.05);expect(Math.max(...back),at).toBeGreaterThan(.3);
   }
   expect(tried).toBe(96);
   results.set([x,z,way].join(),{tried,wedged,ms:performance.now()-started});
  });
  afterAll(()=>{
   const rows=[...results.values()],tried=rows.reduce((n,r)=>n+r.tried,0),wedged=rows.reduce((n,r)=>n+r.wedged,0);
   const ms=rows.reduce((n,r)=>n+r.ms,0),maxMs=Math.max(0,...rows.map(r=>r.ms));
   console.info(`Pit wedge exhaustive: ${rows.length}/12 partitions, ${tried} starts, ${wedged} wedges; summed test-body wall ${ms.toFixed(0)}ms, slowest ${maxMs.toFixed(0)}ms (diagnostic only)`);
   // Selecting one row alone is not an exhaustive run; require this whole suite.
   expect(results.size,'all wedge start/pedal partitions completed').toBe(12);
   expect(tried,'all original start/heading/pedal/steer combinations').toBe(1152);
   expect(wedged).toBeGreaterThan(200);
  });
 });
});
