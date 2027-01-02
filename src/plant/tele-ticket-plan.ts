import {overlaps,wrapAngle,type Pt,type Solid} from './forklift-motion';
import type {Spot} from './platform-lift';
import {TeleShift} from '../telehandler/tele-shift';
import type {TeleScenario} from '../telehandler/job';
import type {TelePose} from '../telehandler/tele-motion';
import {coneSolid} from './ticket-plan';
import type {Stage} from './training';
/** The telehandler ticket: one pallet, picked up at the side, brought round to
 * the yellow line, reached over the barrier on to a deck, and the machine parked.
 * Pure data and arithmetic, on the shift the Telehandler Crew job drives. */
export type TeleCourse={shift:TeleScenario;/** the way the pallet faces: from the side, so it is one sweep back and then straight up the lane */face:number;/** middle of the machine's own box */park:Spot;cones:readonly Pt[];/** where the banksman stands, clear of the boom */mate:Pt};
/** GUESS: how high the decks are, how wide the lane is, and that the banksman stands to the side of the barrier. */
const shift=(id:string,o:Partial<TeleScenario>):TeleScenario=>({id,title:'',location:'',description:'',pickup:2.4,barrier:5.05,barrierTop:.86,target:8.3,targetTop:1.1,stop:1.5,startZ:-6.2,surface:'yard',cargo:'case',par:90,...o});
const lane=(half:number,z:readonly number[]):Pt[]=>z.flatMap(q=>[{x:-half,z:q},{x:half,z:q}]);
export const TELE_COURSES:Record<Stage,TeleCourse>={
 practice:{shift:shift('ticket-practice',{startX:1,startHeading:-1.52,startZ:-1.8,loadX:-5.6,pickup:-1.9}),face:-Math.PI/2,park:{x:0,z:-4.6,heading:0},cones:lane(1.9,[1.9]),mate:{x:3.1,z:4.4}},
 assessment:{shift:shift('ticket-assessment',{startX:-1.9,startHeading:1.3,startZ:-2.6,loadX:5.9,pickup:-1.9,barrierTop:1.1,stop:1.4,target:8.5,targetTop:1.9}),face:Math.PI/2,park:{x:-3.4,z:-3.6,heading:0},cones:[...lane(1.62,[1.9]),{x:-1.62,z:0}],mate:{x:-3.1,z:4.4}},
 contract:{shift:shift('ticket-contract',{startX:2.3,startHeading:-1.2,startZ:-3,loadX:-5.6,pickup:-1.9,barrierTop:1.25,stop:1.25,target:8.7,targetTop:2.9}),face:-Math.PI/2,park:{x:3.6,z:-3.6,heading:0},cones:[...lane(1.5,[1.9]),{x:1.5,z:0}],mate:{x:3.1,z:4.4}},
};
/** As high as the boom needs to go for the tallest deck, as in the front of house job. */
export const TELE_TOP=35;
export const MATE={r:.28,tall:1.85} as const;
/** The shift with the ticket's own things stood in it. A cone that has gone over is taken out again. */
export function teleShift(c:TeleCourse):TeleShift{
 const s=new TeleShift(c.shift);s.motion.maxLift=TELE_TOP;s.loads[0].yaw=c.face;s.solids.push(...c.cones.map(coneSolid),{id:'person',x:c.mate.x,z:c.mate.z,hx:MATE.r,hz:MATE.r,y1:MATE.tall});return s;
}
export const TELE_BOX={x:.75,z:.9,yaw:.35} as const;
export const teleParked=(c:TeleCourse,p:TelePose)=>Math.abs(p.x-c.park.x)<TELE_BOX.x&&Math.abs(p.z-c.park.z)<TELE_BOX.z&&Math.abs(wrapAngle(p.heading-c.park.heading))<TELE_BOX.yaw&&Math.abs(p.speed)<.06;
export const clearOf=(a:{x:number;z:number;hx:number;hz:number;yaw:number},solids:readonly Solid[])=>!solids.some(s=>overlaps(a,{...s,yaw:s.yaw??0}));
