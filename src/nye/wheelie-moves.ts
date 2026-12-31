import type * as T from 'three';
import {V,clamp,lerp,type Actor} from '../site-service/crew-verbs';
import type {Handle} from './riverside-art';
import {RiversideMoves} from './riverside-moves';
import {LOW,PAIR,UNIT} from './wheelie-plan';
/** The riverside's way of pushing kit, for lights that take more than one: beside a mate, and bent
 * down low to shove one over the edge into a pod or to draw it in by the front. */
export type Stance={/** To the left of the middle, in metres. */side:number;/** 0 upright with hands on the lamp, 1 bent down with hands on the box. */low:number};
export class WheelMoves extends RiversideMoves{
 readonly stance=new Map<Actor,Stance>();
 protected override set(a:Actor,kit:T.Object3D,h:Handle,x:number,z:number,yaw:number){
  const f=[Math.sin(yaw),Math.cos(yaw)],y=this.ground(x,z),ahead=this.ground(x+f[0]*.3,z+f[1]*.3),back=this.ground(x-f[0]*.3,z-f[1]*.3);
  kit.rotation.order='YXZ';kit.position.set(x,(ahead+back)/2||y,z);kit.rotation.set(Math.atan2(back-ahead,.6),yaw,0);
  const [ax,az]=this.behind(kit,h),side=this.stance.get(a)?.side??0,u=side/PAIR.side,in1=PAIR.closer*Math.abs(u),px=ax+f[1]*side+f[0]*in1,pz=az-f[0]*side+f[1]*in1;a.root.position.set(px,this.ground(px,pz),pz);a.root.rotation.y=yaw-PAIR.turn*u;this.grip(a,kit,h,1);
 }
 /** Hands on it next to whoever has hold of it. */
 alongside(a:Actor,kit:T.Object3D,h:Handle,reach:number){this.grip(a,kit,h,reach);}
 protected override grip(a:Actor,kit:T.Object3D,h:Handle,reach:number){
  const s=this.stance.get(a);if(!s||!s.low&&!s.side){super.grip(a,kit,h,reach);return;}
  kit.updateMatrixWorld(true);const at=(n:number)=>kit.localToWorld(V(clamp(s.side,-.115,.115)+n*LOW.hand,lerp(h.height,LOW.height,s.low),lerp(-h.back,-LOW.back,s.low)));
  this.verbs.step(a,LOW.crouch*s.low,reach,lerp(h.height,LOW.height,s.low),this.verbs.wrists(a,[at(-1),at(1)]));
 }
 /** Bent down at the front of it, walking backwards: `down` is how far they have got into it. */
 draw(a:Actor,kit:T.Object3D,down:number,reach:number){kit.updateMatrixWorld(true);const at=(n:number)=>kit.localToWorld(V(n*LOW.pull,LOW.board,UNIT.l/2));this.verbs.step(a,LOW.pullCrouch*down,reach,LOW.board,this.verbs.wrists(a,[at(-1),at(1)]));}
}
