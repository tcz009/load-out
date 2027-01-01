import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {place,type Hold} from '../hoists/truss-cast';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewActor,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {LIFT} from '../scissor/scissor-motion';
import type {CrewWalk} from '../barrier/section-carry';
/** The people of the two driven tickets and the two lamp jobs as the approved 3D crew, nobody twice: Terry drives the forklift and Maya
 * sees it in; the rigger is up on the scissor lift (ticket and Lamp Focus) and in the cherry picker's basket (Roof Lamps), where Colin is
 * the banksman; Jake walks through with a trunk in all of them. */
export const TICKET_CREW={forklift:['maya','jake'],scissor:['rigger','jake'],roof:['rigger','jake','colin']} as const satisfies Record<string,readonly CrewSkinId[]>;
/** How fast somebody with a trunk turns round, in radians a second. */
export const ABOUT_TURN=4.1;
export type TicketModels=readonly (CrewTemplate|null)[];
export const loadTicketCrew=(machine:keyof typeof TICKET_CREW):Promise<TicketModels>=>Promise.all(TICKET_CREW[machine].map(loadCrewSkin));
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export class TicketCast{
 private readonly people:CrewCast;private went=0;
 constructor(private readonly machine:keyof typeof TICKET_CREW,private readonly actors:readonly CrewActor[],models:TicketModels,audio:AudioEngine){
  this.people=new CrewCast(audio);TICKET_CREW[machine].forEach((who,i)=>this.people.add(who,actors[i],models[i]??null,11+i*13));
 }
 /** Without a model the plain figure stays, and this is null. */
 skin(i:0|1|2){const who:CrewSkinId|undefined=TICKET_CREW[this.machine][i as 0|1];return who?this.people.skin(who):null;}
 /** Whoever walks through, with the trunk between their two hands. */
 trunk(walk:CrewWalk,at:{x:number;z:number;yaw:number},trunk:T.Object3D,half:T.Vector3){
  const c=trunkHeld(at.x,at.z,at.yaw,half),skin=this.skin(1);trunk.position.copy(c.mid).setY(c.mid.y-half.y);trunk.rotation.y=at.yaw;
  if(skin)place(walk,skin,at,0,c.holds,0,walk.dt);else{const a=this.actors[1];a.root.position.set(at.x,0,at.z);a.root.rotation.y=at.yaw;walk.pose(a,0,1,.98);}
 }
 /** The crew member crossing, `dt` of the job later: round at a person's pace, never in one go. */
 cross(walk:CrewWalk,c:{x:number;z:number;heading:number},trunk:T.Object3D,half:T.Vector3,dt:number){const yaw=this.actors[1].root.rotation.y,by=Math.atan2(Math.sin(c.heading-yaw),Math.cos(c.heading-yaw));walk.dt=dt;this.trunk(walk,{x:c.x,z:c.z,yaw:yaw+T.MathUtils.clamp(by,-dt*ABOUT_TURN,dt*ABOUT_TURN)},trunk,half);}
 /** They put the trunk down out of the picture: both hands are free. */
 free(walk:CrewWalk,i:0|1){const skin=this.skin(i);if(skin){const r=skin.actor.root;place(walk,skin,{x:r.position.x,z:r.position.z,yaw:r.rotation.y,floor:r.position.y},0,null,0,walk.dt);}}
 /** The job's own time, as much of it as went by since the last picture. */
 pass(dt:number){this.went+=dt;}
 /** Once a picture, when everybody stands where they are drawn. */
 draw(dt:number,camera:T.PerspectiveCamera,dots:number){this.people.update(dt,camera,dots,this.went);this.went=0;}
 dispose(){this.people.dispose();}
}
/** Half of a thing's own size, as it is drawn. */
export const halfOf=(o:T.Object3D)=>new T.Box3().setFromObject(o).getSize(V()).multiplyScalar(.5);
/** One of the shared holds with the skin of the palm on the thing itself. `palm`: the way it faces, `fingers`: the way they point. */
function onSkin(hold:'flat',right:boolean,at:T.Vector3,palm:T.Vector3,fingers:T.Vector3):Hold{const f=fingers.clone().addScaledVector(palm,-fingers.dot(palm)).normalize();return {pose:'Flat',hold,at,from:f.clone().negate(),thumb:right?f.clone().cross(palm):palm.clone().cross(f)};}
/** A trunk in front of somebody, between two flat hands on the handles of its ends. `half` is half its size as drawn, `up` how high its handles are above its lowest point. */
const CARRY={mid:.98,out:.2,up:.13,back:.05} as const;
export function trunkHeld(x:number,z:number,u:number,half:T.Vector3){
 const f=V(Math.sin(u),0,Math.cos(u)),across=V(Math.cos(u),0,-Math.sin(u)),mid=V(x,CARRY.mid,z).addScaledVector(f,half.z+CARRY.out),end=(m:number)=>onSkin('flat',m<0,mid.clone().addScaledVector(across,m*half.x).addScaledVector(f,-CARRY.back).setY(mid.y-half.y+CARRY.up),across.clone().multiplyScalar(-m),f.clone().setY(-.3));
 return {mid,holds:[end(-1),end(1)] as [Hold,Hold]};
}
/** The lamp's round body in its own measure: how far out its sides are, and where hands go along it, behind its arms or in front of them.
 * `far` and `near`: how far from it somebody stands when it is low, and when it is right up over them. `z`: at the front rail, as in Truss and Hoists, which is only free as far across as `box`; `behind` the control box there is less room. */
