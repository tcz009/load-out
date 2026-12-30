import * as T from 'three';
import {walkPhase} from '../barrier/mojo-motion';
import type {CrewActor} from '../barrier/section-carry';
import type {Way} from '../render/arrivals/crew-turns-up';
import {planWalk,type StepPoint} from '../render/crew-steps';
/** How Rosa turns up on the Rubbish Round: over from the bar with the last cup of the night in one hand. It goes in the clean bin, and then they turn round and say so. */
const ease=(u:number)=>{const k=Math.max(0,Math.min(1,u));return k*k*(3-2*k);},V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Seconds to reach out over the bin, let it fall, and come round. */
const REACH=.7,FALL=.45,ROUND=.9,RIM=1.02;
/** Wrist: carried, out over the bin, and hanging. */
const HELD=V(-.2,1.06,.3),OVER=V(-.05,1.2,.52),REST=V(-.25,.84,.04);
export class CupInTheBin implements Way{
 readonly seconds:number;readonly cup=new T.Group();private readonly walk;private readonly bin:number;private readonly made:{dispose():void}[]=[];
 constructor(route:readonly StepPoint[],private readonly at:StepPoint,private readonly face:number){
  const [a,b]=route,end=route[route.length-1];this.bin=Math.atan2(at.x-end.x,at.z-end.z);this.walk=planWalk(route,Math.atan2(b.x-a.x,b.z-a.z),this.bin);this.seconds=this.walk.seconds+REACH+FALL+ROUND;
  const g=new T.CylinderGeometry(.043,.032,.115,18,1,true),m=new T.MeshStandardMaterial({color:0xd8382f,roughness:.5,side:T.DoubleSide}),f=new T.CircleGeometry(.032,18).rotateX(-Math.PI/2).translate(0,-.056,0);this.made.push(g,m,f);this.cup.add(new T.Mesh(g,m),new T.Mesh(f,m));this.cup.visible=false;
 }
 place(actor:CrewActor,time:number){
  const f=this.walk.at(time),t=time-this.walk.seconds,out=ease(t/REACH),back=ease((t-REACH)/.6),round=ease((t-REACH-FALL)/ROUND),r=actor.root;
  r.position.set(f.x,0,f.z);r.rotation.set(0,(t>0?this.bin:f.yaw)+turned(this.face-this.bin)*round,0);
  const hand=HELD.clone().lerp(OVER,out).lerp(REST,back);if(back<1)actor.pose(walkPhase(f.gone),f.moving,0,1-back,1,{hands:[hand,V(.25,.84,.04)],one:true});else actor.pose(0,false,0,0);
  const drop=t-REACH,c=this.cup;c.visible=drop<FALL&&time>0;if(!c.visible)return;r.updateMatrixWorld(true);
  if(drop<0)c.position.copy(r.localToWorld(hand.clone().add(V(.035,.035,.085))));else{const p=r.localToWorld(OVER.clone().add(V(.035,.035,.085))),u=drop/FALL;c.position.set(p.x+(this.at.x-p.x)*u,p.y+.25*u-(p.y+.25-RIM+.25)*u*u,p.z+(this.at.z-p.z)*u);}
  c.rotation.set(drop>0?drop*5:0,r.rotation.y,0);
 }
 dispose(){this.cup.removeFromParent();for(const o of this.made)o.dispose();}
}
