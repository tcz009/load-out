import type * as T from 'three';
import {SITE_WALK} from '../render/pedestrian-actors';
import {pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import {CrewVerbs,spin,type Actor,type Script} from '../site-service/crew-verbs';
import type {Handle} from './riverside-art';
import {RiversideMoves,Track,type Block,type Site} from './riverside-moves';
import type {Point} from './riverside-plan';
/** The pyro crews on foot, at the stadium and by the river. The same moves as the riverside, but everybody
 * goes at a walk, and really steps round whoever and whatever is in the way: where
 * they are drawn is where they are. Hands on a unit keep to their line and wait. */
/** Metres kept between two people, and between a person and a flame unit. */
export const ROOM=.55;/** Half a flame unit, half a person, and the gap between two units. */const HALF=.27,BODY=.2,GAP=.08,LONG=.5,WALL=.2,AHEAD=1.5,PI=Math.PI;
export type Round={x:number;z:number;/** nearest anybody's middle may come */r:number;vx:number;vz:number;/** a unit: half its size */half?:number;who?:T.Object3D};
export type Around={/** half the size of a unit, if it is not a flame unit */half?:(o:T.Object3D)=>number;/** something long across the arms: needs a wider berth */wide?:(a:Actor)=>boolean;/** units standing on the ground, or being pushed */units:()=>readonly T.Object3D[];walls:readonly Block[]};
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const within=(x:number,z:number,b:Block,m=WALL)=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m;
const WAYS=[0,.25,-.25,.5,-.5,.8,-.8,1.15,-1.15,1.6,-1.6,2.2,-2.2];
/** Seconds of getting nowhere before anybody thinks again. */
const STAND=.8;
type Spot={x:number;z:number;yaw:number};
export class MatchMoves extends RiversideMoves{
 /** Who each unit on the move is held up by, and whose hands each unit is in. */
 private readonly heldBy=new Map<T.Object3D,Set<T.Object3D>>();private readonly holding=new Map<T.Object3D,T.Object3D>();
 private waitFor(kit:T.Object3D,o:T.Object3D){const on=this.holding.get(o)??o;if(on!==kit){const s=this.heldBy.get(kit)??new Set();s.add(on);this.heldBy.set(kit,s);}return on;}
 /** In the line, whoever set off first goes first, unless they are stuck behind this very unit, straight or through
  * others: then it is this one that has to go, or nobody ever would. Call it where the wait is asked about. */
 mustGo(kit:T.Object3D,first:T.Object3D):boolean{
  const seen=new Set<T.Object3D>(),look=[this.waitFor(kit,first)];for(const o of look){if(o===kit)return true;if(seen.has(o))continue;seen.add(o);look.push(...this.heldBy.get(o)??[]);}return false;
 }
 /** Everybody has been put somewhere else. */
 forget(){this.heldBy.clear();this.holding.clear();}
 protected override set(a:Actor,kit:T.Object3D,h:Handle,x:number,z:number,yaw:number){this.holding.set(a.root,kit);super.set(a,kit,h,x,z,yaw);}
 override *letGo(a:Actor,kit:T.Object3D,h:Handle):Script{this.holding.delete(a.root);this.heldBy.delete(kit);yield* super.letGo(a,kit,h);}
 private readonly seen=new Map<T.Object3D,{x:number;z:number;vx:number;vz:number;rest:number}>();
 constructor(verbs:CrewVerbs,crew:readonly Actor[],loaded:ReadonlySet<Actor>,site:Site,private readonly round:Around){super(verbs,crew,loaded,site);}
 /** How everybody is moving, from where they were a step ago. */
 watch(dt:number){for(const o of [...this.crew.map(a=>a.root),...this.round.units()]){const p=o.position,w=this.seen.get(o);if(!w){this.seen.set(o,{x:p.x,z:p.z,vx:0,vz:0,rest:0});continue;}const k=1/Math.max(dt,.001),vx=(p.x-w.x)*k,vz=(p.z-w.z)*k,far=Math.hypot(vx,vz)>5;Object.assign(w,{x:p.x,z:p.z,vx:far?0:vx,vz:far?0:vz,rest:Math.hypot(vx,vz)<.02?w.rest+dt:0});}}
 private half(o:T.Object3D){return this.round.half?.(o)??HALF;}
 private near(a:Actor,own?:T.Object3D,reach=3.2):Round[]{
  const p=a.root.position,wide=(o:Actor)=>this.round.wide?.(o)?LONG:0,out:Round[]=[],add=(o:T.Object3D,r:number,half?:number)=>{const q=o.position;if(Math.abs(q.x-p.x)>reach||Math.abs(q.z-p.z)>reach)return;const w=this.seen.get(o);out.push({x:q.x,z:q.z,r,vx:w?.vx??0,vz:w?.vz??0,half,who:o});};
  for(const o of this.crew)if(o!==a&&o.root.visible&&Math.abs(o.root.position.y-p.y)<.45)add(o.root,ROOM+Math.max(wide(a),wide(o)));
  for(const k of this.round.units())if(k!==own&&k.visible&&k.position.y<.13)add(k,this.half(k)+BODY,this.half(k));return out;
 }
 /** One step towards a point, round whatever is there. */
 private pace(a:Actor,to:{x:number;z:number},speed:number,dt:number,walls:readonly Block[]){
  const p=a.root.position,dx=to.x-p.x,dz=to.z-p.z,l=Math.hypot(dx,dz);if(l<1e-4)return;const v=Math.min(speed,l/dt),near=this.near(a),base=Math.atan2(dx,dz);let best:{x:number;z:number}|null=null,least=v*.98+.35;
  for(const off of near.length?WAYS:[0])for(const pace of off?[1,.55]:[1,.55,.25]){
   const s=v*pace,vx=Math.sin(base+off)*s,vz=Math.cos(base+off)*s,x=p.x+vx*dt,z=p.z+vz*dt;let cost=Math.hypot(vx-dx/l*v,vz-dz/l*v)*.55+(off<0?.05:0),ok=!walls.some(b=>within(x,z,b)&&!within(p.x,p.z,b)||off!==0&&within(p.x+vx*.4,p.z+vz*.4,b)&&!within(p.x,p.z,b));
   for(const o of near){if(!ok)break;const was=Math.hypot(o.x-p.x,o.z-p.z),now=Math.hypot(o.x-x,o.z-z);if(now<o.r&&now<was-1e-9){ok=false;break;}
    const rx=o.x-p.x,rz=o.z-p.z,wx=vx-o.vx,wz=vz-o.vz,ww=wx*wx+wz*wz,t=ww>1e-6?Math.max(0,Math.min(AHEAD,(rx*wx+rz*wz)/ww)):0,d=Math.hypot(rx-wx*t,rz-wz*t),want=o.r+.1;if(t>0&&d<want&&t*Math.hypot(vx,vz)<l+.3)cost+=(want-d)/want*(1.15-t/AHEAD)*4;}
   if(ok&&cost<least){least=cost;best={x:vx,z:vz};}
  }
  if(!best)return;p.x+=best.x*dt;p.z+=best.z*dt;a.root.rotation.y=spin(a.root.rotation.y,Math.atan2(best.x,best.z),Math.min(1,dt*9));
 }
 override *walk(a:Actor,corners:readonly Point[],face:number|null=null,_speed=SITE_WALK,each?:(d:number,track:Track)=>void):Script{
  const p=a.root.position;let track=new Track(this.site.around([[p.x,p.z],...corners])),stuck=0;const end=track.at(track.length),walls=this.round.walls.filter(b=>!track.points().some(([x,z])=>within(x,z,b,WALL+.02)));let d=0,got=0;
  while(Math.hypot(end.x-p.x,end.z-p.z)>1e-3||d<track.length-1){
   const dt=yield;let far=Infinity,at=d;for(let u=d;u<=Math.min(track.length,d+1.4);u+=.1){const q=track.at(u),l=Math.hypot(q.x-p.x,q.z-p.z);if(l<far-1e-6){far=l;at=u;}}d=at;
   const left=track.length-d,to=left<.35?end:track.at(Math.min(track.length,d+.45));this.pace(a,to,SITE_WALK*(left<.6?Math.max(.35,Math.min(1,.35+left*1.2)):1),dt,walls);
   if(left<.35)d=track.length;p.y=this.ground(p.x,p.z);
   // Getting nowhere: look at who is standing there and plan a way round them.
   const gone=d-Math.hypot(end.x-p.x,end.z-p.z)*.5;if(gone>got+.15||!got){got=gone;stuck=0;}else if((stuck+=dt)>1.2){stuck=0;const way=this.detour(a,track,d,walls);if(way){track=way;d=0;got=-Math.hypot(end.x-p.x,end.z-p.z)*.5;}}
   if(each)each(d,track);else this.verbs.step(a);
  }
  if(face!==null)yield* this.turn(a,face);
 }
 private detour(a:Actor,track:Track,d:number,walls:readonly Block[]):Track|null{
  const p=a.root.position,solids=(r:number):PedestrianSolid[]=>[...this.near(a,undefined,9).filter(o=>Math.hypot(o.vx,o.vz)<.2).map((o,i)=>{/* somebody already at their elbow must not shut them in */const half=Math.max(.02,Math.min(o.r-.25,Math.max(Math.abs(o.x-p.x),Math.abs(o.z-p.z))-r-.02));return {id:'by-'+i,x:o.x,z:o.z,halfX:half,halfZ:half};}),...walls.map((b,i)=>({id:'wall-'+i,x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,halfX:(b.x1-b.x0)/2,halfZ:(b.z1-b.z0)/2}))];
  for(const on of [.9,1.6,2.6,4,7,10])for(const r of [.3,.25]){const u=Math.min(track.length,d+on),q=track.at(u);if(u<track.length&&this.near(a,undefined,12).some(o=>Math.hypot(o.vx,o.vz)<.2&&Math.hypot(o.x-q.x,o.z-q.z)<o.r))continue;const way=pedestrianRoute({x:p.x,z:p.z},{x:q.x,z:q.z},solids(r),r);if(!way)continue;
   const rest:Point[]=[];for(let k=u+.4;k<track.length;k+=.4){const t=track.at(k);rest.push([t.x,t.z]);}const e=track.at(track.length);return new Track([[p.x,p.z],...way.map(w=>[w.x,w.z] as Point),...rest,[e.x,e.z]],.2);}
  return null;
 }
 /** Would this step take the unit, or whoever has hold of it, into somebody? */
 private blocked(a:Actor,kit:T.Object3D,x:number,z:number,ax:number,az:number){
  const k=kit.position,p=a.root.position,mine=this.half(kit);/* on the ramp and in the van units go close together; people never do */const up=k.y>.13;
  for(const o of this.near(a,kit)){if(up&&o.half)continue;const c=Math.hypot(o.x-x,o.z-z),m=Math.hypot(o.x-ax,o.z-az);if(!up&&c<(o.half?mine+o.half+GAP:mine+BODY)&&c<Math.hypot(o.x-k.x,o.z-k.z)-1e-6||m<o.r&&m<Math.hypot(o.x-p.x,o.z-p.z)-1e-6){this.waitFor(kit,o.who!);return true;}}return false;
 }
 /** Room for this person to take that step. */
 free(a:Actor,x:number,z:number,room=9){const p=a.root.position;return !this.near(a).some(o=>{const d=Math.hypot(o.x-x,o.z-z);return !o.half&&d<Math.min(room,o.r)&&d<Math.hypot(o.x-p.x,o.z-p.z)-1e-6;});}
 /** What stands in the way will not move by itself: it waits for this unit, or nobody is doing anything with it. */
 private standoff(kit:T.Object3D):boolean{return kit.position.y<.5&&[...this.heldBy.get(kit)??[]].some(o=>this.mustGo(kit,o)||this.parked(o));}
 private parked(o:T.Object3D){const w=this.seen.get(o);return !this.heldBy.get(o)?.size&&(w?.rest??0)>STAND;}
 /** Back out and round, as anybody would with a unit on wheels: to and fro and turning, never nearer to anyone than there is room for, until it is on its line again. */
 private wayOut(a:Actor,kit:T.Object3D,h:Handle,track:Track,d:number,extra:number):{steps:Spot[];then:Track}|null{
  const mine=this.half(kit),round=this.near(a,kit,7),p=a.root.position,k=kit.position,walls=this.round.walls,TURN=PI/9,STEP=.2;
  type Node=Spot&{px:number;pz:number;cost:number;from?:Node};const start:Node={x:k.x,z:k.z,yaw:kit.rotation.y,px:p.x,pz:p.z,cost:0},key=(n:Spot)=>Math.round((n.x-k.x)/STEP)+','+Math.round((n.z-k.z)/STEP)+','+((Math.round((n.yaw-start.yaw)/TURN)%18+18)%18);
  const fits=(n:Node,w:Node)=>!walls.some(b=>within(n.x,n.z,b,mine)&&!within(w.x,w.z,b,mine)||within(n.px,n.pz,b)&&!within(w.px,w.pz,b))&&round.every(o=>{const c=Math.hypot(o.x-n.x,o.z-n.z),m=Math.hypot(o.x-n.px,o.z-n.pz);return (c>=(o.half?mine+o.half+GAP:mine+BODY)+.03||c>=Math.hypot(o.x-w.x,o.z-w.z))&&(m>=o.r+.03||m>=Math.hypot(o.x-w.px,o.z-w.pz));});
  const marks:{x:number;z:number;yaw:number;u:number}[]=[];for(let u=d+.5;u<d+6;u+=.3){const e=Math.min(u,track.length),q=track.at(e);if(round.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>=mine+(o.half??BODY)+GAP))marks.push({...q,u:e});if(e===track.length)break;}
  const best=new Map<string,number>([[key(start),0]]),open:Node[][]=[[start]];let tried=0;
  for(let c=0;c<open.length;c++)for(const n of open[c]??[]){if(n.cost>(best.get(key(n))??Infinity)+1e-9)continue;if(++tried>30000)return null;
   const on=n===start?undefined:marks.find(m=>Math.hypot(m.x-n.x,m.z-n.z)<.18&&Math.abs(turn(m.yaw+extra-n.yaw))<.45);
   if(on){const steps:Spot[]=[];for(let s:Node|undefined=n;s?.from;s=s.from)steps.unshift(s);const rest:Point[]=[];for(let u=on.u+.3;u<track.length;u+=.4){const q=track.at(u);rest.push([q.x,q.z]);}const e=track.at(track.length);return {steps,then:new Track([[n.x,n.z],...rest,[e.x,e.z]],.2)};}
   for(const go of [1,-1,0])for(const by of [0,1,-1]){if(!go&&!by)continue;const yaw=n.yaw+by*TURN,mid=n.yaw+by*TURN/2,x=n.x+Math.sin(mid)*STEP*go,z=n.z+Math.cos(mid)*STEP*go,[px,pz]=this.hands(x,z,yaw,h),cost=n.cost+(go>0?2:3)+Math.abs(by),next:Node={x,z,yaw,px,pz,cost,from:n},id=key(next);
    if(cost>=(best.get(id)??Infinity)||!fits(next,n))continue;best.set(id,cost);(open[cost]??=[]).push(next);}}
  return null;
 }
 private *manoeuvre(a:Actor,kit:T.Object3D,h:Handle,steps:readonly Spot[]):Script{
  for(const to of steps){const from:Spot={x:kit.position.x,z:kit.position.z,yaw:kit.rotation.y},by=turn(to.yaw-from.yaw),p=a.root.position,[ex,ez]=this.hands(to.x,to.z,to.yaw,h),far=Math.max(.02,Math.hypot(to.x-from.x,to.z-from.z),Math.hypot(ex-p.x,ez-p.z));let u=0,wait=0;
   while(u<1){const dt=yield,e=Math.min(1,u+SITE_WALK*.7*dt/far),x=from.x+(to.x-from.x)*e,z=from.z+(to.z-from.z)*e,yaw=from.yaw+by*e,[ax,az]=this.hands(x,z,yaw,h);this.heldBy.delete(kit);
    if(this.blocked(a,kit,x,z,ax,az)){this.still(a,kit,h);/* somebody has moved since: look again */if((wait+=dt)>STAND)return;continue;}wait=0;u=e;this.set(a,kit,h,x,z,yaw);}}
 }
 private hands(x:number,z:number,yaw:number,h:Handle):Point{const r=h.back+.4;return [x-Math.sin(yaw)*r,z-Math.cos(yaw)*r];}
 /** The quickest corner either of them can take together at a walk. */
 override *roll(a:Actor,kit:T.Object3D,h:Handle,corners:readonly Point[],_speed:number,backwards=false,stop=true,hold=()=>false):Script{
  let track=new Track([[kit.position.x,kit.position.z],...corners]),stuck=0;const extra=backwards?PI:0,arm=h.back+.4,p=a.root.position;let d=0,yaw=kit.rotation.y;
  while(d<track.length){
   const dt=yield;this.heldBy.delete(kit);if(hold()){this.still(a,kit,h);continue;}const most=SITE_WALK*dt,ease=(stop?Math.min(1,.4+(track.length-d)*1.5):1)*Math.min(1,.45+d*1.6);let go=most*ease,q=track.at(d),to=yaw,hand:Point=[p.x,p.z],fits=false;
   for(let i=0;i<7&&!fits;i++){const e=Math.min(track.length,d+go);q=track.at(e);const off=turn(q.yaw+extra-yaw);to=yaw+Math.sign(off)*Math.min(Math.abs(off)*Math.min(1,dt*7),most*.75/arm);hand=this.hands(q.x,q.z,to,h);fits=Math.hypot(hand[0]-p.x,hand[1]-p.z)<=most*1.05;if(!fits)go*=.6;}
   if(this.blocked(a,kit,q.x,q.z,hand[0],hand[1])){this.still(a,kit,h);stuck=this.standoff(kit)?stuck+dt:0;if(stuck>STAND){stuck=0;const way=this.wayOut(a,kit,h,track,d,extra);if(way){yield* this.manoeuvre(a,kit,h,way.steps);track=way.then;d=0;yaw=kit.rotation.y;}}continue;}stuck=0;d=Math.min(track.length,d+go);yaw=to;this.set(a,kit,h,q.x,q.z,yaw);
  }
  yield* this.swing(a,kit,h,track.at(track.length).yaw+extra);
 }
 override *swing(a:Actor,kit:T.Object3D,h:Handle,to:number):Script{
  const {x,z}=kit.position,arm=h.back+.4;
  while(true){const off=turn(to-kit.rotation.y);this.heldBy.delete(kit);if(Math.abs(off)<1e-3){this.set(a,kit,h,x,z,to);return;}const dt=yield,yaw=kit.rotation.y+Math.sign(off)*Math.min(Math.abs(off),SITE_WALK*.85*dt/arm,Math.max(.4,Math.abs(off)*6)*dt),[ax,az]=this.hands(x,z,yaw,h);
   if(this.blocked(a,kit,x,z,ax,az))this.still(a,kit,h);else this.set(a,kit,h,x,z,yaw);}
 }
}
