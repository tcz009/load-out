import type {Course,Stage,TicketId} from './training';
import {POP_CARGO,axle,overlaps,route,line,wrapAngle,F25,TRAVEL,type AssistStep,type CargoProfile,type ForkPose,type Pt,type Solid,type StillagePose} from './forklift-motion';
import type {Walkway,ShiftPlan,Block} from '../scissor/scissor-plan';
import {BAY,BAY_ROOM,SHIFTS,onSpot,solidsOf} from '../scissor/scissor-plan';
import type {Spot} from '../scissor/scissor-motion';
/** The two tickets you drive: where everything stands, what the crew do when
 * they are asked, and what counts as an error. Pure data and arithmetic. The
 * ticket ids, stages, error limits and saves all stay in training.ts.
 * Game fun, not training. */
export const DRIVEN=['forklift','scissor','telehandler','cherry','height','crane'] as const satisfies readonly TicketId[];
export type Driven=typeof DRIVEN[number];
export const isDriven=(id:TicketId):id is Driven=>(DRIVEN as readonly TicketId[]).includes(id);
/** Everything here that is ours until Tommy says so. */
export const GUESSES={
 /** GUESS: seconds of standing still before the platform may go up, and how far the bubble may wander while it counts. It counts by itself. */
 steady:1.3,bubble:.34,
 /** GUESS: metres and radians off the mark that still count as on it. */
 mark:{practice:.36,assessment:.3,contract:.26} as Record<Stage,number>,square:.24,
 /** GUESS: metres a second at which touching something solid counts as a hit. Slower is a nudge. */
 knock:.25,
 /** GUESS: and how fast the boom may be moving when it touches something. */
 boomKnock:.3,
} as const;
/** The one wording for every error, so the card and the prompt always agree. */
export const FAULTS={
 cone:'Knocked a cone over',hit:'Hit something solid',cut:'Got in somebody’s way',mark:'Put it down off the mark',
 raised:'Tried to drive with the platform up',early:'Went up before it was steady',over:'Touched the rig overhead',
} as const;
export type Fault=keyof typeof FAULTS;
/** The same errors added up, most first. */
export const faultLines=(list:readonly Fault[])=>(Object.keys(FAULTS) as Fault[]).map(k=>({text:FAULTS[k],n:list.filter(f=>f===k).length})).filter(l=>l.n).sort((a,b)=>b.n-a.n);
/** One more than the limit and that is the end of it: straight back to another go. */
export const failed=(c:Pick<Course,'limit'>,list:readonly Fault[])=>list.length>c.limit;
export const CONE={r:.205,h:.75} as const;
export const coneSolid=(p:Pt,i:number):Solid=>({id:'cone-'+i,x:p.x,z:p.z,hx:CONE.r,hz:CONE.r,y1:CONE.h});
/** Where a cone ends up: over on its side, away from the machine that hit it. */
export function coneLands(cone:Pt,from:Pt,solids:readonly Solid[]):Pt{
 const a=Math.atan2(cone.x-from.x,cone.z-from.z);
 for(const d of [1,.75,1.35])for(const t of [0,.5,-.5,1,-1,1.5,-1.5]){const q={x:cone.x+Math.sin(a+t)*d,z:cone.z+Math.cos(a+t)*d};if(!solids.some(s=>overlaps({...s,yaw:s.yaw??0},{x:q.x,z:q.z,hx:.4,hz:.4,yaw:0})))return q;}
 return cone;
}
// ---- Forklift ---------------------------------------------------------------
/** Three flight cases banded on a pallet: the pallet is the one under the bar
 * stock, the height is measured on the case model. Taller than the driver's eye. */
