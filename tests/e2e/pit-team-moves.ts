import {F25,line,route,type AssistStep,type Pt,type StillagePose} from '../../src/plant/forklift-motion';
import {assistPlan,type Leg} from '../../src/barrier/pit-team-plan';
import {STILLAGE} from '../../src/plant/forklift-motion';
/** Well under the slab and clear of the ground, at any pace the lever is watched at. */
export const LOW=.1;
/** The moves for one part of a Pit Team leg. Only a list for the driver's hands.
 * Standing in front of the dolly already, crooked or too close, nobody drives the
 * whole way round the yard: straight back along its line, and in again. */
export function pitMoves(leg:Leg,part:'fetch'|'deliver'|'park',s:StillagePose,from:Pt,heading:number):AssistStep[]{
 const ux=Math.sin(s.yaw),uz=Math.cos(s.yaw),back=(d:number):Pt=>({x:s.x-ux*d,z:s.z-uz*d}),d=(s.x-from.x)*ux+(s.z-from.z)*uz,aside=Math.abs((s.x-from.x)*uz-(s.z-from.z)*ux),home=STILLAGE.hz+F25.face+.012-F25.frontAxle;
 if(part!=='fetch'||leg==='unload'||d<home-.2||d>home+9||aside>2.5||Math.cos(heading-s.yaw)<.5)return assistPlan(leg,part,s,from);
 const off=aside+3*Math.abs(Math.sin(heading-s.yaw)),room=home+4.4+Math.min(2,off*2),clear=back(Math.max(room,d));
 return [...d<room?[{kind:'drive',path:line(from,clear),reverse:true} as AssistStep]:[],{kind:'fork',top:LOW},{kind:'drive',path:d<room?line(clear,back(home)):route([from,back(home+3.6),back(home)],1),speed:.8},{kind:'pick'}];
}
