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
export type Round={x:number;z:number;/** nearest anybody's middle may come */r:number;vx:number;vz:number;/** a unit: half its size */half?:number};
export type Around={/** half the size of a unit, if it is not a flame unit */half?:(o:T.Object3D)=>number;/** something long across the arms: needs a wider berth */wide?:(a:Actor)=>boolean;/** units standing on the ground, or being pushed */units:()=>readonly T.Object3D[];walls:readonly Block[]};
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const within=(x:number,z:number,b:Block,m=WALL)=>x>b.x0-m&&x<b.x1+m&&z>b.z0-m&&z<b.z1+m;
const WAYS=[0,.25,-.25,.5,-.5,.8,-.8,1.15,-1.15,1.6,-1.6,2.2,-2.2];
export class MatchMoves extends RiversideMoves{
 private readonly seen=new Map<T.Object3D,{x:number;z:number;vx:number;vz:number}>();
 constructor(verbs:CrewVerbs,crew:readonly Actor[],loaded:ReadonlySet<Actor>,site:Site,private readonly round:Around){super(verbs,crew,loaded,site);}
 /** How everybody is moving, from where they were a step ago. */
 watch(dt:number){for(const o of [...this.crew.map(a=>a.root),...this.round.units()]){const p=o.position,w=this.seen.get(o);if(!w){this.seen.set(o,{x:p.x,z:p.z,vx:0,vz:0});continue;}const k=1/Math.max(dt,.001),vx=(p.x-w.x)*k,vz=(p.z-w.z)*k,far=Math.hypot(vx,vz)>5;Object.assign(w,{x:p.x,z:p.z,vx:far?0:vx,vz:far?0:vz});}}
 private half(o:T.Object3D){return this.round.half?.(o)??HALF;}
 private near(a:Actor,own?:T.Object3D,reach=3.2):Round[]{
  const p=a.root.position,wide=(o:Actor)=>this.round.wide?.(o)?LONG:0,out:Round[]=[],add=(o:T.Object3D,r:number,half?:number)=>{const q=o.position;if(Math.abs(q.x-p.x)>reach||Math.abs(q.z-p.z)>reach)return;const w=this.seen.get(o);out.push({x:q.x,z:q.z,r,vx:w?.vx??0,vz:w?.vz??0,half});};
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
  for(const on of [.9,1.6,2.6,4])for(const r of [.3,.25]){const u=Math.min(track.length,d+on),q=track.at(u),way=pedestrianRoute({x:p.x,z:p.z},{x:q.x,z:q.z},solids(r),r);if(!way)continue;
   const rest:Point[]=[];for(let k=u+.4;k<track.length;k+=.4){const t=track.at(k);rest.push([t.x,t.z]);}const e=track.at(track.length);return new Track([[p.x,p.z],...way.map(w=>[w.x,w.z] as Point),...rest,[e.x,e.z]],.2);}
  return null;
 }
 /** Would this step take the unit, or whoever has hold of it, into somebody? */
 private blocked(a:Actor,kit:T.Object3D,x:number,z:number,ax:number,az:number){
  const k=kit.position,p=a.root.position,mine=this.half(kit);if(k.y>.13)return false;
  for(const o of this.near(a,kit)){const c=Math.hypot(o.x-x,o.z-z),m=Math.hypot(o.x-ax,o.z-az);if(c<(o.half?mine+o.half+GAP:mine+BODY)&&c<Math.hypot(o.x-k.x,o.z-k.z)-1e-6||m<o.r&&m<Math.hypot(o.x-p.x,o.z-p.z)-1e-6)return true;}return false;
 }
 /** Room for this person to take that step. */
 free(a:Actor,x:number,z:number){const p=a.root.position;return !this.near(a).some(o=>{const d=Math.hypot(o.x-x,o.z-z);return !o.half&&d<o.r&&d<Math.hypot(o.x-p.x,o.z-p.z)-1e-6;});}
 private hands(x:number,z:number,yaw:number,h:Handle):Point{const r=h.back+.4;return [x-Math.sin(yaw)*r,z-Math.cos(yaw)*r];}
 /** The quickest corner either of them can take together at a walk. */
 override *roll(a:Actor,kit:T.Object3D,h:Handle,corners:readonly Point[],_speed:number,backwards=false,stop=true,hold=()=>false):Script{
  const track=new Track([[kit.position.x,kit.position.z],...corners]),extra=backwards?PI:0,arm=h.back+.4,p=a.root.position;let d=0,yaw=kit.rotation.y;
  while(d<track.length){
   const dt=yield;if(hold()){this.still(a,kit,h);continue;}const most=SITE_WALK*dt,ease=(stop?Math.min(1,.4+(track.length-d)*1.5):1)*Math.min(1,.45+d*1.6);let go=most*ease,q=track.at(d),to=yaw,hand:Point=[p.x,p.z],fits=false;
   for(let i=0;i<7&&!fits;i++){const e=Math.min(track.length,d+go);q=track.at(e);const off=turn(q.yaw+extra-yaw);to=yaw+Math.sign(off)*Math.min(Math.abs(off)*Math.min(1,dt*7),most*.75/arm);hand=this.hands(q.x,q.z,to,h);fits=Math.hypot(hand[0]-p.x,hand[1]-p.z)<=most*1.05;if(!fits)go*=.6;}
   if(this.blocked(a,kit,q.x,q.z,hand[0],hand[1])){this.still(a,kit,h);continue;}d=Math.min(track.length,d+go);yaw=to;this.set(a,kit,h,q.x,q.z,yaw);
  }
  yield* this.swing(a,kit,h,track.at(track.length).yaw+extra);
 }
 override *swing(a:Actor,kit:T.Object3D,h:Handle,to:number):Script{
  const {x,z}=kit.position,arm=h.back+.4;
  while(true){const off=turn(to-kit.rotation.y);if(Math.abs(off)<1e-3){this.set(a,kit,h,x,z,to);return;}const dt=yield,yaw=kit.rotation.y+Math.sign(off)*Math.min(Math.abs(off),SITE_WALK*.85*dt/arm,Math.max(.4,Math.abs(off)*6)*dt),[ax,az]=this.hands(x,z,yaw,h);
   if(this.blocked(a,kit,x,z,ax,az))this.still(a,kit,h);else this.set(a,kit,h,x,z,yaw);}
 }
}
