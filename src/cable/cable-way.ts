import {wrapAngle} from '../plant/forklift-motion';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianOutside,pedestrianRoute,pedestrianRouteLength,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {walkable} from '../changeover/stage-walk';
import type {CableJob} from './cable-job';
import type {Pt} from './cable-line';
import {ENDS,PIECE,TRUNK,siteSolids,slotSpot,wideWay} from './cable-plan';
/** What the player is sent to next. `stands` are the places to walk to for it, when it is not somewhere to stand itself. */
export type Goal=Pt&{text:string;stands?:Pt[]};
/** Where the pointer is now: the next clear corner, or the thing itself. */
export type Lead=Pt&{/** what it is leading to */goal:Goal;/** nothing solid is left between here and there */last:boolean;/** metres still to walk */left:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export function goalOf(j:CableJob):Goal|null{
 const s=j.s;if(j.mode==='push'){const p=j.pose,e=(['stage','foh'] as const).slice().sort((a,b)=>gap(ENDS[a],p)-gap(ENDS[b],p))[0];return {...ENDS[e],text:ENDS[e].short};}
 if(j.mode==='pull'){const e=ENDS[j.far!];return {x:e.x,z:e.z,text:e.short};}if(j.mode==='carry'){const k=j.nextSlot(j.me.hands(.62));return k<0?null:{...slotSpot(s.cx,k),text:'Ramp line'};}
 if(j.mode!=='walk')return null;/* Ramps first is the proper way, so that is where it points. The button still offers the cable end. */const p=j.source();if(p)return {x:p.x,z:p.z,text:'Ramps',stands:j.lifts(p,j.me)};if(j.unlaid&&s.cable!=='trunk')return null;
 if(s.cable==='trunk')return {...j.feed!.ground,text:'Cable end'};const i=j.nextIn();return i>=0?{...j.kneel(i),text:s.pieces[i].in?'Shut the lid':'Cable in'}:null;
}
/** The other thing that can be done just now: the cable end can be fetched before the ramps. */
export function otherGoal(j:CableJob):Goal|null{return j.mode==='walk'&&j.s.cable==='trunk'&&j.feed&&j.source()?{...j.feed.ground,text:'Cable end'}:null;}
/** Coming round slowly, so the stick never swaps over in the hand. */
export const comeRound=(yaw:number,to:number,quick:number,dt:number)=>{const turn=wrapAngle(to-yaw);return wrapAngle(yaw+Math.max(-dt*quick,Math.min(dt*quick,turn))*Math.min(1,Math.abs(turn)*2+.05));};
/** Seconds between looks at the way ahead. */
const LOOK=.3;
/** Seconds before somebody counts as staying put. */
const STOOD=1.5;
/** The player is held up by the other one: this near, for this many seconds. Then they are led round them for a while, without dithering as they shuffle. */
const BY=2.2,HELD=.3,ROUND=3;
const other=(o:PedestrianSolid)=>o.id==='mate'||o.id==='held';
/** A corner counts as reached this close to it. */
const AT=.35;
/** Another way round has to save this much walking before the pointer changes its mind. */
const BETTER=1.5;
/** Room to walk with, widest first: an elbow, half a ramp, or the trunk. It only squeezes through where there is no other way. */
const ROOM={walk:[PEDESTRIAN_RADIUS+.1,PEDESTRIAN_RADIUS],carry:[PIECE.len/2+.12,PEDESTRIAN_RADIUS+.1,PEDESTRIAN_RADIUS],push:[Math.hypot(TRUNK.hx,TRUNK.hz)+.1,TRUNK.hz,TRUNK.hx+.05]} as const;
/** Leads somebody on foot to a place along a way they can walk: the crew's own
 * route finder over the job's own solids. It keeps to the way it has chosen
 * until that is shut or clearly the longer one. */
export class WayAhead{
 private way:Pt[]=[];private key='';private to:Pt|null=null;private next=0;private tried:Pt|null=null;private leg=0;/** seconds the second person has stood where they are */private stood=9;/** seconds the player has been held up beside them */private held=0;/** what they were held up by, where it was, and for how long yet it is led round */private them:PedestrianSolid[]=[];private round=0;/** how often it has planned, for tests */plans=0;
 reset(){this.way=[];this.key='';this.to=null;this.next=0;this.tried=null;this.leg=0;}
 look(j:CableJob,dt:number,goal:Goal|null=goalOf(j)):Lead|null{
  if(!goal){this.reset();return null;}
  const push=j.mode==='push',from:Pt=push?j.pose:j.me,key=j.mode+goal.text,moved=key!==this.key||!this.to||gap(this.to,goal)>.3;this.next-=dt;const m=j.mate.walk;this.stood=m.speed>.1?0:this.stood+dt;this.round-=dt;this.held=!push&&j.me.speed<.15&&gap(m,j.me)<BY?this.held+dt:0;
  if(this.held>HELD&&this.round<=0){this.round=ROUND;this.next=0;/* The circle they turn round in, as two squares. */const half=Math.max(.2,(j.berth-PEDESTRIAN_RADIUS)*.93);this.them=[0,Math.PI/4].map(yaw=>({id:'them',x:m.x,z:m.z,halfX:half,halfZ:half,yaw}));}

  if(moved){this.way=[];this.leg=0;this.key=key;this.to={x:goal.x,z:goal.z};}
  /* Straight away at a corner, once; otherwise when it is time. */const turn=this.way.length>1&&gap(from,this.way[0])<AT&&this.tried!==this.way[0]&&this.next<LOOK-.15;if(moved||this.next<=0||turn){if(turn)this.tried=this.way[0];this.next=LOOK;this.plan(j,from,goal);}
  const way=this.way,rest=j.mode==='pull'?this.legs(j,goal).slice(1):[],/* Held up short of it, the pointer stays on the place to wait, not on the thing itself. */short=!!way.length&&!push&&!rest.length&&!(goal.stands??[goal]).some(e=>gap(e,way[way.length-1])<.3),last=way.length<2&&!rest.length&&!short,at=last||!way.length?goal:way[0];
  return {x:at.x,z:at.z,goal,last:last||!way.length,left:way.length?pedestrianRouteLength([from,...way,...rest]):gap(from,goal)};
 }
 /** The cable is walked out the wide way the crew take, so that it catches on nothing. */
 private legs(j:CableJob,goal:Pt):Pt[]{const way=wideWay(j.s.start!,j.s.cx),s=j.s.start==='foh'?1:-1;while(this.leg<way.length&&(gap(way[this.leg],j.me)<1||(j.me.z-way[this.leg].z)*s>.5))this.leg++;return [...way.slice(this.leg),goal];}
 private plan(j:CableJob,from:Pt,goal:Goal){
  const mode=j.mode as 'walk'|'carry'|'push'|'pull',solids=mode==='push'?walkable(siteSolids()):/* Somebody on their way through is not in the way: they will be gone, and they give way to the stick. Only somebody who stays put, or who has held the player up, is walked round. */[...j.around('me').filter(o=>!other(o)||this.round<=0&&this.stood>STOOD),...this.round>0?this.them:[]],rooms=ROOM[mode==='pull'?'walk':mode],ends=mode==='pull'?[this.legs(j,goal)[0]]:goal.stands??[goal],least=rooms[rooms.length-1];
  // Past a corner as soon as the one after it can be walked to.
  while(this.way.length>1&&(pedestrianSegmentClear(from,this.way[1],solids,rooms[0])||gap(from,this.way[0])<AT&&pedestrianSegmentClear(from,this.way[1],solids,least)))this.way.shift();
  this.plans++;const best=find(from,ends,solids,rooms),now=this.way;if(!best)return;
  const good=now.length&&now.every((p,i)=>/* Still stepping clear of something: on they go. */!i&&!pedestrianClear(from,solids,least)||pedestrianSegmentClear(i?now[i-1]:from,p,solids,least))&&ends.some(e=>gap(e,now[now.length-1])<.3);
  if(!good||best.length===1||pedestrianRouteLength([from,...best])<pedestrianRouteLength([from,...now])-BETTER)this.way=best;
 }
}
/** The shortest way to any of the places, with as much room as there is. */
function find(from:Pt,ends:readonly Pt[],solids:readonly PedestrianSolid[],rooms:readonly number[]):Pt[]|null{
 const least=rooms[rooms.length-1];for(const r of rooms){let best:Pt[]|null=null,short=Infinity;
  // Closer in than that already, at either end: straight out of it first.
  const out=(p:Pt)=>{if(pedestrianClear(p,solids,r))return p;const q=pedestrianOutside(p,solids,r);return q&&(!pedestrianClear(p,solids,least)||pedestrianSegmentClear(p,q,solids,least))?q:null;},a=out(from);if(!a)continue;
  for(const e of ends){const b=out(e),way=b&&pedestrianRoute(a,b,solids,r);if(!way)continue;const l=[...a===from?way.slice(1):way,...b!==e&&pedestrianClear(e,solids,least)?[e]:[]],n=pedestrianRouteLength([from,...l]);if(n<short){short=n;best=l;}}
  if(best)return best;
 }return null;
}
