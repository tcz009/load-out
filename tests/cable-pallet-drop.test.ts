import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableJob,freshSave,readSave,type JobInput} from '../src/cable/cable-job';
import {ENDS,SITE,STACK,TRUNK} from '../src/cable/cable-plan';
import {PalletDrop} from '../src/cable/pallet-drop';
import {F25,at,overlaps,wrapAngle} from '../src/plant/forklift-motion';
const DT=1/60,gap=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const start=()=>new CableJob({...freshSave(),phase:'push'},true);
/** How far a person's middle is from the machine and what is on it. */
const near=(d:PalletDrop,p:{x:number;z:number})=>Math.min(...d.solids().map(b=>{const l=at({x:0,z:0,heading:-(b.yaw??0)},p.x-b.x,p.z-b.z);return Math.hypot(Math.max(0,Math.abs(l.x)-b.hx),Math.max(0,Math.abs(l.z)-b.hz));}));
describe('Cable Crew: a forklift brings the ramps on a pallet (rule 77)',()=>{
 it('sets it down gently on its spot, backs off without moving it, and leaves by the way out',()=>{
  const d=new PalletDrop();let t=0,down=0,out=0,y=d.pallet.y,fall=0,last={...d.pose},jump=0,turn=0;
  expect(d.pallet.y).toBeGreaterThan(.1);
  while(!d.gone&&t<80){d.step(DT,[]);t+=DT;fall=Math.max(fall,(y-d.pallet.y)/DT);y=d.pallet.y;jump=Math.max(jump,gap(d.pose,last)/DT);turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(d.pose.heading-last.heading),Math.cos(d.pose.heading-last.heading)))/DT);last={...d.pose};if(d.down&&!down){down=t;expect(gap(d.pallet,STACK)).toBeLessThan(.02);expect(y).toBeLessThan(.005);}if(d.out&&!out)out=t;
   for(const b of d.solids())for(const s of SITE){if(s.id==='stack'||s.art==='gate')continue;expect(overlaps({...b,yaw:b.yaw??0},s),'forklift in '+s.id+' at '+t.toFixed(1)).toBe(false);}}
  console.log('pallet down after '+down.toFixed(1)+' s, forklift out after '+out.toFixed(1)+' s, gone after '+t.toFixed(1)+' s; lowered at up to '+fall.toFixed(2)+' m/s');
  expect(down).toBeGreaterThan(1);expect(down).toBeLessThan(8);expect(out).toBeLessThan(26);expect(d.gone).toBe(true);expect(fall).toBeLessThan(.4);expect(jump).toBeLessThanOrEqual(F25.forward+.01);expect(turn).toBeLessThan(1);});
 it('has its forks up a bit whenever it drives away (rule 70)',()=>{const d=new PalletDrop();let low=9;for(let i=0;i<40/DT&&!d.gone;i++){d.step(DT,[]);if(d.down&&d.pose.speed>.6)low=Math.min(low,d.pose.fork);}expect(low).toBeGreaterThan(.2);});
 for(const first of ['ramps','cable'] as const)it('never holds the job up or touches anybody, '+first+' first',()=>{
  const run=(delivery:boolean)=>{const j=new CableJob({...freshSave(),phase:'push'},delivery),a=new CableAssist();let t=0,close=9,held=0;for(;t<300&&j.s.phase!=='result';t+=DT){const o=a.next(DT,j);if(o.press||first==='cable'&&j.s.cable==='trunk'&&j.ready()?.act==='end')j.press();j.step(DT,o.input);if(j.drop){close=Math.min(close,near(j.drop,j.me),near(j.drop,j.mate.walk));if(j.drop.held)held+=DT;}j.events=[];}return {t,close,held,phase:j.s.phase,drop:j.drop};};
  const with_=run(true),without=run(false);console.log(first+' first: '+with_.t.toFixed(1)+' s with the forklift, '+without.t.toFixed(1)+' s without; nearest anybody came '+with_.close.toFixed(2)+' m; it waited '+with_.held.toFixed(1)+' s');
  expect(with_.phase).toBe('result');expect(with_.drop).toBeNull();expect(with_.close).toBeGreaterThan(.24);expect(with_.t-without.t).toBeLessThan(3);},60000);
 it('stops for somebody stood in its way, and goes on when they have moved',()=>{const d=new PalletDrop(),man={x:-3,z:20.4,hx:.25,hz:.25};for(let i=0;i<30/DT;i++)d.step(DT,[man]);expect(near(d,man)).toBeGreaterThan(.5);expect(Math.abs(d.pose.speed)).toBeLessThan(.01);expect(d.held).toBe(true);expect(d.down).toBe(true);for(let i=0;i<40/DT;i++)d.step(DT,[]);expect(d.gone).toBe(true);});
 it('a trunk left in its way: it waits, nothing goes down in front of it, and the job still ends',()=>{
  const j=start(),a=new CableAssist();/* Stood with the trunk where it wants to turn, for half a minute. */const t=j.trunk!;Object.assign(t.pose,{x:1.6,z:19.6,heading:0});for(let i=0;i<30/DT;i++){j.step(DT);for(const b of j.drop!.solids())expect(overlaps({...b,yaw:b.yaw??0},{x:j.pose.x,z:j.pose.z,hx:.33,hz:.62,yaw:j.pose.heading})).toBe(false);}
  expect(j.drop!.down).toBe(true);Object.assign(t.pose,{x:ENDS.stage.x,z:ENDS.stage.z});for(let i=0;i<300/DT&&j.s.phase!=='result';i++){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);if(j.drop&&!j.drop.past)expect(j.s.pieces.some(p=>p.at==='laid'||p.at==='slide')||!!j.line).toBe(false);j.events=[];}expect(j.s.phase,JSON.stringify({mode:j.mode,cable:j.s.cable,p:j.s.pieces.map(p=>p.at+p.slot),me:[j.me.x,j.me.z],mate:[j.mate.walk.x,j.mate.walk.z,j.mate.job],drop:j.drop&&[j.drop.pose.x,j.drop.pose.z,j.drop.pose.heading,j.drop.held,j.drop.input]})).toBe('result');},60000);
 // The trunk down the lane to front of house, past the back of the forklift. Upright and sideways are the same stick here; the browser tests play both.
 const wheel=(hands:'touch'|'keys',delivery:boolean,wait=0,trace=false,from0:{x:number;z:number;heading:number}|null=null,park=false)=>{
  const j=new CableJob({...freshSave(),phase:'push',...from0?{trunk:from0}:{}},delivery),lane=[{x:3.4,z:22},{x:3.2,z:13},{x:1,z:5},...park?[{x:ENDS.foh.x+.3,z:ENDS.foh.z}]:[]];let t=0,still=0,most=0,touch=false,last={...j.pose};
  for(;t<wait;t+=DT)j.step(DT);const from=t;
  for(;t<from+90&&lane.length;t+=DT){const p=j.pose,q=lane[0];if(gap(q,p)<(park&&lane.length===1?1.6:1)){lane.shift();continue;}const off=wrapAngle(Math.atan2(q.x-p.x,q.z-p.z)-p.heading),steer=hands==='keys'?(off<-.12?1:off>.12?-1:0):-Math.max(-1,Math.min(1,off*1.8)),throttle=Math.abs(off)<.7?hands==='keys'?1:.95:hands==='keys'?0:.1;
   j.step(DT,{want:{x:0,z:0},push:{throttle,steer,side:0}} as JobInput);const now=j.pose,d=j.drop;still=gap(now,last)/DT<.02&&Math.abs(wrapAngle(now.heading-last.heading))/DT<.02?still+DT:0;most=Math.max(most,still);last={...now};
   if(d)touch||=d.solids().some(o=>overlaps({...o,yaw:o.yaw??0},{x:now.x,z:now.z,hx:TRUNK.hx,hz:TRUNK.hz,yaw:now.heading}));
   if(trace&&t<40&&Math.round(t/DT)%60===0)console.log('TRACE '+t.toFixed(0)+' s trunk '+now.x.toFixed(2)+','+now.z.toFixed(2)+' turned '+now.heading.toFixed(2)+(still>.2?' STANDING '+still.toFixed(1)+' s':'')+(d?' | forklift '+d.pose.x.toFixed(2)+','+d.pose.z.toFixed(2)+' turned '+d.pose.heading.toFixed(2)+' speed '+d.pose.speed.toFixed(2)+(d.held?' HELD':'')+' boxes '+d.solids().map(b=>b.x.toFixed(2)+','+b.z.toFixed(2)).join(' '):' | forklift gone')+' | me '+j.me.x.toFixed(2)+','+j.me.z.toFixed(2)+' mate '+j.mate.walk.x.toFixed(2)+','+j.mate.walk.z.toFixed(2));}
  return {j,t:t-from,most,touch,home:!lane.length};};
 for(const hands of ['touch','keys'] as const)it('lets the player wheel the trunk to front of house, by '+hands+', whenever they set off',()=>{
  const bare=wheel(hands,false).t,say:string[]=[],all=[0,1,2,3,4,5,6,7,8,9,10,12,14].map(wait=>({wait,...wheel(hands,true,wait,wait===0)}));for(const r of all)say.push(r.wait+' s: '+r.t.toFixed(1)+' (stood '+r.most.toFixed(1)+')');
  console.log('trunk to front of house by '+hands+', '+bare.toFixed(1)+' s without a forklift; with one, setting off after '+say.join(', '));
  for(const r of all){expect(r.home,'set off after '+r.wait+' s').toBe(true);expect(r.touch,'touched, '+r.wait+' s').toBe(false);expect(r.t-bare,'set off after '+r.wait+' s').toBeLessThan(r.wait<3?1:9);}
 },60000);
 it('one of them has the lane at a time: a trunk that turns round and comes back waits for the forklift to be out, not for ever',()=>{
  // From just past the end of the lane, facing back down it: the forklift has been let go, and then they come after all.
  const up={x:3.4,z:27.1,heading:Math.PI},bare=wheel('touch',false,0,false,up);let stood=0;for(const wait of [0,1,2,3,4,5,6,7,8]){const r=wheel('touch',true,wait,false,up);stood=Math.max(stood,r.most);console.log('changed their mind, '+wait+' s: '+r.t.toFixed(1)+' s, '+bare.t.toFixed(1)+' s without; stood '+r.most.toFixed(1)+' s');expect(r.home,wait+' s').toBe(true);expect(r.touch,wait+' s').toBe(false);expect(r.most,wait+' s').toBeLessThan(8);}
  expect(stood,'nobody had to wait, so this proves nothing').toBeGreaterThan(.3);
 },60000);
 for(const speed of [1,2,3,4])it('from front of house the crew finish the job alone at '+speed+' times',()=>{
  const {j}=wheel('touch',true,0,false,null,true),a=new CableAssist();for(let i=0;i<600&&j.s.phase==='push';i++){j.step(DT);if(i>60&&i%30===0)j.press();}expect(j.s.phase).toBe('work');expect(j.s.start).toBe('foh');
  const dt=DT*speed;let t=0;for(;t<200&&j.s.phase!=='result';t+=dt){const o=a.next(dt,j);if(o.press)j.press();j.step(dt,o.input);j.events=[];}console.log('crew alone from front of house at '+speed+' times: '+t.toFixed(0)+' s');expect(j.s.phase).toBe('result');expect(j.drop).toBeNull();
 },60000);
 it('a save opened again has the pallet down and no forklift',()=>{const j=start();for(let i=0;i<60;i++)j.step(DT);const k=new CableJob(readSave(JSON.stringify(j.s)));expect(k.drop).toBeNull();expect(k.source()).not.toBeNull();});
});
