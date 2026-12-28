import {describe,expect,it} from 'vitest';
import {ChairHand} from '../src/chairs/chair-assist';
import {ChairJob,hallSolids,newHall,type Event} from '../src/chairs/chair-job';
import {SETTINGS,SHIFTS,score,type Settings,type Shift} from '../src/chairs/chair-plan';
import {pedestrianClear,pedestrianSegmentClear} from '../src/render/pedestrian-nav';

/** Works a whole shift with the stick and the button, watching every stride. */
function play(shift:Shift,o:Settings=SETTINGS,limit=1500){
 const j=new ChairJob(newHall(shift,o),o),hand=new ChairHand(),events:Event[]=[],marks:Record<string,number>={};let t=0,through=0,lost=false;
 while(!j.done&&t<limit){
  const before=[j.h.me,...j.h.crew].map(p=>({x:p.x,z:p.z})),pushed=j.h.push,held=j.hands.length,pre=hallSolids(j.h,shift,o);
  const input=hand.next(1/40,j);j.step(1/40,input);t+=1/40;events.push(...j.events);for(const e of j.events)if(e.kind==='stage'||e.kind==='done')marks[e.id??'done']=Math.round(t);j.events=[];
  // Where everybody is must be clear floor, and so must the way they took.
  const solids=hallSolids(j.h,shift,o,j.h.push);[j.h.me,...j.h.crew].forEach((p,i)=>{if(!pedestrianClear(p,i?hallSolids(j.h,shift,o):solids,.265))through++;else if(!(i===0&&(pushed||j.h.push))&&!pedestrianSegmentClear(before[i],p,pre,.265))through++;});void held;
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
});
