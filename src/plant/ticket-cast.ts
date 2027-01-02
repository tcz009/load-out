import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {place,type Hold} from '../hoists/truss-cast';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewActor,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {ARM,HOLDS,bestStand,targetOf,type Stance,type Target} from './lamp-stand';
import type {CrewWalk} from '../barrier/section-carry';
/** The people of the two driven tickets and the two lamp jobs as the approved 3D crew, nobody twice: Terry drives the forklift and Maya
 * sees it in; the rigger is up on the scissor lift (ticket and Lamp Focus) and in the cherry picker's basket (Roof Lamps), where Colin is
 * the banksman; Jake walks through with a trunk in all of them. */
export const TICKET_CREW={forklift:['maya','jake'],scissor:['rigger','jake'],roof:['rigger','jake','colin'],telehandler:['maya'],crane:['colin'],height:['rigger','jake']} as const satisfies Record<string,readonly CrewSkinId[]>;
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
/** The free floor of a platform: how far across they can go, how far to the front rail and back; the control box takes the front past `box`, and beside it they stay behind `behind`. */
export type Room={x:number;z:number;box:number;behind:number;least:number;/** where along the lamp a hand goes at the end of it behind its arms */back:number;/** the rail they reach over */rail?:{z:number;y:number}};
/** The scissor lift's platform. */
export const LIFT_ROOM:Room={x:.37,z:.8,box:.05,behind:.6,least:.2,back:-.13};
export type Frame={x:number;z:number;heading:number;/** what they stand on */floor:number};
export type AtLamp=Stance&{holds:[Hold,Hold];/** both hands get there: nothing is worked on before */ok:boolean};
/** At the lamp on the platform: where to stand, as the platform sees it, and both hands flat on its sides, right one first. `yaw` is the way the lamp points; `was` the last picture's, so that nobody shuffles to and fro. */
export function atLamp(tilt:T.Object3D,p:Frame,yaw:number,was:AtLamp|null=null,room=LIFT_ROOM,/** they are on their way with it in their hands: stand here, and no hand changes its place */carry:Stance|null=null,/** where the left hand takes a plug */plug:Target['plug']=null):AtLamp{
 const at=carry??bestStand(targetOf(tilt,yaw,plug),p,room,was),c=Math.cos(p.heading),s=Math.sin(p.heading),look=at.yaw,f=.1,fx=at.x+Math.sin(look)*f,fz=at.z+Math.cos(look)*f,from=V(p.x+fx*c+fz*s,p.floor+1.24,p.z-fx*s+fz*c);
 /* the line of their own shoulders */const body=V(Math.cos(p.heading+look),0,-Math.sin(p.heading+look)),two=HOLDS[at.hold].at(room.back).map(q=>({at:tilt.localToWorld(V(q.across,q.up,q.along)),palm:V(-q.n.across,-q.n.up,0).transformDirection(tilt.matrixWorld)}));
 if(two[0].at.dot(body)>two[1].at.dot(body))two.reverse();
 // Fingers the way the arm comes, elbows down and a little in: nothing bends into the lamp.
 const holds=two.map((q,i):Hold=>{const m=i?1:-1,arm=q.at.clone().sub(from).addScaledVector(body,-m*.157);return {...onSkin('flat',i===0,q.at,q.palm,arm),elbow:V(0,-1,0).addScaledVector(body,-m*.5)};}) as [Hold,Hold];
 return {x:at.x,z:at.z,yaw:look,lean:at.lean,hold:at.hold,reach:at.reach,for:at.for,holds,ok:at.reach<ARM+.02};
}
