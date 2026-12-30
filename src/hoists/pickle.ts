import * as T from 'three';
import {paintedGeometry} from '../plant/fuse';
/** The pickle: a small control on a lead, plugged into the hoist control. It lies on the control until the
 * rigger is there to run the motors, then it is in their right hand and its buttons go in as the motors run.
 * The owner: the rigger uses a pickle or the controller. GUESS: at this control they have both. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** How much larger than life, like the other hand kit; which way its top leans from the holder; the part the hand goes round, below its middle. */
export const PICKLE={scale:1.15,lean:.3,grip:-.03,/** half its thickness, lying down */flat:.0215,press:.0028} as const;
/** The control box as the hall draws it: half its width, its top, half its depth, and the top of the case it stands on. */
export const DESK={x:.301,y:1.054,z:.22,case:.945} as const;
export type Pose={at:T.Vector3;turn:T.Quaternion};
type Spot={x:number;z:number};
/** In the hand, beside the control, its buttons up towards the face of whoever stands there. */
export const inHand=(c:Spot):Pose=>({at:V(c.x+.17,1.15,c.z+.3),turn:new T.Quaternion().setFromEuler(new T.Euler(-PICKLE.lean,-.3,0,'YXZ'))});
/** Lying on top of the control, buttons up. */
export const onDesk=(c:Spot):Pose=>({at:V(c.x+.17,DESK.y+PICKLE.flat*PICKLE.scale,c.z+.03),turn:new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,.25))});
/** Where its lead goes in at the bottom, and the plug in the side of the control. */
const HEEL=-.109;
export const plugAt=(c:Spot)=>V(c.x+DESK.x+.004,1,c.z+.06);
/** The lead: out of the heel, over the side of the control, a slack bend lying on the case and up into the plug. */
export function leadWay(p:Pose,c:Spot){
 const down=V(0,-1,0).applyQuaternion(p.turn),a=p.at.clone().addScaledVector(V(0,HEEL,0).applyQuaternion(p.turn),PICKLE.scale),b=plugAt(c),out=b.clone().add(V(.05,0,0)),far=a.clone().addScaledVector(down,.05),on=(x:number,y:number,z:number)=>V(c.x+x,y,c.z+z);
 const rest=[on(.35,DESK.case+.012,.17),on(.366,DESK.case+.012,.11),out,b];
 // Lying down: along the top first, and over the edge.
 return far.x<c.x+DESK.x&&far.z<c.z+DESK.z&&far.y<DESK.y+.05?[a,far.setY(DESK.y+.007),on(.27,DESK.y+.012,.19),on(.33,DESK.y-.004,.2),...rest]:[a,far,on(.325,DESK.y-.055,.255),...rest];
}
export const LEAD=.0046;
export const leadCurve=(p:Pose,c:Spot)=>new T.CatmullRomCurve3(leadWay(p,c),false,'centripetal');
export class Pickle{
 readonly root=new T.Group();private body=new T.Group();private buttons:T.Mesh[]=[];private lead:T.Mesh;private u=0;private key='';private rest:number[]=[];
 constructor(art:T.Group,paint:T.Material,private at:Spot){
  const src=art.getObjectByName('pickle');if(!src)throw Error('Pickle art has changed');
  // The art lies on its back in the box; here it is taken in its own space.
  const own=src.clone(true);own.position.set(0,0,0);own.quaternion.identity();const pressed=['button-up','button-down'].map(n=>{const b=own.getObjectByName(n);if(!b)throw Error('Pickle art has changed: '+n);return b;});
  for(const b of pressed){const at=b.position.clone();b.removeFromParent();b.position.set(0,0,0);const m=new T.Mesh(paintedGeometry(b),paint);m.position.copy(at);this.rest.push(at.z);this.buttons.push(m);}
  const m=new T.Mesh(paintedGeometry(own),paint);m.castShadow=true;this.body.add(m,...this.buttons);this.body.scale.setScalar(PICKLE.scale);
  const black=new T.MeshStandardMaterial({color:0x15171a,roughness:.75});this.lead=new T.Mesh(new T.BufferGeometry(),black);this.lead.castShadow=true;this.lead.frustumCulled=false;
  const plug=new T.Mesh(new T.CylinderGeometry(.013,.013,.05,14).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:0x8b939b,roughness:.35,metalness:.8}));plug.position.copy(plugAt(at)).add(V(.02,0,0));this.root.add(this.body,this.lead,plug);
 }
 /** `away`: how far the hand still is from its place. `run`: 1 the motors go up, -1 down. */
 sync(dt:number,held:boolean,away:T.Vector3|null,run:number){
  this.u=dt>0?Math.max(0,Math.min(1,this.u+(held?dt:-dt)/.4)):held?1:0;const e=this.u*this.u*(3-2*this.u),a=onDesk(this.at),b=inHand(this.at);if(away)b.at.add(away);
  const p={at:a.at.clone().lerp(b.at,e),turn:a.turn.clone().slerp(b.turn,e)};p.at.y+=Math.sin(e*Math.PI)*.05;this.body.position.copy(p.at);this.body.quaternion.copy(p.turn);
  this.buttons.forEach((m,i)=>{const to=this.rest[i]-(held&&run===(i?-1:1)?PICKLE.press:0);m.position.z+=(to-m.position.z)*(dt>0?Math.min(1,dt*25):1);});
  const k=[...p.at.toArray(),...p.turn.toArray()].map(n=>n.toFixed(3)).join();if(k!==this.key){this.key=k;this.lead.geometry.dispose();this.lead.geometry=new T.TubeGeometry(leadCurve(p,this.at),30,LEAD,7);}
 }
 dispose(){this.root.removeFromParent();for(const o of this.root.children)if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}for(const o of this.body.children)(o as T.Mesh).geometry.dispose();}
}
