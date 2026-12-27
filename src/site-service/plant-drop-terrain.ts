/** Joins the measured low-loader to the shared forklift controller. The
 * controller still does all the driving: this only says how the machine sits
 * and what a move would run into, with the lorry standing anywhere in the yard. */
import type {ForkPose,Terrain} from '../plant/forklift-motion';
import {F25_UNDERSIDE,MACHINES,RAMP,type TrailerState} from './plant-drop-data';
import {blocked,restMachine,surfacesFor,toTrailer,undersideAt,type Block,type PlantSolid,type Pose,type Rest} from './plant-drop-surface';
/** What the player is told when the lorry stops a move. */
export const blockedLine=(id:string)=>id.startsWith('strike:')?'Forks too low for the ramp. Lift them first.':id.startsWith('edge:')?'That is the edge. Straighten up and keep both wheels on the ramps.':'Mind the low-loader. Back off and line up again.';
/** `now` is read on every move, so ramps going up or the lorry leaving count at once.
 * `others` are the machines still on the deck, in trailer space. */
export function lorryTerrain(now:()=>{lorry:Pose;state:TrailerState;others?:readonly PlantSolid[]}|null):Terrain{
 const machine=MACHINES.F25,flat=(q:Pose):Rest=>{const w={surface:'ground' as const,held:1},r={...w,y:machine.rear.r},f={...w,y:machine.front.r};return {...q,y:0,pitch:0,roll:0,wheels:[r,r,f,f]};};
 // No tyre reaches a ramp or a deck from out here, so it is flat ground without measuring.
 const REACH=Math.hypot(machine.front.z+machine.front.r,machine.front.x[1])+.05,off=(q:Pose)=>Math.abs(q.x)>1.3+REACH||q.z<RAMP.footZ-REACH;
 const sit=(p:ForkPose,lorry:Pose,state:TrailerState):Rest=>{const q={...toTrailer(lorry,p.x,p.z),heading:p.heading-lorry.heading};return off(q)?flat(q):restMachine(surfacesFor(state),machine,q);};
 // Further off than this nothing on the lorry can touch it.
 const near=(p:ForkPose,lorry:Pose)=>{const t=toTrailer(lorry,p.x,p.z);return Math.abs(t.x)<6&&t.z>-24&&t.z<7;};
 return {
  rest(p){const w=now();if(!w||!near(p,w.lorry))return {y:0,pitch:0,roll:0};const {y,pitch,roll}=sit(p,w.lorry,w.state);return {y,pitch,roll};},
  blocked(from,to){
   const w=now();if(!w||!near(to,w.lorry))return null;const b:Block|null=blocked(w.state,machine,undersideAt(F25_UNDERSIDE,to.fork),sit(from,w.lorry,w.state),sit(to,w.lorry,w.state),w.others);return b?b.why+':'+b.id:null;
  },
 };
}
