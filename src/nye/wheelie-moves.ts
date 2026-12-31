import type * as T from 'three';
import {V,clamp,lerp,type Actor} from '../site-service/crew-verbs';
import type {Handle} from './riverside-art';
import {RiversideMoves} from './riverside-moves';
import {LEAN,LOW,PAIR,STRAP,UNIT,slopeAt} from './wheelie-plan';
/** The riverside's way of pushing kit, for lights that take more than one: beside a mate, and bent
 * down low to shove one over the edge into a pod or to draw it in by the front. */
export type Stance={/** To the left of the middle, in metres. */side:number;/** 0 upright with hands on the lamp, 1 bent down with hands on the box. */low:number};
export class WheelMoves extends RiversideMoves{
 readonly stance=new Map<Actor,Stance>();
 /** Arms long enough to keep hold over an edge without it. */
 readonly long=new Set<Actor>();
 /** Shorter in the arm: this much closer than the others when two push. */
 readonly short=new Map<Actor,number>();
 /** Halfway down is the longest reach: a small step in for it. */
 nearer(a:Actor):number{const low=this.stance.get(a)?.low??0;return PAIR.closer+.2*low*(1-low)+(this.short.get(a)??0)*(1+13*low*low*(1-low)+3*low*(1-low));}
 /** Four wheels on whatever is under it, level or on the slope. */
 lay(kit:T.Object3D,x:number,z:number,yaw:number){const f=[Math.sin(yaw)*.3,Math.cos(yaw)*.3],y=this.ground(x,z),ahead=this.ground(x+f[0],z+f[1]),back=this.ground(x-f[0],z-f[1]);kit.rotation.order='YXZ';kit.position.set(x,(ahead+back)/2||y,z);kit.rotation.set(Math.atan2(back-ahead,.6),yaw,0);}
 protected override set(a:Actor,kit:T.Object3D,h:Handle,x:number,z:number,yaw:number){
  this.lay(kit,x,z,yaw);const f=[Math.sin(yaw),Math.cos(yaw)];
  /* Up the slope they stand further back, arms straight, and lean into it. */const off=slopeAt(z)*Math.max(0,f[1])*LEAN;
  const [ax,az]=this.behind(kit,h),side=this.stance.get(a)?.side??0,u=side/PAIR.side,/* It has gone over an edge and they have not: a bit closer behind it, or the hands come off. */drop=clamp(this.ground(ax,az)-kit.position.y,0,.15),in1=this.nearer(a)*Math.abs(u)-off+(this.long.has(a)?0:drop*.6+/* nose down over the lip: the top of it tips away from them */h.height*Math.sin(clamp(kit.rotation.x,0,.3))*.4)*(1-Math.min(1,slopeAt(z)*2)),px=ax+f[1]*side+f[0]*in1,pz=az-f[0]*side+f[1]*in1;a.root.position.set(px,this.ground(px,pz),pz);a.root.rotation.y=yaw-PAIR.turn*u;this.grip(a,kit,h,1);
 }
 /** Hands on it next to whoever has hold of it. */
 alongside(a:Actor,kit:T.Object3D,h:Handle,reach:number){this.grip(a,kit,h,reach);}
 protected override grip(a:Actor,kit:T.Object3D,h:Handle,reach:number){
  const s=this.stance.get(a);if(!s||!s.low&&!s.side){super.grip(a,kit,h,reach);return;}
  kit.updateMatrixWorld(true);const at=(n:number)=>kit.localToWorld(V(clamp(s.side,-.115,.115)+n*LOW.hand,lerp(h.height,LOW.height,s.low),lerp(-h.back,-LOW.back,s.low)));
  this.verbs.step(a,LOW.crouch*s.low,reach,lerp(h.height,LOW.height,s.low),this.verbs.wrists(a,[at(-1),at(1)]));
 }
 /** Bent over the front of it with both hands on one of its straps, `side` 1 its left; `pull` how far the strap has come. */
 strap(a:Actor,kit:T.Object3D,side:number,pull:number,down:number,reach:number){kit.updateMatrixWorld(true);const y=STRAP.height+pull*.05,at=(n:number)=>kit.localToWorld(V(side*STRAP.out+n*STRAP.hand,y,STRAP.z+pull*.05));this.verbs.step(a,STRAP.crouch*down,reach,y,this.verbs.wrists(a,[at(-1),at(1)]));}
 /** Bent down at the front of it, walking backwards: `down` is how far they have got into it. */
 draw(a:Actor,kit:T.Object3D,down:number,reach:number){kit.updateMatrixWorld(true);const at=(n:number)=>kit.localToWorld(V(n*LOW.pull,LOW.board,UNIT.l/2));this.verbs.step(a,LOW.pullCrouch*down,reach,LOW.board,this.verbs.wrists(a,[at(-1),at(1)]));}
}