export const CASES:CargoProfile={...POP_CARGO,hx:.62,hz:.507,height:2.04,loaded:2.04};
/** Two of them: the driver sees over the top, so it can be driven forwards all the way. */
export const CASES2:CargoProfile={...CASES,height:1.41,loaded:1.41};
export const SUBS={hx:.615,hz:.485,h:1.62} as const;
export type YardBlock={kind:'cases'|'subs';x:number;z:number};
export type ForkCourse={/** what is on the pallets */cargo:CargoProfile;start:{x:number;z:number;heading:number};load:Pt;mark:Pt;/** middle of the machine's own box */park:Pt;/** corner where it swings, and how far back it goes */turn:Pt;end:Pt;cones:readonly Pt[];blocks:readonly YardBlock[];walk:Walkway|null};
export const YARD={x0:-11.5,x1:11.5,z0:-5.6,z1:7.8} as const;
export const PICK=.096,CARRY=PICK+TRAVEL.load;
/** Machine origin behind the middle of a load it has right on, and its axle likewise. */
export const HOME=CASES.hz+F25.tip-1.1,REACH=HOME-F25.frontAxle;
const axleAt=(load:Pt):Pt=>({x:load.x,z:load.z-REACH});
const LANE=-1.2;
/** Cones either side of the lane: all along the far side, and on the near side only where nothing has to swing in. */
const lane=(half:number,far:readonly number[],near:readonly number[]):Pt[]=>[...far.map(x=>({x,z:LANE-half})),...near.map(x=>({x,z:LANE+half}))];
const flip=(c:ForkCourse):ForkCourse=>{const m=(p:Pt):Pt=>({x:-p.x,z:p.z});return {cargo:c.cargo,start:{...m(c.start),heading:-c.start.heading},load:m(c.load),mark:m(c.mark),park:m(c.park),turn:m(c.turn),end:m(c.end),cones:c.cones.map(m),blocks:c.blocks.map(b=>({...b,...m(b)})),walk:c.walk&&{...c.walk,from:m(c.walk.from),to:m(c.walk.to)}};};
const base={turn:{x:5,z:LANE},load:{x:5,z:6},mark:{x:-3.6,z:6},park:{x:-3.6,z:-1.6}};
/** Back out of the row, tail round to the fence, and the nose is pointing down the lane. */
const BACK:Pt={x:8.2,z:LANE};
/** The load can be seen over: out, round, and forwards to the mark. Otherwise it goes backwards down the lane. */
export const forwards=(c:ForkCourse)=>(c.end.x-c.load.x)*(c.load.x-c.mark.x)>0;
export const FORK_COURSES:Record<Stage,ForkCourse>={
 practice:{...base,cargo:CASES2,start:{x:5,z:-1.6,heading:0},end:BACK,cones:lane(2,[2,-.6,-3.2,-5.8],[1,-.9]),blocks:[{kind:'cases',x:7.4,z:6},{kind:'subs',x:2.5,z:6.2},{kind:'subs',x:1,z:6.2},{kind:'subs',x:-7.2,z:6.2}],walk:null},
 // The other way round, so the swing is on the other side.
 assessment:flip({...base,cargo:CASES2,start:{x:7.6,z:-2.2,heading:-.5},end:BACK,cones:lane(1.6,[2.2,.9,-1.9,-5.6],[1.2,-1.75]),blocks:[{kind:'cases',x:7.2,z:6},{kind:'subs',x:2.75,z:6.2},{kind:'subs',x:1.25,z:6.2},{kind:'cases',x:-5.2,z:6},{kind:'subs',x:-7,z:6.2}],walk:{from:{x:-.45,z:-4.7},to:{x:-.45,z:4.4},wait:5,start:.35}}),
 contract:{...base,cargo:CASES,mark:{x:-4.4,z:6},park:{x:-4.4,z:-1.6},start:{x:4,z:-1.2,heading:.1},end:{x:-8.6,z:LANE},cones:lane(1.42,[2.6,1.2,-1.6,-2.8,-6.2],[1.5,-1.75]),blocks:[{kind:'cases',x:6.6,z:6},{kind:'cases',x:3.4,z:6},{kind:'subs',x:1.6,z:6.2},{kind:'cases',x:-5.95,z:6},{kind:'cases',x:-2.85,z:6}],walk:{from:{x:-.2,z:-4.7},to:{x:-.2,z:4.4},wait:7.5,start:.05}},
};
const wall=(id:string,x:number,z:number,hx:number,hz:number):Solid=>({id,x,z,hx,hz,y1:1.1});
/** Everything that stands still in the yard, at the size it is drawn. */
export function yardSolids(c:ForkCourse):Solid[]{
 const {x0,x1,z0,z1}=YARD,cx=(x0+x1)/2,cz=(z0+z1)/2,w=(x1-x0)/2,d=(z1-z0)/2;
 return [wall('fence',x0,cz,.24,d),wall('fence',x1,cz,.24,d),wall('fence',cx,z0,w,.24),wall('fence',cx,z1,w,.24),
  ...c.blocks.map((b,i):Solid=>b.kind==='cases'?{id:'load-'+i,x:b.x,z:b.z,hx:CASES.hx,hz:CASES.hz,y1:c.cargo.loaded}:{id:'load-'+i,x:b.x,z:b.z,hx:SUBS.hx,hz:SUBS.hz,y1:SUBS.h})];
}
export type ForkPart='fetch'|'out'|'in'|'set'|'park';
/** The line the crew drive for each part of the job. */
export function forkSteps(c:ForkCourse,part:ForkPart):AssistStep[]{
 const pick=axleAt(c.load),set=axleAt(c.mark),from=axle({...c.start,speed:0,steer:0,roll:0,fork:PICK,tilt:0,shift:0});
 if(part==='fetch')return [{kind:'fork',top:PICK},{kind:'drive',path:route([from,{x:from.x+Math.sin(c.start.heading)*1.2,z:from.z+Math.cos(c.start.heading)*1.2},{x:pick.x,z:pick.z-2.6},{x:pick.x,z:pick.z-1.5}],2.6),speed:1.9,forks:{top:TRAVEL.empty,end:PICK,by:1.6}},{kind:'fork',top:PICK},{kind:'drive',path:line({x:pick.x,z:pick.z-1.5},pick),speed:.8},{kind:'pick'},{kind:'fork',top:CARRY}];
 if(part==='out')return [{kind:'fork',top:CARRY},{kind:'drive',path:route([pick,c.turn,c.end],3.1),reverse:true,speed:1.4}];
 if(part==='in')return [{kind:'drive',path:route([c.end,{x:c.mark.x,z:LANE},set],3.1),speed:1.5}];
 if(part==='set')return [{kind:'drop'},{kind:'fork',top:PICK}];
 return [{kind:'fork',top:PICK},{kind:'drive',path:line(set,{x:c.park.x,z:c.park.z+F25.frontAxle}),reverse:true,speed:1.7}];
}
export type Pose3={x:number;z:number;heading:number};
/** Where the crew start each part from when the player has left the machine somewhere else. */
export function partStart(c:ForkCourse,part:ForkPart):Pose3{
 if(part==='fetch')return c.start;if(part==='out')return {x:c.load.x,z:c.load.z-HOME,heading:0};
 if(part==='in')return {x:c.end.x-Math.sign(c.mark.x-c.end.x)*F25.frontAxle,z:c.end.z,heading:c.mark.x>c.end.x?Math.PI/2:-Math.PI/2};
 return {x:c.mark.x,z:c.mark.z-HOME,heading:0};
}
/** The rest of a drive from where the machine is now, or null when it is too far off that line to pick it up. */
export function joinSteps(steps:readonly AssistStep[],p:ForkPose):AssistStep[]|null{
 const out:AssistStep[]=[];const a=axle(p);let joined=false;
 for(const s of steps){
  if(s.kind!=='drive'||joined){out.push(s);continue;}
  let k=0,near=Infinity;s.path.forEach((q,i)=>{const d=Math.hypot(q.x-a.x,q.z-a.z);if(d<near){near=d;k=i;}});
  const q=s.path[Math.min(k,s.path.length-2)],n=s.path[Math.min(k,s.path.length-2)+1],way=Math.atan2(n.x-q.x,n.z-q.z)+(s.reverse?Math.PI:0);
  if(near>.8||Math.abs(wrapAngle(way-p.heading))>.45)continue;joined=true;if(k<s.path.length-1)out.push({...s,path:s.path.slice(k)});
 }
 return joined?out:null;
}
/** How a load has gone down against its mark. Either way round is right for cases. */
export function onMark(c:ForkCourse,s:StillagePose,stage:Stage){
 const off=Math.hypot(s.x-c.mark.x,s.z-c.mark.z);let turn=wrapAngle(s.yaw);if(Math.abs(turn)>Math.PI/2)turn=wrapAngle(turn+Math.PI);
 return {off,turn,ok:off<=GUESSES.mark[stage]&&Math.abs(turn)<=GUESSES.square};
}
export const PARK={x:.8,z:1,yaw:.35} as const;
export const parkedUp=(c:ForkCourse,p:ForkPose)=>Math.abs(p.x-c.park.x)<PARK.x&&Math.abs(p.z-c.park.z)<PARK.z&&Math.abs(wrapAngle(p.heading))<PARK.yaw&&Math.abs(p.speed)<.06;
/** Whether to go across a walkway now. `go` metres to it, `through` metres until the tail is off it. */
export function mayCross(w:{x:number;z:number;dir:1|-1;wait:number;path:Walkway},go:number,through:number,speed:number){
 const zone=LANE,left=(zone-w.z)*w.dir*Math.sign(w.path.to.z-w.path.from.z),room=2.1;
 if(go<=0)return true;const need=(go+through)/speed+.8;
 // Gone past and walking away, or a long way off still.
 return left<-room||left>room&&Math.max(0,w.wait)+(left-room)/1.15>need;
}
// ---- Scissor lift -------------------------------------------------------------
export type LiftCourse={shift:ShiftPlan;lamp:number;/** where it is left at the end: a short back-up from the lamp, a bit to one side */park:Spot;cones:readonly Pt[]};
/** A pair of cones to go between, `half` to either side of the way through. */
const gate=(x:number,z:number,half:number):Pt[]=>[{x,z:z-half},{x,z:z+half}];
const hall=(blocks:readonly Block[],lamp:number,rule:{ring:number;spot:number;creep:number},walk:Walkway|null):ShiftPlan=>({id:1,name:'',brief:'',lamps:[lamp],blocks,walk,doors:null,...rule});
export const LIFT_COURSES:Record<Stage,LiftCourse>={
 practice:{lamp:1,park:{x:3.5,z:5.8,heading:Math.PI},shift:hall(SHIFTS[0].blocks,1,{ring:.62,spot:.24,creep:0},null),cones:[...gate(6.7,6,1.4),...gate(4.6,4.6,1.4)]},
 assessment:{lamp:3,park:{x:-4.7,z:9.3,heading:Math.PI},shift:hall([...SHIFTS[0].blocks.filter(b=>b.x>-7),{kind:'sub',x:-6.4,z:2.4},{kind:'case',x:-6.6,z:8.6}],3,{ring:.55,spot:.2,creep:.012},{from:{x:1.35,z:1},to:{x:1.35,z:10},wait:4,start:.3}),cones:[...gate(6.7,6,1.25),...gate(4,4.9,1.25),...gate(-.7,5.6,1.25)]},
 contract:{lamp:4,park:{x:-2.1,z:11.9,heading:Math.PI},shift:hall(SHIFTS[1].blocks,4,{ring:.5,spot:.17,creep:.016},{from:{x:1.35,z:1},to:{x:1.35,z:12.4},wait:3,start:.3}),cones:[...gate(6.9,6.2,1.2)]},
};
export const hallSolids=(c:LiftCourse):Solid[]=>solidsOf(c.shift);
export const LIFT_HOME=BAY;
/** Left in its box, either way round. */
export const liftParked=(c:LiftCourse,p:{x:number;z:number;heading:number})=>onSpot(p,c.park,BAY_ROOM)||onSpot(p,{...c.park,heading:c.park.heading+Math.PI},BAY_ROOM);
/** The level: a bubble that swings with how hard the machine was stopped, and
 * settles on its own. Counts only while the bubble is in the middle. */
