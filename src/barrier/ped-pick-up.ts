import * as T from 'three';
import {CrewWalk,tween,type CrewActor,type Script} from './section-carry';
import {turnTowards} from './crew-turn';
import {attachSoloKit,soloGripAt} from './solo-carry';
import {herasTurnYaw} from './heras-crew-art';
import {PED_CLEAR_Z,PED_LANE_X,pedCarryRoute,pedMarkFacing} from './ped-carry-route';
import {SITE_WALK} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
/** Five people put the peds away after the show (rule 16): four carry, one each,
 * and the fifth stays at the pack and nests every one as it lands. They come up
 * the lane in single file, so nobody ever has to pass anybody with a barrier. */
export const PED_PICK_UP_CREW=5;
const CARRIERS=PED_PICK_UP_CREW-1,GAP=1.75,GRIP=.65,LIFT=.22,EMPTY_WALK=2.1,TURN=6,EDGE_Z=10.2,V=(x:number,z:number)=>new T.Vector3(x,0,z);
/** How far along one barrier is on its way home. */
const enum At{Coming,Mark,Lane,Corner,Clear}
export type PickUpDeps={
 /** The one at the pack first, then the four who carry. */actors:readonly CrewActor[];
 slots:readonly {pos:T.Vector3;yaw:number}[];bay:T.Vector3;panel:(i:number)=>T.Group;/** where a barrier is put down for the pack */ready:(i:number)=>T.Vector3;
 /** everything solid but the crew and what they carry; `skip` is one's own barrier */solids:(skip:number|null)=>PedestrianSolid[];
 move:(a:CrewActor,to:T.Vector3,solids:readonly PedestrianSolid[],budget:number,arrive:boolean)=>boolean;still:()=>boolean;
 landed:(i:number)=>void;/** hands the barrier over to the one at the pack */nest:(i:number)=>void;/** nothing is being nested */idle:()=>boolean;
};
export class PedPickUp{
 /** Fitted barriers now in somebody's hands, or down by the pack waiting for it. */readonly away=new Set<number>();
 private at:At[];private who:CrewActor[]=[];private runs:Script[];private gait=new CrewWalk();private packReady=false;private n:number;
 constructor(private d:PickUpDeps){
  this.n=d.slots.length;this.at=Array.from({length:this.n},()=>At.Coming);const first=Math.min(CARRIERS,this.n),rank=Array.from({length:first},(_,k)=>k).sort((a,b)=>this.mark(this.slotOf(a)).z-this.mark(this.slotOf(b)).z);
  // Whoever has furthest to go walks in first.
  this.runs=[this.pack(),...Array.from({length:first},(_,c)=>this.carry(c,rank.indexOf(c)))];for(const r of this.runs)r.next();
 }
 /** Last one fitted is the first one home, so the pack nests as it came. */
 private slotOf(k:number){return this.n-1-k;}
 private mark(i:number){const s=this.d.slots[i],f=pedMarkFacing(s);return V(s.pos.x-Math.sin(f)*.4,s.pos.z-Math.cos(f)*.4);}
 private get spot(){return V(this.d.bay.x-1.65,4.8);}
 advance(dt:number){const q=dt*(this.d.still()?26:1);this.gait.dt=q;this.runs=this.runs.filter(r=>!r.next(q).done);return !this.runs.length;}
 get done(){return !this.runs.length;}
 /** People, and barriers in hand, as things to walk round; `me` is left out. */
 others(me:CrewActor|null):PedestrianSolid[]{
  const out:PedestrianSolid[]=[];for(const a of this.d.actors)if(a!==me&&a.root.visible)out.push({id:'person',x:a.root.position.x,z:a.root.position.z,halfX:.16,halfZ:.16});
  for(const i of this.away){const g=this.d.panel(i);if(this.who[i]!==me||me===null)out.push({id:'held-'+i,x:g.position.x,z:g.position.z,halfX:1.14,halfZ:.09,yaw:g.rotation.y});}return out;
 }
 private *until(a:CrewActor,ok:()=>boolean,pose=()=>this.gait.pose(a)):Script{while(!ok()){yield;pose();}}
 private *walk(a:CrewActor,to:T.Vector3,facing:number|null,skip:number|null=null):Script{
  let waited=0;while(true){const dt=yield;waited+=dt;const was=a.root.position.clone(),there=this.d.move(a,to,[...this.d.solids(skip),...this.others(a)],dt*EMPTY_WALK,facing!==null)&&Math.hypot(a.root.position.x-to.x,a.root.position.z-to.z)<(facing===null?.3:.05),m=a.root.position.clone().sub(was);
   if(there&&facing!==null)a.root.rotation.y=turnTowards(a.root.rotation.y,facing,dt,TURN);else if(m.lengthSq()>1e-8)a.root.rotation.y=turnTowards(a.root.rotation.y,Math.atan2(m.x,m.z),dt,TURN,Math.min(1,dt*9));
   this.gait.pose(a);if(there&&(facing===null||Math.abs(Math.sin((facing-a.root.rotation.y)/2))<.02)||waited>40)return;}
 }
 /** The fifth: out of the way beside the pack, and on to each barrier as soon as its carrier has stepped clear. */
 private *pack():Script{
  const a=this.d.actors[0];
  for(let k=0;k<this.n;k++){yield* this.walk(a,this.spot,Math.PI/2);this.packReady=true;yield* this.until(a,()=>this.at[k]===At.Clear);this.packReady=false;const i=this.slotOf(k);this.away.delete(i);this.d.nest(i);while(!this.d.idle())yield;}
 }
 private *carry(c:number,rank:number):Script{
  const a=this.d.actors[c+1];a.root.visible=false;let wait=rank*.5;while(wait>0)wait-=yield;
  a.root.position.copy(V(PED_LANE_X,EDGE_Z));a.root.rotation.y=Math.PI;a.root.visible=true;
  for(let k=c;k<this.n;k+=CARRIERS){
   const i=this.slotOf(k),slot=this.d.slots[i],facing=pedMarkFacing(slot),wave=Math.floor(k/CARRIERS)*CARRIERS,g=this.d.panel(i);
   if(wave){yield* this.walk(a,V(-.2+c*.75,7.4),null);yield* this.until(a,()=>this.at.slice(0,wave).every(s=>s>=At.Corner));}
   yield* this.walk(a,this.mark(i),facing);a.root.position.copy(this.mark(i));a.root.rotation.y=facing;this.at[k]=At.Mark;
   // Nobody lifts till the empty-handed are off the lane, nor steps out in front of the one before.
   const mates=this.at.slice.bind(this.at,wave,Math.min(this.n,wave+CARRIERS));
   yield* this.until(a,()=>mates().every(s=>s>=At.Mark)&&(k===0||this.at[k-1]>=At.Corner||this.at[k-1]===At.Lane&&this.who[this.slotOf(k-1)].root.position.z>a.root.position.z+GAP));
   const solids=this.d.solids(i),fromYaw=g.rotation.y,pickup={root:a.root.position.clone(),facing,routeLength:0},to=this.d.ready(i),drop=soloGripAt(to,0,solids,V(this.d.bay.x,PED_CLEAR_Z),.4,Math.PI),stages=drop&&pedCarryRoute(pickup,drop,fromYaw,true,solids);
   if(!drop||!stages)throw new Error('No way home for ped '+i);
   const hold=(up:number,crouch:number,yaw:number)=>{this.gait.pose(a,crouch,1,GRIP+up);a.root.updateMatrixWorld(true);attachSoloKit(g,a.hands,yaw,GRIP);};
   yield* tween(.35,u=>this.gait.pose(a,.08*u,u,GRIP));this.away.add(i);this.who[i]=a;this.at[k]=At.Lane;yield* tween(.45,u=>hold(LIFT*u,.08*(1-u),fromYaw));
   const ahead=()=>k?this.who[this.slotOf(k-1)]:null,clear=()=>k===0||this.at[k-1]===At.Clear;let yaw=fromYaw;
   // The one before is still on its way into the pack: stay well to the side of it.
   const short=k?this.d.ready(this.slotOf(k-1)).x+1.75:-Infinity,packed=()=>clear()&&this.d.idle();
   for(const s of stages){
    if(s.label==='round-the-pack'){yield* this.until(a,()=>clear()&&this.packReady&&this.d.idle(),()=>hold(LIFT,.05,yaw));this.at[k]=At.Corner;}
    else if(s.kind==='turn'&&Math.abs(s.facing+Math.PI/2)<.1&&a.root.position.z>PED_CLEAR_Z-.1)yield* this.until(a,()=>clear()||this.at[k-1]===At.Corner&&ahead()!.root.position.distanceTo(a.root.position)>2.4,()=>hold(LIFT,.05,yaw));
    if(s.kind==='turn'){const from=a.root.rotation.y;yield* tween(Math.max(.3,Math.abs(s.facing-s.fromFacing!)/2.6),u=>{a.root.rotation.y=herasTurnYaw(from,s.facing,u);hold(LIFT,.05,herasTurnYaw(s.fromYaw!,s.yaw,u));});yaw=s.yaw;continue;}
    yaw=s.yaw;while(true){const dt=yield,front=ahead(),at=this.at[k-1],near=front&&(at===At.Lane&&front.root.position.distanceTo(a.root.position)<GAP||at===At.Corner&&front.root.position.x>PED_LANE_X-1&&a.root.position.z>PED_CLEAR_Z-GAP-.4)||yaw!==fromYaw&&a.root.position.z>PED_CLEAR_Z-.1&&a.root.position.x<short&&!packed();
     const there=!near&&this.d.move(a,s.target,solids,dt*SITE_WALK,true)&&a.root.position.distanceTo(s.target)<.05;if(there)a.root.position.copy(s.target);hold(LIFT,.05,yaw);if(there)break;}
   }
   yield* tween(.45,u=>hold(LIFT*(1-u),.08*u,yaw));g.position.copy(to);g.rotation.y=yaw;this.d.landed(i);yield* tween(.3,u=>this.gait.pose(a,.08*(1-u),1-u,GRIP));
   // A step back facing it, then away round the outside.
   const back=a.root.position.clone().setZ(a.root.position.z+.5),from=a.root.position.clone();yield* tween(.5,u=>{a.root.position.lerpVectors(from,back,u);this.gait.pose(a);},false);
   yield* this.walk(a,V(this.d.bay.x,6.95),null);this.at[k]=At.Clear;
  }
  yield* this.walk(a,V(this.d.bay.x+.3*c,EDGE_Z),null);a.root.visible=false;
 }
}
