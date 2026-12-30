import * as T from 'three';
import {walkPhase} from '../barrier/mojo-motion';
import type {CrewActor} from '../barrier/section-carry';
import type {CrewSkin} from '../render/crew-skin';
import {crewLineAt} from '../game/crew-chat';
import type {Floor} from '../render/arrivals/beats';
import {CrewTurnsUp,type Way} from '../render/arrivals/crew-turns-up';
import {planWalk,type StepPoint} from '../render/crew-steps';
import {RESTOCK_BAR} from './restock-plan';
/** The end of the Fizzy Pop Run (rule 62), and Rosa's own: over to the bar, a
 * cold bottle off the counter, and round with it in one hand and a thumb up. */
type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp,ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** Off the bar's model: its counter, seen from the front. */
export const COUNTER={x:RESTOCK_BAR.x+1.6,y:1.262,near:RESTOCK_BAR.z-1.34} as const;
/** Where the case and the bottle stand on it, and where she stands to it. */
export const CASE_AT=V(COUNTER.x-.18,COUNTER.y,COUNTER.near+.3),BOTTLE={r:.034,h:.235} as const,BOTTLE_AT=V(COUNTER.x+.2,COUNTER.y,COUNTER.near+.06);
const STAND:StepPoint={x:COUNTER.x+.06,z:COUNTER.near-.34},FACING=2.62,/** where she holds it, in her own space */HOLD=V(.17,1.13,.33);
const REACH=.55,LIFT=.6,THUMB_SHOT=1.8;
export class TakesABottle implements Way{
 readonly seconds:number;private walk;private turn;private at=V(0,0,0);
 constructor(from:StepPoint&{yaw:number},private bottle:T.Object3D,private skin:()=>CrewSkin|null){this.walk=planWalk([from,STAND],from.yaw,0);this.turn=planWalk([STAND],0,FACING);this.seconds=this.walk.seconds+REACH+LIFT+this.turn.seconds;}
 place(a:CrewActor,time:number){
  const w=this.walk,t=time-w.seconds,f=t<REACH+LIFT?w.at(time):{...this.turn.at(t-REACH-LIFT),gone:w.length};a.root.position.set(f.x,0,f.z);a.root.rotation.set(0,f.yaw,0);a.root.updateMatrixWorld();
  const on=ease(t/REACH),up=ease((t-REACH)/LIFT),mid=this.at.copy(BOTTLE_AT).setY(BOTTLE_AT.y+BOTTLE.h/2);if(up>0){const h=a.root.localToWorld(HOLD.clone());mid.lerp(h,up);mid.y+=.05*Math.sin(Math.PI*up);}
  this.bottle.position.copy(mid);const l=a.root.worldToLocal(mid.clone()),s=this.skin();
  if(s){const g=s.grips.L;g.weight=on;g.at.copy(l);g.along.set(0,1,0);a.pose(walkPhase(f.gone),f.moving,0,0);}
  else a.pose(walkPhase(f.gone),f.moving,0,on,1,{hands:[V(-.2,.85,.03),l]});
 }
 get hands(){return {rest:[V(-.2,.85,.03),HOLD.clone()] as const,raised:V(-.25,1.24,.33),hold:V(0,1,0)};}
}
/** One bottle out of the open case. No brand on it. */
export function makeBottle():T.Group{
 const {r,h}=BOTTLE,g=new T.Group(),line=[[0,0],[r*.92,0],[r,.01],[r,h*.6],[r*.8,h*.7],[r*.4,h*.8],[r*.38,h*.93]].map(([x,y])=>new T.Vector2(x,y-h/2)),
  pop=new T.Mesh(new T.LatheGeometry(line,18),new T.MeshStandardMaterial({color:0xff8a1f,roughness:.3})),wrap=new T.Mesh(new T.CylinderGeometry(r*1.015,r*1.015,h*.22,18,1,true),new T.MeshStandardMaterial({color:0xfff3dc,roughness:.6})),cap=new T.Mesh(new T.CylinderGeometry(r*.44,r*.44,h*.08,14),new T.MeshStandardMaterial({color:0x2f8f5b,roughness:.5}));
 wrap.position.y=-h*.14;cap.position.y=h*.46;g.add(pop,wrap,cap);g.traverse(o=>{o.castShadow=true;});g.position.copy(BOTTLE_AT).y+=h/2;return g;
}
export class BarOpens{
 readonly way:TakesABottle;readonly turn:CrewTurnsUp;
 constructor(private rosa:CrewActor,from:StepPoint&{yaw:number},bottle:T.Object3D,skin:()=>CrewSkin|null,floor:Floor,reducedMotion:boolean){this.way=new TakesABottle(from,bottle,skin);this.turn=new CrewTurnsUp(rosa,this.way,{floor,line:crewLineAt('restock','bar-open'),skin,reducedMotion,shown:true});}
 get done(){const t=this.turn;return t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT;}
 /** Along the front of the bar, then face to face. */
 shot(tall:boolean):Shot{const p=this.rosa.root.position,far=this.turn.here?0:clamp(Math.hypot(p.x-STAND.x,p.z-STAND.z)/4,0,1),d=(tall?3:2.6)+far*.6;return {eye:V(STAND.x+Math.sin(FACING)*d+.2,1.5+far*.3,STAND.z+Math.cos(FACING)*d),target:V(p.x,tall?1.12:1.2,p.z),fov:(tall?42:38)+far*12};}
 dispose(){this.turn.dispose();}
}