export class Steady{
 bubble=0;done=0;private v=0;private was=0;
 get set(){return this.done>=1;}
 step(dt:number,speed:number,moved:boolean,hold:boolean){
  const pull=dt>0?(speed-this.was)/dt:0;this.was=speed;this.v+=(-26*this.bubble-2.6*this.v-Math.max(-4,Math.min(4,pull))*5.2)*dt;this.bubble=Math.max(-1,Math.min(1,this.bubble+this.v*dt));
  if(moved){this.done=0;return;}if(this.set)return;
  if(hold&&Math.abs(this.bubble)<GUESSES.bubble)this.done=Math.min(1,this.done+dt/GUESSES.steady);else this.done=Math.max(0,this.done-dt*.7);
 }
}
// ---- What the player is told before they start ----------------------------------
export const BRIEFS:Record<Driven,Record<Stage,string>>={
 crane:{
  practice:'Put the legs down, hook the truss up and lift it a little. Once it hangs still, swing it round and set it on the mark. Nothing here can fail you.',
  assessment:'Over and round what is in the way, and on to a smaller mark. Three errors and you go again.',
  contract:'Up on to a deck this time, with less room. Three errors and you go again.'},
 height:{
  practice:'Push the tower under the lamp, put all four brakes on, climb up and do the lamp up. Then down, brakes off, and push it back. Nothing here can fail you.',
  assessment:'Cones to get through and the crew walking across. Nobody is on it while it moves. Three errors and you go again.',
  contract:'A tighter way through, with busier crew. Three errors and you go again.'},
 cherry:{
  practice:'Drive in to the marked spot, swing the basket up to the lamp and see to it by hand. Then fold it right down and park it. Nothing here can fail you.',
  assessment:'Closer cones, and the crew are walking across. Fold it down before you drive. Three errors and you go again.',
  contract:'A tighter way in and more to do up there. Three errors and you go again.'},
 forklift:{
  practice:'Pick up the cases, swing round, take them down through the cones and set them on the mark. The banksman sees you in. Nothing here can fail you.',
  assessment:'The other way round, closer cones, and the crew are walking across. Three errors and you go again.',
  contract:'Three cases high this time: you cannot see past them, so go backwards down the lane. Then into a gap with a load either side. Three errors and you go again.'},
 telehandler:{
  practice:'Pick the pallet up, bring it round to the yellow line and reach it over the barrier on to the deck. Then park up. Nothing here can fail you.',
  assessment:'A higher deck and closer cones. Boom down before you drive, and three errors and you go again.',
  contract:'Higher again, round a tighter corner. Three errors and you go again.'},
 scissor:{
  practice:'Drive to the yellow box, let it settle, go up and point one lamp. Then right down, and back it into its box. Nothing here can fail you.',
  assessment:'Further to go, through the cones, and the crew are carrying across. Three errors and you go again.',
  contract:'One gap through the cases, a smaller mark and a lamp that creeps. Three errors and you go again.'},
};
