import {standFor} from './banksman';
import {CARRY,CASES,REACH,coneSolid,forkSteps,partStart,yardSolids,type ForkCourse} from './ticket-plan';
/** Where the banksman stands for the whole job: beside the mark, off the line the load comes in on. */
export function banksmanSpot(c:ForkCourse){
 const s=forkSteps(c,'in')[0],path=s.kind==='drive'?s.path.map((q,i)=>{const a=s.path[Math.max(0,i-1)],b=s.path[Math.min(s.path.length-1,i+1)];return {at:q,heading:Math.atan2(b.x-a.x,b.z-a.z)};}):[],e=partStart(c,'in');
 return standFor({mark:c.mark,heading:0,cargo:CASES,ahead:REACH,solids:[...yardSolids(c),...c.cones.map(coneSolid),...c.walk?[{id:'walkway',x:c.walk.from.x,z:0,hx:.4,hz:6}]:[]],path,pose:{...e,speed:0,steer:0,roll:0,fork:CARRY,tilt:0,shift:0}});
}
