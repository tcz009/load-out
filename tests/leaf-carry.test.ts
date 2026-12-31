import {describe,expect,it} from 'vitest';
import {AT_THE_EDGE,byTheRim,PairCarry,roomInFront,type Held} from '../src/barrier/pair-carry';
import {LOGISTICS_JOBS,logisticsWidth,slotYaw,isSeparateGate} from '../src/barrier/logistics-plan';
import {RAISING} from '../src/barrier/arena-holds';
import {SITE_WALK} from '../src/render/pedestrian-actors';
/** Off the stack, to its bay and up by its rail; and the whole of it back again. People walk, nothing waits for them in the air. */
const LOW=['B1','B3','B4','C3'],/* the festival's second run stands close to the mixing platform, and C3 is walled in: those are put down as in the arena */DT=1/30,bays=['festival-drawing-pit','surge-stillage'].flatMap(id=>{const job=LOGISTICS_JOBS.find(j=>j.id===id)!;return job.slots.filter(s=>!isSeparateGate(job,s.kind)&&(id[0]==='s'||!LOW.includes(s.id))).map(s=>[id.split('-')[0]+' '+s.id,s] as const);}),stock:Held={x:-3.8,z:1.6,yaw:Math.PI,y:.45,reach:AT_THE_EDGE,opens:false};
function run(from:Held,to:Held,width:number,people:{x:number;z:number}[]){
 const c=new PairCarry(from,to,width,people,[],byTheRim(width,.3)),seen:string[]=[],moving={open:0,late:0,loose:0,time:0,quick:0};let t=0;
 for(;t<90&&!c.done;t+=DT){
  const there=people.map((p,i)=>{const at=c.place(i),dx=at.x-p.x,dz=at.z-p.z,d=Math.hypot(dx,dz),go=Math.min(d,SITE_WALK*1.08*DT);if(d>1e-9){p.x+=dx/d*go;p.z+=dz/d*go;}return d-go<.09;});
  const was=c.open;c.step(DT,there[0]&&there[1]);if(seen.at(-1)!==c.stage)seen.push(c.stage);
  if(c.open!==was){moving.time+=DT;moving.open=Math.max(moving.open,Math.abs(c.open-was)/DT);if(!c.gripped)moving.loose++;people.forEach((p,i)=>{const at=c.place(i);moving.late=Math.max(moving.late,Math.hypot(at.x-p.x,at.z-p.z));});}
 }
 return {c,seen,moving,t};
}
describe('a section stood up by two people',()=>{
 it.each(bays)('%s there and back',(_,s)=>{
  const w=logisticsWidth(s.kind),home:Held={x:s.x,z:s.z,yaw:slotYaw(s),y:0,reach:AT_THE_EDGE,opens:true},waiting=()=>[{x:-2,z:2.1},{x:-1.1,z:2.1}],there=run(stock,home,w,waiting());
  expect(there.seen).toEqual(['Approach','Take hold','Lift together','Carry together','Set down','Unfold section']);const back=run(home,stock,w,waiting());
  expect(back.seen).toEqual(['Approach','Take hold','Fold down','Lift together','Carry together','Set down']);
  for(const {c,moving} of [there,back]){expect(c.done).toBe(true);expect(c.stalls).toBe(0);expect(moving.loose).toBe(0);/* they keep up with the rail */expect(moving.late).toBeLessThan(.1);expect(moving.time).toBeGreaterThan(1);expect(moving.time).toBeLessThan(RAISING+.1);}
  expect(there.c.open).toBe(1);expect(back.c.open).toBe(0);
 });
 it('there is room in front of every bay of both jobs where a leaf goes up by hand',()=>{for(const id of ['festival-drawing-pit','surge-stillage']){const j=LOGISTICS_JOBS.find(q=>q.id===id)!;
  const no=j.slots.filter(s=>!isSeparateGate(j,s.kind)&&!roomInFront({x:s.x,z:s.z,yaw:slotYaw(s)},logisticsWidth(s.kind),[...j.slots.filter(q=>q!==s).map(q=>({id:q.id,x:q.x,z:q.z,halfX:logisticsWidth(q.kind)/2,halfZ:.09,yaw:slotYaw(q)})),...j.survey?[{id:'foh',x:1.8,z:2.45,halfX:1.2,halfZ:.6}]:[]],byTheRim(logisticsWidth(s.kind),.3))).map(s=>s.id);expect(no).toEqual(j.survey?LOW:[]);}});
});
