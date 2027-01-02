import {describe,expect,it} from 'vitest';
import {BOOM,BoomMotion,CLEAR,DOWN,TOP,basketOf,knuckles,partsOf,solve,type BoomInput} from '../src/boom/boom-motion';
import {depths} from '../src/plant/platform-lift';
import {overlaps,type Solid} from '../src/plant/forklift-motion';
import {LampHand,aimAt,found,landing,miss} from '../src/plant/lamp-focus';
import {ACTS,BAY,LAMPS,PERSON,SHIFTS,STAGE,TRUSSES,beginShift,emptyTally,freshSave,gently,guideSolid,inBay,lampById,parked,readSave,score,seat,signalFor,solidsOf,unlocked} from '../src/boom/boom-plan';
import {BoomAssist,boomFor,findWayNow} from '../src/boom/boom-assist';
import {boomRect} from '../src/boom/boom-motion';
import {followHints} from './roof-hints';
import {Crosser,WALK} from '../src/scissor/scissor-plan';
const go=(m:BoomMotion,s:number,i:Partial<BoomInput>,solids:readonly Solid[]=[],each?:()=>void)=>{for(let t=0;t<s;t+=1/60){m.step(1/60,{throttle:0,steer:0,lift:0,sway:0,push:0,reach:0,...i},solids);each?.();}};
const kinds=(m:BoomMotion)=>m.events.map(e=>e.kind);
describe('cherry picker motion',()=>{
 it('drives in proportion with the boom folded, steers right with the stick right, and stops',()=>{const m=new BoomMotion({x:0,z:0,heading:0});go(m,4,{throttle:1});expect(m.pose.speed).toBeCloseTo(BOOM.forward,1);expect(m.pose.z).toBeGreaterThan(4);go(m,3,{throttle:.4});expect(m.pose.speed).toBeCloseTo(BOOM.forward*.4,1);go(m,2,{throttle:.4,steer:1});expect(m.pose.heading).toBeLessThan(-.2);go(m,2,{});expect(m.stopped).toBe(true);});
 it('will not drive while the boom is up, and starts again only after the stick is let go',()=>{const m=new BoomMotion({x:0,z:0,heading:0});go(m,3,{lift:1});expect(m.folded).toBe(false);const z=m.pose.z;go(m,2,{throttle:1,steer:1});expect(m.pose.z).toBe(z);expect(m.pose.speed).toBe(0);go(m,9,{lift:-1,throttle:1});expect(m.folded).toBe(true);expect(kinds(m)).toContain('landed');expect(m.pose.z).toBe(z);go(m,1,{throttle:1});expect(m.pose.z).toBe(z);go(m,.1,{});go(m,2,{throttle:1});expect(m.pose.z).toBeGreaterThan(z+.5);});
 it('waits for the wheels to stop before the boom moves',()=>{const m=new BoomMotion({x:0,z:0,heading:0});go(m,2,{throttle:1});m.step(1/60,{throttle:1,steer:0,lift:1,sway:0,push:0,reach:0},[]);expect(m.pose.raise).toBe(0);go(m,4,{lift:1});expect(m.pose.raise).toBeGreaterThan(.1);});
 it('raises higher all the way, without a jump, and stops at the top',()=>{let y=-1;for(let u=0;u<=1;u+=.01){const p=knuckles(u,0).pin.y;expect(p).toBeGreaterThan(y);y=p;}const m=new BoomMotion({x:0,z:0,heading:0});let was=m.basket.floor,most=0;go(m,20,{lift:1},[],()=>{const f=m.basket.floor;most=Math.max(most,Math.abs(f-was)*60);was=f;});expect(most).toBeLessThan(1);expect(m.pose.raise).toBe(1);expect(kinds(m)).toContain('top');expect(DOWN).toBeLessThan(1.25);expect(TOP).toBeGreaterThan(7);});
 it('keeps the basket level and square to the work however the turntable is turned',()=>{const m=new BoomMotion({x:0,z:0,heading:Math.PI});go(m,7,{lift:1});go(m,5,{sway:1});const b=basketOf(m.pose);expect(m.pose.slew).not.toBeCloseTo(0,1);expect(Math.cos(b.heading-Math.PI)).toBeGreaterThan(.999);});
 it('moves the basket level the way the stick points, wherever the boom lies',()=>{for(const heading of [Math.PI,-Math.PI/2,Math.PI/2]){const m=new BoomMotion({x:0,z:0,heading});go(m,6,{lift:1});
   // Side-on, bring the boom round towards the stage first.
   if(heading!==Math.PI)m.pose.slew=Math.PI-heading;go(m,3,{});const a=m.basket;go(m,1.5,{push:1});const b=m.basket;expect(b.z).toBeLessThan(a.z-.3);expect(Math.abs(b.x-a.x)).toBeLessThan(.12);expect(Math.abs(b.floor-a.floor)).toBeLessThan(.06);go(m,1,{});const c=m.basket;go(m,1.5,{sway:1});const d=m.basket;expect(d.x).toBeGreaterThan(c.x+.3);expect(Math.abs(d.floor-c.floor)).toBeLessThan(.06);}});
 it('slows to a stop at full outreach, says so once, and always comes back in',()=>{const m=new BoomMotion({x:0,z:0,heading:0});go(m,4,{lift:1});let last=0,jerk=0;go(m,14,{reach:1},[],()=>{const r=basketOf(m.pose).r;jerk=Math.max(jerk,last-r);last=r;});expect(basketOf(m.pose).r).toBeLessThanOrEqual(BOOM.limit+1e-6);expect(basketOf(m.pose).r).toBeGreaterThan(BOOM.limit-.1);expect(jerk).toBeLessThan(.002);expect(kinds(m).filter(k=>k==='limit')).toHaveLength(1);const r=basketOf(m.pose).r;go(m,3,{lift:-1});expect(basketOf(m.pose).r).toBeLessThanOrEqual(BOOM.limit+1e-6);go(m,3,{reach:-1});expect(basketOf(m.pose).r).toBeLessThan(r-.8);});
 it('folds down only when it is slid in and round to the front',()=>{const m=new BoomMotion({x:0,z:0,heading:Math.PI});go(m,5,{lift:1});go(m,4,{sway:1});go(m,1,{});expect(Math.abs(m.pose.slew)).toBeGreaterThan(.35);go(m,14,{lift:-1});expect(m.folded).toBe(false);expect(m.pose.raise).toBeCloseTo(CLEAR,2);expect(kinds(m)).toContain('centre');for(let i=0;i<60*20&&Math.abs(m.pose.slew)>.2;i++)m.step(1/60,{throttle:0,steer:0,lift:0,sway:-.6,push:0,reach:0},[]);go(m,8,{lift:-1});expect(m.folded).toBe(true);
  const n=new BoomMotion({x:0,z:0,heading:0});go(n,5,{lift:1});go(n,3,{reach:1});expect(n.pose.reach).toBeGreaterThan(1);go(n,16,{lift:-1});expect(n.folded).toBe(true);expect(n.pose.reach).toBe(0);});
 it('swings a tail behind it that can catch something at the side',()=>{const wall:Solid[]=[{id:'cabin',x:2.05,z:0,hx:.6,hz:3}],m=new BoomMotion({x:0,z:0,heading:0});expect(depths(partsOf(m.pose),wall).size).toBe(0);go(m,5,{lift:1},wall);m.face=Math.PI/2;m.pose.slew=-.3;go(m,8,{push:-.9},wall);const touched=m.events.find(e=>e.kind==='touch');expect(touched?.id).toBe('cabin');expect(depths(partsOf(m.pose),wall).size).toBe(0);});
 it('stops the basket under steel and beside a cable, counts one touch, and backs away',()=>{const truss:Solid[]=[{id:'truss',x:0,z:3,hx:6,hz:1.5,y0:5,y1:6}],m=new BoomMotion({x:0,z:0,heading:0});go(m,14,{lift:1},truss);expect(m.basket.floor+BOOM.basket.head).toBeLessThanOrEqual(5.001);expect(m.events.filter(e=>e.kind==='touch')).toHaveLength(1);go(m,2,{lift:-1},truss);expect(m.basket.floor).toBeLessThan(2.6);});
 it('passes over low things with the basket up',()=>{const box:Solid[]=[{id:'sub',x:0,z:4.2,hx:2,hz:.5,y1:1.7}],m=new BoomMotion({x:0,z:0,heading:0});go(m,6,{lift:1},box);go(m,5,{reach:1},box);expect(m.events.filter(e=>e.kind==='touch')).toEqual([]);expect(m.basket.z).toBeGreaterThan(4);});
 it('works out the boom for a place and comes back to it',()=>{for(const [r,y] of [[3.4,4.8],[4.6,4.7],[5.3,4.8],[3,3]]){const s=solve(r,y)!;expect(s,r+','+y).not.toBeNull();const p=knuckles(s.raise,s.reach).pin;expect(p.r).toBeCloseTo(r,2);expect(p.y).toBeCloseTo(y,2);}expect(solve(9,4)).toBeNull();expect(solve(3,12)).toBeNull();});
 it('puts itself back exactly',()=>{const m=new BoomMotion({x:1,z:2,heading:.4});go(m,1,{throttle:1,steer:.5});go(m,2,{});go(m,5,{lift:1});go(m,1,{});const s=JSON.parse(JSON.stringify(m.save())),n=new BoomMotion({x:0,z:0,heading:0});n.restore(s);expect(n.pose).toEqual({...m.pose,speed:0,round:0,out:0,rise:0,slide:0});});
});

