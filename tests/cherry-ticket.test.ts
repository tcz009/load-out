import {describe,expect,it} from 'vitest';
import {BoomAssist} from '../src/boom/boom-assist';
import {BoomMotion,boomRect} from '../src/boom/boom-motion';
import {ACTS,PERSON,guideSolid,lampById,lampSpot,onPark,seat} from '../src/boom/boom-plan';
import {CHERRY_COURSES,cherryParked,cherrySolids,type CherryCourse} from '../src/plant/cherry-ticket-plan';
import {overlaps} from '../src/plant/forklift-motion';
import {LampHand} from '../src/plant/lamp-focus';
import {STAGES} from '../src/plant/training';
import {Crosser} from '../src/scissor/scissor-plan';
const DT=1/40,still={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0};
const start=(c:CherryCourse)=>{const m=new BoomMotion(c.start);m.face=Math.PI;return {m,hand:new LampHand(lampById(c.shift.lamps[0])),act:0,held:0,done:false,time:0,cuts:0,hits:[] as string[],cross:c.shift.walk?new Crosser(c.shift.walk):null};};
type Run=ReturnType<typeof start>;
/** The crew drive from here for so long, or to the end. */
function crew(c:CherryCourse,r:Run,most=200){
 const s=c.shift,lamp=lampById(s.lamps[0]),solids=[...cherrySolids(c),guideSolid(s.parks[0].guide)],until=r.time+most;let brain=new BoomAssist();const began=r.time;
 while(r.time<until){
  const act=r.done?null:s.acts[r.act],o=brain.next(DT,r.m,{park:r.done?null:s.parks[0],home:c.home,lamp:r.done?null:lamp,hand:r.hand,act,shift:s,solids,crosser:r.cross});if(o.lost)return 'lost '+o.doing+' '+JSON.stringify(r.m.pose);
  r.m.step(DT,o.input,[...solids,...r.cross?[r.cross.solid()]:[]]);if(r.cross){if(o.stay)r.cross.stay(o.stay);if(r.cross.step(DT,(x,z,g)=>overlaps(boomRect(r.m.pose),{x,z,hx:PERSON+g,hz:PERSON+g,yaw:0})))r.cuts++;}
  for(const e of r.m.events)if(e.kind==='bump'||e.kind==='touch')r.hits.push(e.kind+' '+e.id+' '+e.hit.toFixed(2));r.m.events=[];r.time+=DT;
  if(r.done){if(r.m.folded&&r.m.stopped&&cherryParked(c,r.m.pose))return '';continue;}
  if(r.m.folded||!seat(r.m.pose,lamp).ok)continue;let next=false;if(act==='clamp'){r.hand.swing(o.swing.pan,o.swing.tilt);next=r.hand.step(DT,o.hold,s,r.time);}else if(o.hold&&(r.held+=DT)>=ACTS[act!].hold)next=true;
  if(next){r.held=0;if(++r.act>=s.acts.length){r.done=true;brain=new BoomAssist();}}
 }
 return 'out of time after '+(r.time-began).toFixed(0)+' '+JSON.stringify(r.m.pose);
}
describe('cherry picker ticket',()=>{
 for(const stage of STAGES){
  const c=CHERRY_COURSES[stage];
  it(stage+': starts, parks and finishes clear of everything, with the lamp in reach',()=>{
   const solids=[...cherrySolids(c),guideSolid(c.shift.parks[0].guide)];for(const p of [c.start,c.home,c.shift.parks[0]])for(const s of solids)expect(overlaps(boomRect(p),{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0})&&(s.y0??0)<2,s.id+' in '+JSON.stringify(p)).toBe(false);
   expect(onPark(c.shift.parks[0],c.shift.parks[0])).toBe(true);expect(lampSpot(lampById(c.shift.lamps[0])).floor).toBeGreaterThan(3);
  });
  it(stage+': the crew do it cleanly in under two minutes',()=>{const r=start(c);expect(crew(c,r)).toBe('');expect(r.hits).toEqual([]);expect(r.cuts).toBe(0);if(process.env.TELL)process.stderr.write(stage+' '+r.time.toFixed(0)+'\n');expect(r.time).toBeLessThan(120);});
  it(stage+': the crew finish it from wherever the machine has been left',()=>{
   let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
   for(let n=0;n<6;n++){
    const r=start(c),stop=4+rnd()*60;crew(c,r,stop);const solids=[...cherrySolids(c),guideSolid(c.shift.parks[0].guide)];
    for(let k=0;k<3;k++){const i={throttle:rnd()*2-1,steer:rnd()*2-1,lift:rnd()<.3?rnd()*2-1:0,sway:rnd()*2-1,push:rnd()*2-1,reach:0};for(let t=0;t<1.6;t+=DT)r.m.step(DT,i,solids);}
    for(let t=0;t<1;t+=DT)r.m.step(DT,still,solids);r.m.events=[];expect(crew(c,r),'try '+n+' from '+stop.toFixed(0)).toBe('');
   }
  });
 }
});
