import {step,type Action,type Course,type Run} from '../src/plant/training';
const actions:Action[]=['left','right','forward','back','raise','lower','extend','retract','turn-left','turn-right'];
/** State-space replay is independent of UI and proves every goal can be reached
 * with legal manoeuvres and without recording an error. */
export function solveGoal(c:Course,r:Run):Action[]{
 const queue:[Run,Action[]][]=[[r,[]]],seen=new Set<string>();
 for(let i=0;i<queue.length;i++){
  const [at,path]=queue[i],key=Object.values(at.pose).join(',');
  if(seen.has(key))continue;seen.add(key);
  const next=step(c,at,'confirm');
  if(next.index>at.index)return [...path,'confirm'];
  const green=step(c,at,'clear');
  if(green.signal&&step(c,green,'confirm').index>at.index)return [...path,'clear','confirm'];
  for(const a of actions){
   const n=step(c,at,a);
   if(n.mistakes!==at.mistakes||seen.has(Object.values(n.pose).join(',')))continue;
   queue.push([n,[...path,a]]);
  }
 }
 throw Error('No path: '+c.id+'/'+c.stage+' goal '+r.index);
}
