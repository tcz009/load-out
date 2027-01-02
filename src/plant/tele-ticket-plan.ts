import {overlaps,wrapAngle,type Pt,type Solid} from './forklift-motion';
import type {Spot} from './platform-lift';
import {drawIn} from './draw-in';
import {LINE,TeleShift} from '../telehandler/tele-shift';
import type {TeleScenario} from '../telehandler/job';
import type {TeleInput,TelePose} from '../telehandler/tele-motion';
import {coneSolid} from './ticket-plan';
import type {Stage} from './training';
/** The telehandler ticket: one pallet, picked up at the side, brought round to
 * the yellow line, reached over the barrier on to a deck, and the machine parked.
 * Pure data and arithmetic, on the shift the Telehandler Crew job drives. */
export type TeleCourse={shift:TeleScenario;/** the way the pallet faces: from the side, so it is one sweep back and then straight up the lane */face:number;/** middle of the machine's own box */park:Spot;cones:readonly Pt[];/** where the banksman stands, clear of the boom */mate:Pt};
/** GUESS: how high the decks are, how wide the lane is, and that the banksman stands to the side of the barrier. */
const shift=(id:string,o:Partial<TeleScenario>):TeleScenario=>({id,title:'',location:'',description:'',pickup:2.4,barrier:5.05,barrierTop:.86,target:8.3,targetTop:1.1,stop:1.5,startZ:-6.2,surface:'yard',cargo:'case',par:90,...o});
/** Where the pallet stands so that it is one sweep back and then straight up the
 * lane: the turning circle has to fit between the two, or it is shunted to and fro. */
const sweep=(side:1|-1,turn:number,round:number,straight:number,back:number)=>{const h=side*turn,x=side*(straight*Math.sin(turn)+round*(1-Math.cos(turn))),z=back+round*Math.sin(turn)+straight*Math.cos(turn),s=Math.sin(h),c=Math.cos(h);return {face:h,at:{loadX:x+3*s,pickup:z+3*c,startX:x-2.4*s,startZ:z-2.4*c,startHeading:h}};};
const SWEEP={practice:sweep(-1,.6,3.1,.4,-3.8),assessment:sweep(1,.7,3.5,.4,-4.3),contract:sweep(-1,.7,3.1,.4,-4.3)} as const;
const lane=(half:number,z:readonly number[]):Pt[]=>z.flatMap(q=>[{x:-half,z:q},{x:half,z:q}]);
export const TELE_COURSES:Record<Stage,TeleCourse>={
 practice:{shift:shift('ticket-practice',{...SWEEP.practice.at}),face:SWEEP.practice.face,park:{x:0,z:-4.6,heading:0},cones:lane(1.9,[1.9]),mate:{x:3.1,z:4.4}},
 assessment:{shift:shift('ticket-assessment',{...SWEEP.assessment.at,barrierTop:.95,stop:1.4,target:8.5,targetTop:1.9}),face:SWEEP.assessment.face,park:{x:0,z:-5,heading:0},cones:[...lane(1.62,[1.9]),{x:-1.62,z:0}],mate:{x:-3.1,z:4.4}},
 contract:{shift:shift('ticket-contract',{...SWEEP.contract.at,barrierTop:1,stop:1.25,target:8.15,targetTop:2.9}),face:SWEEP.contract.face,park:{x:0,z:-5.4,heading:0},cones:[...lane(1.5,[1.9]),{x:1.5,z:0}],mate:{x:3.1,z:4.4}},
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
/** On the way in to the pallet and up to the line it draws itself straight, only while it is being driven there. */
export function teleStraight(c:TeleCourse,s:TeleShift,input:TeleInput,dt:number){
 const m=s.motion,p=m.pose;if(!m.stowed||p.reach>.03||p.speed<.12||Math.abs(input.steer)>.9)return;const clear=()=>m.clear(s.solids),r={across:.9,yaw:.6,slide:.13,turn:.16};
 if(s.phase==='collect'){const l=s.job,h=l.yaw;if(m.entry(l).inserted<.1)drawIn(p,{x:l.x-LINE*Math.cos(h),z:l.z+LINE*Math.sin(h),heading:h},dt,{...r,from:9.5},clear);}
 else if(s.phase==='carry')drawIn(p,{x:0,z:c.shift.stop,heading:0},dt,{...r,from:5.5},clear);
}
