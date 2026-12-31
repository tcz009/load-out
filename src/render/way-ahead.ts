import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianOutside,pedestrianRoute,pedestrianRouteLength,pedestrianSegmentClear,type PedestrianPoint,type PedestrianSolid} from './pedestrian-nav';
/** The pointer's way there, for every job: where a player who only walks
 * straight at it has to go next. The crew's own route finder over the job's own
 * list of solids; there is no second planner and nothing is placed by hand. */
export type Pt=PedestrianPoint;
/** What the player is sent to next. `stands` are the places to walk to for it, when it is not somewhere to stand itself; `within` is how near it has to be for the hands to reach it. */
export type Goal=Pt&{text:string;stands?:readonly Pt[];within?:number};
/** Where the pointer is now: the next clear corner, or the thing itself. */
export type Lead=Pt&{/** what it is leading to */goal:Goal;/** nothing solid is left between here and there */last:boolean;/** metres still to walk */left:number;/** a stride further along the way, for the camera to look at: a corner can be right under the feet, or just behind them */on:Pt};
/** Somebody or something on the move. `half` is the room they turn round in, for when they have to be walked round. */
export type Mover=Pt&{speed:number;half:number;solid:readonly PedestrianSolid[]};
export type Walk={from:Pt;/** how fast the player is going */speed:number;/** changes with what is in their hands, so that a new way is looked for */mode:string;/** what stays put, just now */solids:()=>readonly PedestrianSolid[];movers?:readonly Mover[];/** room to walk with, widest first; it only squeezes through where there is no other way */rooms:readonly number[];/** places it has to go by first, from here on, and the goal at the end of them */by?:readonly Pt[]};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** An elbow's room, or just enough. */
export const ON_FOOT:readonly number[]=[PEDESTRIAN_RADIUS+.1,PEDESTRIAN_RADIUS];
/** Seconds between looks at the way ahead. */
const LOOK=.3;
/** Seconds before somebody counts as staying put. */
const STOOD=1.5;
/** The player is held up by somebody: this near, for this many seconds. Then they are led round them for a while, without dithering as they shuffle. */
const BY=2.2,HELD=.3,STUCK=.45,ROUND=2.5;
/** A corner counts as reached this close to it. */
const AT=.35;
/** Another way round has to save this much walking before the pointer changes its mind. */
const BETTER=1.5;
/** Something in between for less than this does not count, in seconds. */
const BLINK=.2;
/** How far on the camera looks. */
const STRIDE=1;
/** It keeps to the way it has chosen until that is shut or clearly the longer one. */
export class WayAhead{
 private way:Pt[]=[];private key='';private to:Pt|null=null;private next=0;private tried:Pt|null=null;/** seconds each of them has stood where they are */private stood:number[]=[];/** seconds the player has been held up beside one */private held=0;/** what they were held up by, where it was, and for how long yet it is led round */private them:PedestrianSolid[]=[];private round=0;/** the way in hand is no good: look for another */private shut=false;/** the pointer is on the thing itself */private there=false;/** seconds since the thing was last a clear walk away */private lost=0;/** how often it has planned, for tests */plans=0;/** there is no way there at all just now */none=false;
 /** Somebody stands in the way and is not moving off. */get heldUp(){return this.round>0;}
 reset(){this.none=false;this.round=0;this.way=[];this.key='';this.to=null;this.next=0;this.tried=null;}
 look(w:Walk,dt:number,goal:Goal|null):Lead|null{
  if(!goal){this.reset();return null;}
  const {from,movers=[]}=w,key=w.mode+goal.text,moved=key!==this.key||!this.to||gap(this.to,goal)>.3;this.next-=dt;this.round-=dt;this.stood=movers.map((m,i)=>m.speed>.1?0:(this.stood[i]??9)+dt);
  const near=[...movers].sort((a,b)=>gap(a,from)-gap(b,from))[0];this.held=near&&w.speed<.15&&gap(near,from)<BY?this.held+dt:0;
  if(near&&this.held>HELD&&this.round<=0){this.round=ROUND;this.next=0;/* The circle they turn round in, as two squares. */this.them=[0,Math.PI/4].map(yaw=>({id:'them',x:near.x,z:near.z,halfX:near.half,halfZ:near.half,yaw}));}
  /* Still held up, and they are not walking on: the way in hand runs into them, not past them. */const i=near?movers.indexOf(near):-1;if(this.held>STUCK&&this.stood[i]>STUCK){this.held=0;this.shut=true;this.next=0;}
  if(moved){this.there=false;this.way=[];this.key=key;this.to={x:goal.x,z:goal.z};}
  /* Straight away at a corner, once; otherwise when it is time. */const turn=this.way.length>1&&gap(from,this.way[0])<AT&&this.tried!==this.way[0]&&this.next<LOOK-.15;if(moved||this.next<=0||turn){if(turn)this.tried=this.way[0];this.next=LOOK;this.plan(w,goal);}
  const way=this.way,rest=w.by?.slice(1)??[],clear=(way.length<2||this.there&&goal.within!==undefined)&&!rest.length&&(!way.length||this.straight(w,goal));this.lost=clear?0:this.lost+dt;
  const /* Once it is on the thing it stays there while that is a clear walk, and does not jump off and back for something going by. */last=clear||this.there&&!moved&&!rest.length&&this.lost<BLINK,at=last||!way.length?goal:way[0];
  this.there=last;return {x:at.x,z:at.z,goal,last:last||!way.length,left:way.length?pedestrianRouteLength([from,...way,...rest]):gap(from,goal),on:last||!way.length?{x:goal.x,z:goal.z}:along([from,...way,...rest],STRIDE)};
 }
 /** Walking straight at the thing from here brings it under the hands. If not, the pointer stays on the place to stand. */
 private straight({from,solids,rooms}:Walk,goal:Goal){const d=gap(from,goal),f=goal.within===undefined||d<=goal.within?1:(d-goal.within)/d;return f===1||pedestrianSegmentClear(from,{x:from.x+(goal.x-from.x)*f,z:from.z+(goal.z-from.z)*f},solids(),/* Once there, brushing past something does not take it off again. */rooms[rooms.length-1]*(this.there?.75:1));}
 private plan({from,solids:still,movers=[],rooms,by}:Walk,goal:Goal){
  const /* Somebody on their way through is not in the way: they will be gone, and they give way to the stick. Only somebody who stays put, or who has held the player up, is walked round. */solids=[...still(),...this.round>0?this.them:movers.flatMap((m,i)=>this.stood[i]>STOOD?m.solid:[])],ends=by?[by[0]]:goal.stands?.length?goal.stands:[goal],least=rooms[rooms.length-1];
  // Past a corner as soon as the one after it can be walked to.
  const passed=(way:Pt[])=>{while(way.length>1&&(pedestrianSegmentClear(from,way[1],solids,rooms[0])||gap(from,way[0])<AT&&pedestrianSegmentClear(from,way[1],solids,least)))way.shift();};passed(this.way);
  this.plans++;const best=find(from,ends,solids,rooms),now=this.way;this.none=!best;if(!best)return;passed(best);
  const good=!this.shut&&now.length&&now.every((p,i)=>/* Still stepping clear of something: on they go. */!i&&!pedestrianClear(from,solids,least)||pedestrianSegmentClear(i?now[i-1]:from,p,solids,least))&&ends.some(e=>gap(e,now[now.length-1])<.3);
  if(!good||best.length===1||pedestrianRouteLength([from,...best])<pedestrianRouteLength([from,...now])-BETTER)this.way=best;this.shut=false;
 }
}
/** So many metres along a way, or its end. */
function along(way:readonly Pt[],far:number):Pt{for(let i=1;i<way.length;i++){const l=gap(way[i-1],way[i]);if(l>=far){const u=far/l;return {x:way[i-1].x+(way[i].x-way[i-1].x)*u,z:way[i-1].z+(way[i].z-way[i-1].z)*u};}far-=l;}return {...way[way.length-1]};}
/** The shortest way to any of the places, with as much room as there is. */
function find(from:Pt,ends:readonly Pt[],solids:readonly PedestrianSolid[],rooms:readonly number[]):Pt[]|null{
 const least=rooms[rooms.length-1];for(const r of rooms){let best:Pt[]|null=null,short=Infinity;
  // Closer in than that already, at either end: straight out of it first.
  const out=(p:Pt)=>{if(pedestrianClear(p,solids,r))return p;const q=pedestrianOutside(p,solids,r);return q&&(!pedestrianClear(p,solids,least)||pedestrianSegmentClear(p,q,solids,least))?q:null;},a=out(from);if(!a)continue;
  /* Nearest first, and none that is further off than a way already found is long. */for(const e of [...ends].sort((p,q)=>gap(p,from)-gap(q,from))){if(gap(e,from)>=short)break;const b=out(e),way=b&&pedestrianRoute(a,b,solids,r);if(!way)continue;const l=[...a===from?way.slice(1):way,...b!==e&&pedestrianClear(e,solids,least)?[e]:[]],n=pedestrianRouteLength([from,...l]);if(n<short){short=n;best=l;}}
  if(best)return best;
 }return null;
}
/** Clear places to stand round a thing, this far from its middle, or at any of these distances. */
export function standsRound(at:Pt,far:number|readonly number[],solids:readonly PedestrianSolid[],n=8,radius=PEDESTRIAN_RADIUS+.02):Pt[]{return [far].flat().flatMap(d=>Array.from({length:n},(_,i)=>({x:at.x+Math.sin(i*2*Math.PI/n)*d,z:at.z+Math.cos(i*2*Math.PI/n)*d}))).filter(p=>pedestrianClear(p,solids,radius));}