const LAMP={side:.092,low:-.03,back:-.13,front:.138} as const,SHOULDER={x:.157,y:1.24,z:.1} as const;
export type Room={far:number;near:number;x:number;z:number;box:number;behind:number;/** and how far back they can go */least:number;/** how far off a hand still gets there */arm:number;/** where along the lamp a hand goes at the end of it nearest them */back:number;/** middle of the top rail in front of them, and how far along it hands go */rail:{x:number;y:number;z:number};/** no room to walk round a lamp, and a rail right in front: it is both hands on the lamp or both on the rail */tight:boolean;/** most they lean further out for a lamp that is a way off */over:number};
/** How far from a lamp somebody stands when it is low, and when it is right up over them. */
export const LAMP_OUT={far:.45,near:.15} as const;
const LIFT_ROOM:Room={...LAMP_OUT,x:.37,z:.8,box:.05,behind:.6,least:-9,arm:.525,back:LAMP.back,rail:{x:.42,y:LIFT.rail-.03,z:LIFT.long-.045},tight:false,over:0};
export type Frame={x:number;z:number;heading:number;/** what they stand on */floor:number};
/** Where to stand for a lamp with its middle here, as the platform sees it. */
export function standAt(mid:T.Vector3,p:Frame,yaw:number,was:{x:number;z:number}|null=null,room=LIFT_ROOM){
 const c=Math.cos(p.heading),s=Math.sin(p.heading),dx=mid.x-p.x,dz=mid.z-p.z,x=dx*c-dz*s,z=dx*s+dz*c,turn=Math.atan2(Math.sin(yaw-p.heading),Math.cos(yaw-p.heading)),high=T.MathUtils.smoothstep(mid.y-p.floor,1.45,1.75),off=T.MathUtils.lerp(room.far,room.near,high);
 const want={x:x-Math.sin(turn)*off,z:z-Math.cos(turn)*off},spots=([[room.box,room.z],[room.x,room.behind]] as const).map(([r,d])=>({x:T.MathUtils.clamp(want.x,-room.x,r),z:Math.max(room.least,Math.min(d,want.z))})),miss=(q:{x:number;z:number})=>Math.hypot(q.x-want.x,q.z-want.z)+(was?Math.hypot(q.x-was.x,q.z-was.z)*.2:0),at=miss(spots[1])<=miss(spots[0])?spots[1]:spots[0];
 return {x:at.x,z:at.z,yaw:Math.atan2(x-at.x,z-at.z),high};
}
/** Both hands on the top rail in front of somebody, right one first. */
export const railHolds=(p:Frame,x:number,room:Room):[Hold,Hold]=>[-1,1].map((m):Hold=>{const c=Math.cos(p.heading),s=Math.sin(p.heading),rx=T.MathUtils.clamp(x+m*.24,-room.rail.x,room.rail.x),rz=room.rail.z;return {pose:'Grip_Handle',hold:'bar',at:V(p.x+rx*c+rz*s,p.floor+room.rail.y,p.z-rx*s+rz*c),thumb:V(-m*c,0,m*s),from:V(-s,.3,-c)};}) as [Hold,Hold];
export type AtLamp={/** it points so far off to one side of them that a hand would have to go round it */aside:boolean;x:number;z:number;yaw:number;lean:number;/** hands in front of its arms */front:boolean;/** which hands are on the top rail instead */rail:[boolean,boolean];holds:[Hold,Hold]};
/** At the lamp on the platform: where to stand, as the platform sees it, and both hands flat on its sides, right one first. `yaw` is the way the lamp points; `was` the last picture's, so that hands do not hop to and fro. */
export function atLamp(tilt:T.Object3D,p:Frame,yaw:number,was:AtLamp|null=null,room=LIFT_ROOM,/** they are on their way with it in their hands: stand here, and no hand changes its place */carry:{x:number;z:number;yaw:number}|null=null):AtLamp{
 const c=Math.cos(p.heading),s=Math.sin(p.heading),mid=tilt.localToWorld(V()),free=standAt(mid,p,yaw,was,room),at=carry??free,look=at.yaw,high=free.high;
 // Whichever end of it is nearer their shoulders.
 const from=V(p.x+(at.x+Math.sin(look)*SHOULDER.z)*c+(at.z+Math.cos(look)*SHOULDER.z)*s,p.floor+SHOULDER.y,p.z-(at.x+Math.sin(look)*SHOULDER.z)*s+(at.z+Math.cos(look)*SHOULDER.z)*c),far=(o:number)=>tilt.localToWorld(V(0,0,o)).distanceTo(from),front=carry?!!was?.front:far(LAMP.front)+(was?was.front?-.05:.05:0)<far(room.back);
 const across=V(Math.cos(yaw),0,-Math.sin(yaw)),/* the line of their own shoulders */body=V(Math.cos(p.heading+look),0,-Math.sin(p.heading+look)),two=[-1,1].map(m=>({at:tilt.localToWorld(V(m*LAMP.side,LAMP.low,front?LAMP.front:room.back)),palm:V(-m,-LAMP.low/LAMP.side,0).transformDirection(tilt.matrixWorld)}));
 const aside=room.tight&&!carry&&Math.abs(Math.atan2(Math.sin(yaw-p.heading-look),Math.cos(yaw-p.heading-look)))>(was?.aside?.5:.6);
 if(two[0].at.dot(across)>two[1].at.dot(across))two.reverse();
 // Fingers the way the arm comes, elbows down and a little in: nothing bends into the lamp. A hand that cannot get there has the top rail, not the air.
 let short=0,x=at.x;const arms=[0,0],rail=[false,false] as [boolean,boolean],bar=railHolds(p,at.x,room),holds=two.map((q,i):Hold=>{const m=i?1:-1,arm=q.at.clone().sub(from).addScaledVector(body,-m*SHOULDER.x);short=Math.max(short,arm.length()-LIFT_ROOM.arm);arms[i]=arm.length();rail[i]=!carry&&arm.length()>room.arm-(was?.rail[i]?.03:0);
  if(rail[i]&&!room.tight)return bar[i];
  return {...onSkin('flat',i===0,q.at,q.palm,arm),elbow:V(0,-1,0).addScaledVector(across,-m*.5)};}) as [Hold,Hold];
 if(aside||room.tight&&!carry&&(rail[0]||rail[1]||Math.max(...arms)+.3*Math.abs(arms[0]-arms[1])>room.arm+(was?.rail[0]?-.03:.005))){rail.fill(true);/* a low one hangs over the rail: room for it */const lx=(mid.x-p.x)*c-(mid.z-p.z)*s;if(mid.y-p.floor<1.4)x=T.MathUtils.clamp(x+(x<lx?-.26:.26),-room.x,room.x);holds.splice(0,2,...railHolds(p,x,room));}
 return {aside,x,z:at.z,yaw:look,lean:.1+.2*high+Math.min(room.over,short*1.6),front,rail,holds};
}