describe('roof lamps plan',()=>{
 it('gives every park room to stand and every lamp a place the boom can reach',()=>{for(const s of SHIFTS){const solids=solidsOf(s);expect(new BoomMotion(BAY).clear(solids,.1),'bay '+s.id).toBe(true);s.parks.forEach((k,i)=>expect(new BoomMotion(k).clear([...solids,guideSolid(k.guide)],.08),s.id+' park '+i).toBe(true));s.lamps.forEach((id,i)=>{const l=lampById(id),k=s.parks[s.from[i]];for(const [dx,dz] of [[0,0],[.3,.3],[-.3,-.3],[.3,-.3],[-.3,.3]])expect(boomFor({x:k.x+dx,z:k.z+dz,heading:k.heading},l),'lamp '+id+' from '+dx+','+dz).not.toBeNull();const a=boomFor(k,l)!,m=new BoomMotion(k);Object.assign(m.pose,{slew:a.slew,raise:a.raise,reach:a.reach,turn:Math.atan2(Math.sin(Math.PI-k.heading-a.slew),Math.cos(Math.PI-k.heading-a.slew))});expect(seat(m.pose,l).ok).toBe(true);expect([...depths(partsOf(m.pose),solids).keys()],'lamp '+id).toEqual([]);});}});
 it('lets nothing on the ground stand inside anything else',()=>{for(const s of SHIFTS){const f=[...solidsOf(s),...s.parks.map(k=>guideSolid(k.guide))].filter(q=>!q.y0&&!q.id.startsWith('fence'));for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(!(f[i].id.startsWith('barrier')&&f[j].id.startsWith('barrier')))expect(overlaps({...f[i],yaw:f[i].yaw??0},{...f[j],yaw:f[j].yaw??0}),s.id+' '+f[i].id+' '+f[j].id).toBe(false);}});
 it('keeps the walkway clear of everything but the machine',()=>{for(const s of SHIFTS)if(s.walk){const c=new Crosser(s.walk);for(let u=0;u<=c.length;u+=.25){c.u=u;for(const q of [...solidsOf(s),...s.parks.map(k=>guideSolid(k.guide))])if(!q.y0)expect(overlaps({x:c.x,z:c.z,hx:.45,hz:.45,yaw:0},{...q,yaw:q.yaw??0}),s.id+' '+q.id).toBe(false);}}});
 it('sends every beam to a mark on the stage, under the trusses in front of it',()=>{for(const l of LAMPS){expect(miss(l,aimAt(l))).toBeLessThan(1e-9);expect(miss(l,found(l)),'lamp '+l.id).toBeGreaterThan(1);const p=landing(l,found(l));expect(p.z,'lamp '+l.id).toBeGreaterThan(STAGE.z0-1.5);for(const t of Object.values(TRUSSES))if(t.z<l.z-.6&&t.z>l.mark.z){const u=(l.z-t.z)/(l.z-l.mark.z);expect(l.y+(STAGE.y-l.y)*u).toBeLessThan(t.bottom);}}});
 it('the banksman waves the machine in and holds it at the mark',()=>{const k=SHIFTS[0].parks[0];expect(signalFor(BAY,k)).toBe('on');expect(signalFor(k,k)).toBe('stop');expect(signalFor({...k,z:k.z-1.5},k)).toBe('back');expect(signalFor({...k,x:k.x+1.4,z:k.z+2},k)).toBe('left');expect(signalFor({...k,x:k.x-1.4,z:k.z+2},k)).toBe('right');const s=SHIFTS[1].parks[0];expect(signalFor({x:s.x,z:s.z,heading:s.heading+Math.PI},s)).toBe('stop');});
 it('scores accuracy, touches, giving way and the clock',()=>{const s=SHIFTS[2];expect(score(s,[.1,.12],emptyTally())).toMatchObject({total:100,stars:3,lines:[]});const bad=score(s,[.4,.5],{bumps:3,touches:2,cuts:2,time:s.doors!+20});expect(bad.stars).toBe(1);expect(bad.lines).toHaveLength(6);expect(score(s,[.1,.1],{...emptyTally(),time:s.doors!+1}).stars).toBeLessThan(3);expect(score(SHIFTS[0],[.1,.1],{...emptyTally(),time:9999}).stars).toBe(3);});
});
describe('roof lamps save',()=>{
 it('opens shifts in order and keeps finished lamps',()=>{const s=freshSave();expect([1,2,3].map(n=>unlocked(s,n))).toEqual([true,false,false]);s.stars=[2,0,0];expect(unlocked(s,2)).toBe(true);s.aims={1:{pan:0,tilt:.5},3:{pan:0,tilt:.5}};expect(Object.keys(beginShift(s,2).aims)).toEqual(['1']);});
 it('reads back what it wrote and starts afresh on nonsense',()=>{const s={...freshSave(),phase:'work' as const,done:1,act:1,misses:[.1],aims:{1:{pan:.1,tilt:.8},2:{pan:.1,tilt:.8}}};expect(readSave(JSON.stringify(s))).toEqual(s);for(const t of [null,'','{','{}','[]',JSON.stringify({...s,done:2,misses:[1,1]}),JSON.stringify({...s,aims:{}}),JSON.stringify({...s,act:7}),JSON.stringify({...s,pose:{...parked(),x:500}})])expect(readSave(t)).toMatchObject({shift:1,done:0,phase:'brief'});
  // Tight but with no aim kept: it is clamped again. A locked shift stays locked, and stars survive a broken save.
  expect(readSave(JSON.stringify({...s,aims:{1:{pan:.1,tilt:.8}}})).act).toBe(0);expect(readSave(JSON.stringify({...s,shift:3})).shift).toBe(1);expect(readSave(JSON.stringify({...s,stars:[3,1,0],done:9})).stars).toEqual([3,1,0]);});
});
describe('crew does it with the cherry picker',()=>{
 for(const s of SHIFTS)it('finishes shift '+s.id+' by the same controls, clean',()=>{
  const m=new BoomMotion(BAY),c=s.walk?new Crosser(s.walk):null,misses:number[]=[],bad:string[]=[],times:string[]=[];let time=0,cuts=0;
  for(let n=0;n<=s.lamps.length;n++){
   const lamp=n<s.lamps.length?lampById(s.lamps[n]):null,park=lamp?s.parks[s.from[n]]:null,solids=[...solidsOf(s),guideSolid((park??s.parks[s.parks.length-1]).guide)],hand=lamp?new LampHand(lamp):null,a=new BoomAssist();let act=0,held=0,done=false;const began=time;
   for(let i=0;i<40*200&&!done;i++){const dt=1/40,o=a.next(dt,m,{park,lamp,hand,act:lamp?s.acts[act]:null,shift:s,solids,crosser:c});expect(o.lost,'lost on lamp '+lamp?.id+' '+JSON.stringify(m.pose)).toBe(false);m.step(dt,o.input,[...solids,...c?[c.solid()]:[]]);
    if(c&&o.stay)c.stay(o.stay);if(c&&c.step(dt,(x,z,g)=>overlaps(boomRect(m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0})))cuts++;
    for(const e of m.events)if(!['landed','top'].includes(e.kind))bad.push(e.kind+' '+e.id+' lamp '+lamp?.id);m.events=[];time+=dt;
    if(!lamp){done=m.folded&&m.stopped&&inBay(m.pose);continue;}
    if(!seat(m.pose,lamp).ok)continue;if(s.acts[act]==='clamp'){hand!.swing(o.swing.pan,o.swing.tilt);if(hand!.step(dt,o.hold,s,time)){act++;misses.push(hand!.miss);}}else if(o.hold&&(held+=dt)>=ACTS[s.acts[act]].hold){held=0;if(++act>=s.acts.length)done=true;}}
   times.push((lamp?.id??'home')+' '+(time-began).toFixed(0)+'s');expect(done,'finished '+lamp?.id+' at '+JSON.stringify(m.pose)+' '+bad.join()).toBe(true);}
  console.log(s.id,times.join(', '),'total',time.toFixed(0));expect(bad).toEqual([]);expect(cuts).toBe(0);expect(score(s,misses,{...emptyTally(),cuts,time}),times.join()).toMatchObject({stars:3});
 });
 it('knows when there is no way through',()=>{const s:Solid[]=[{id:'a',x:0,z:6,hx:9,hz:.3},{id:'b',x:0,z:-6,hx:9,hz:.3},{id:'c',x:6,z:0,hx:.3,hz:9},{id:'d',x:-6,z:0,hx:.3,hz:9}];expect(findWayNow({x:0,z:14,heading:0},{x:0,z:0,heading:0},s)).toBeNull();});
});
describe('nose against the barrier stack on the way to lamp one',()=>{
 const shift=SHIFTS[0],park=shift.parks[shift.from[0]],lamp=lampById(1),solids=[...solidsOf(shift),guideSolid(park.guide)];
 // Where a slow test player, and a push on full lock, really came to a stop against it.
 it.each([[10.355,11.019,-2.706],[9.839,12.028,-2.953],[9.822,11.871,-2.96],[10.316,9.645,-2.706]])('the crew roll clear and carry on from %f, %f',(x,z,heading)=>{
  const m=new BoomMotion(BAY),a=new BoomAssist();Object.assign(m.pose,{x,z,heading});let t=0,lost=false,bumps=0;
  for(;t<75&&m.folded&&!lost;t+=1/40){const o=a.next(1/40,m,{park,lamp,hand:new LampHand(lamp,aimAt(lamp)),act:null,shift,solids,crosser:null});lost=o.lost;m.step(1/40,o.input,solids);for(const e of m.events.splice(0))if(e.kind==='bump')bumps++;}
  expect(lost).toBe(false);expect(m.folded,'up at the lamp within 75 s, was at '+m.pose.x.toFixed(2)+', '+m.pose.z.toFixed(2)).toBe(false);expect(bumps).toBe(0);
 });
});
describe('head up against lamp one, too far in',()=>{
 const shift=SHIFTS[0],park=shift.parks[0],lamp=lampById(1),solids=[...solidsOf(shift),guideSolid(park.guide)];
 // Where the test player jammed in Chromium: x, z, heading, steer, slew, raise, reach.
 const jams=[[2.081,2.932,-3.035,.405,.217,.436,1.006],[2.008,3.014,-3.015,.498,.17,.437,.985],[2.091,2.923,-3.065,.403,.25,.436,.999],[2.084,2.942,-3.044,.4,.226,.435,1.013]];
 const under=(q:number[])=>{const m=new BoomMotion(BAY),[x,z,heading,steer,slew,raise,reach]=q;Object.assign(m.pose,{x,z,heading,steer,slew,raise,reach,turn:Math.PI-heading-slew-2*Math.PI});return m;};
 it.each(jams)('LOWER always brings it down, and the stick back frees it with LIFT held, from %f, %f',(...q)=>{
  const a=under(q);go(a,2,{lift:-1},solids);expect(a.basket.floor).toBeLessThan(3.6);
  for(const k of [1,.3,.12]){const b=under(q),z=b.basket.z;go(b,3,{push:-k,lift:k},solids);expect(b.basket.z,'stick and lift at '+k).toBeGreaterThan(z+.2*k);expect(b.basket.floor).toBeGreaterThan(4.3);}
 });
 it.each(jams)('the crew get the basket to the lamp from %f, %f',(...q)=>{
  for(const rough of [1,2.5]){const m=under(q),a=new BoomAssist(rough);let t=0;for(;t<20&&!seat(m.pose,lamp).ok;t+=1/40)m.step(1/40,a.next(1/40,m,{park,lamp,hand:new LampHand(lamp,aimAt(lamp)),act:null,shift,solids,crosser:null}).input,solids);expect(seat(m.pose,lamp).ok,'rough '+rough).toBe(true);}
 });
});
/** The walker as they are `f` of the way through one round: there, a wait, back, a wait. */
const midway=(walk:NonNullable<typeof SHIFTS[number]['walk']>,f:number)=>{const c=new Crosser(walk),go=c.length/WALK,all=2*(go+walk.wait);let t=f*all;c.wait=0;if(t<go)c.u=t*WALK;else if((t-=go)<walk.wait){c.u=c.length;c.dir=-1;c.wait=walk.wait-t;}else if((t-=walk.wait)<go){c.u=c.length-t*WALK;c.dir=-1;}else c.wait=go+walk.wait-t;return c;};
/** Anybody who stands longer than this looks as if the job has stopped, in seconds. */
const STAND=4;
for(const s of SHIFTS)it('the crew never stand about in shift '+s.id+', whenever the crew member starts to cross, and never cut them up',()=>{
 const long:string[]=[];for(const f of s.walk?[0,.05,.12,.25,.37,.5,.62,.75,.87]:[0]){const c=s.walk?midway(s.walk,f):null,m=new BoomMotion(BAY);let time=0,still=0,most=0,where='',cuts=0;
  for(let n=0;n<=s.lamps.length;n++){const lamp=n<s.lamps.length?lampById(s.lamps[n]):null,park=lamp?s.parks[s.from[n]]:null,solids=[...solidsOf(s),guideSolid((park??s.parks[s.parks.length-1]).guide)],hand=lamp?new LampHand(lamp):null,a=new BoomAssist();let act=0,held=0,done=false;
   for(let i=0;i<40*200&&!done;i++){const dt=1/40,t={park,lamp,hand,act:lamp?s.acts[act]:null,shift:s,solids,crosser:c};let o=a.next(dt,m,t);for(let k=0;k<4000&&o.thinking;k++)o=a.next(0,m,t);if(o.stay)c?.stay(o.stay);m.step(dt,o.input,[...solids,...c?[c.solid()]:[]]);m.events=[];if(c?.step(dt,(x,z,g)=>overlaps(boomRect(m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0})))cuts++;time+=dt;
    still=m.still&&m.stopped&&o.doing!=='lamp'?still+dt:0;if(still>most){most=still;where='at '+time.toFixed(0)+' s, '+(lamp?'to lamp '+lamp.id:'to the bay');}
    if(hand){hand.swing(o.swing.pan,o.swing.tilt);const k=s.acts[act];if(k==='clamp'){if(hand.step(dt,o.hold,s,time))act++;}else{hand.step(dt,false,s,time);held=o.hold?held+dt/ACTS[k].hold:0;if(held>=1){held=0;act++;}}done=act>=s.acts.length;}else done=m.folded&&m.stopped&&inBay(m.pose);}
   if(!done)long.push(f+' never done with '+n);}
  if(most>STAND||cuts)long.push(f+': '+most.toFixed(1)+' s '+where+', '+cuts+' cut up');}
 expect(long).toEqual([]);
});
/** The crew once shuffled in and out of the bay for twelve seconds: five runs to get home, a metre at a time. */
it('the crew put the machine away, and on every mark, in one run with one correction at the most',()=>{
 const bad:string[]=[];for(const s of SHIFTS)for(const f of s.walk?[0,.25,.5,.75]:[0]){const c=s.walk?midway(s.walk,f):null,m=new BoomMotion(BAY);
  for(let n=0;n<=s.lamps.length;n++){const lamp=n<s.lamps.length?lampById(s.lamps[n]):null,park=lamp?s.parks[s.from[n]]:null,solids=[...solidsOf(s),guideSolid((park??s.parks[s.parks.length-1]).guide)],a=new BoomAssist();let done=false,way=0,turns=0,driven=0,time=0;
   for(let i=0;i<40*120&&!done;i++){const dt=1/40,t={park,lamp,hand:null,act:null,shift:s,solids,crosser:c};let o=a.next(dt,m,t);for(let k=0;k<4000&&o.thinking;k++)o=a.next(0,m,t);if(o.stay)c?.stay(o.stay);m.step(dt,o.input,[...solids,...c?[c.solid()]:[]]);m.events=[];c?.step(dt,()=>false);
    const v=m.pose.speed;if(Math.abs(v)>.03){if(way&&Math.sign(v)!==way)turns++;way=Math.sign(v);}if(m.folded&&!lamp){time+=dt;driven+=Math.abs(v)*dt;}done=lamp?o.doing==='lamp':m.folded&&m.stopped&&inBay(m.pose);}
   if(!done||turns>1||!lamp&&time>driven/1.3*1.35+10)bad.push('shift '+s.id+' from '+f+', '+(lamp?'to lamp '+lamp.id:'home')+': '+turns+' changes of direction, '+driven.toFixed(0)+' m in '+time.toFixed(0)+' s'+(done?'':', never there'));}}
 expect(bad).toEqual([]);
});
/** The browser player reads the machine off the page, to the millimetre. It once stopped 29.9 mm short, took that for in reach, and waited while the job waited for it. */
it('hands that read a rounded position never let go before the job itself says it is in reach',()=>{
 const stuck:string[]=[];for(const s of SHIFTS)for(const [n,id] of s.lamps.entries())for(const lag of [.1,.3]){const l=lampById(id),park=s.parks[s.from[n]],solids=[...solidsOf(s),guideSolid(park.guide)],m=new BoomMotion(park),seen=new BoomMotion(park),a=new BoomAssist(2.5);let free=0;
  for(let i=0;i<60/lag&&!seat(m.pose,l).ok;i++){Object.assign(seen.pose,m.pose);for(const k of ['x','z','heading','speed','steer','slew','raise','reach','turn'] as const)seen.pose[k]=Math.round(m.pose[k]*1000)/1000;const o=a.next(lag,seen,{park,lamp:l,hand:null,act:null,shift:s,solids,crosser:null}).input,e=Math.max(.12,Math.min(1,.15/lag)),input={...o,sway:o.sway*e,push:o.push*e,lift:o.lift*e};const idle=[input.throttle,input.steer,input.lift,input.sway,input.push,input.reach].every(v=>Math.abs(v)<.02)&&m.still;free=idle?free+1:0;for(let t=0;t<lag-1e-6;t+=1/60)m.step(1/60,gently(input,seat(m.pose,l)),solids);if(free>20)break;}
  if(!seat(m.pose,l).ok)stuck.push([s.id,id,lag,JSON.stringify(seat(m.pose,l))].join(' '));
 }
 expect(stuck).toEqual([]);
 // Right on the edge: in, to somebody who reads it off the page, but not to go by.
 const s=SHIFTS[0],l=lampById(1),park=s.parks[s.from[0]],to=boomFor(park,{...l,z:l.z+.0298})!,m=new BoomMotion(park);Object.assign(m.pose,{slew:to.slew,raise:to.raise,reach:to.reach,turn:Math.PI-park.heading-to.slew});expect(seat(m.pose,l).ok).toBe(true);
 const moves=(o:BoomInput)=>[o.throttle,o.steer,o.lift,o.sway,o.push,o.reach].some(v=>Math.abs(v)>.02),a=new BoomAssist(2.5);let on=false;for(let i=0;i<400&&!on;i++)on=moves(a.next(1/40,m,{park,lamp:l,hand:null,act:null,shift:s,solids:[],crosser:null}).input);expect(on).toBe(true);
});
describe('saves made when the basket still worked lower and further off',()=>{
 // Anywhere that counted as at the lamp then: 55 cm off it, give or take, and 1.30 to 1.86 m under it.
 for(const shift of SHIFTS)it('shift '+shift.id+' loads at every step, says what to do and carries on',()=>{
  const said=new Set<string>();let tried=0;
  for(const [n,id] of shift.lamps.entries()){const l=lampById(id),k=shift.parks[shift.from[n]],solids=[...solidsOf(shift),guideSolid(k.guide)];
   for(const act of shift.acts.keys())for(const [x,z,under] of [[0,0,1.55],[0,-.28,1.86],[.42,0,1.8],[-.42,-.28,1.5],[.2,.1,1.7]]){
    const to=boomFor(k,{...l,x:l.x+x,z:l.z-.02-z,y:l.y-under+1.4});if(!to)continue;const pose={...parked(),x:k.x,z:k.z,heading:k.heading,slew:to.slew,raise:to.raise,reach:to.reach,turn:Math.PI-k.heading-to.slew};pose.turn=Math.atan2(Math.sin(pose.turn),Math.cos(pose.turn));
    if(depths(partsOf({...new BoomMotion(k).pose,...pose}),solids).size)continue;tried++;
    const aims=Object.fromEntries(shift.lamps.slice(0,n+1).map(i=>[i,aimAt(lampById(i))])),old={...freshSave(),shift:shift.id,phase:'work' as const,done:n,act,misses:shift.lamps.slice(0,n).map(()=>.1),aims,pose,stars:[2,2,0]};
    const s=readSave(JSON.stringify(old)),why=[id,act,x,z,under].join(' ');expect({done:s.done,act:s.act,phase:s.phase},why).toEqual({done:n,act,phase:'work'});
    const m=new BoomMotion(BAY);m.restore(s);m.face=Math.PI;expect(m.basket.floor,why).toBeCloseTo(l.y-under,1);
    const h=followHints(m,l,solids,40);expect(h.there,why+': '+h.words.join(' / ')).toBe(true);if(h.first)said.add(h.first);
    const c=new BoomMotion(BAY),a=new BoomAssist();c.restore(s);c.face=Math.PI;let t=0;for(;t<40&&!seat(c.pose,l).ok;t+=1/40)c.step(1/40,a.next(1/40,c,{park:k,lamp:l,hand:new LampHand(l,aimAt(l)),act:null,shift,solids,crosser:null}).input,solids);expect(seat(c.pose,l).ok,'crew '+why).toBe(true);}}
  console.log('old saves, shift',shift.id,tried,[...said]);expect(tried).toBeGreaterThan(8);expect([...said]).toContain('Up a bit more, until the lamp is in reach.');
 });
});
