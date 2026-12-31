import * as T from 'three';
import {fuse,paintedMaterial} from '../plant/fuse';
import {walkPhase} from '../barrier/mojo-motion';
import {wrists,type CrewActor} from '../barrier/section-carry';
import type {Way} from '../render/arrivals/crew-turns-up';
import {planWalk,type StepPoint} from '../render/crew-steps';
/** How Sam turns up on Chair Clear-up: in along the store bay with the clipboard for a last look. They stop at the stacks, look them up and down, tick the sheet, and turn round to say so. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),ease=(u:number)=>{const k=Math.max(0,Math.min(1,u));return k*k*(3-2*k);},turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Seconds to look the stacks over, to tick it, and to come round. */
const LOOK=.9,TICK=1.1,ROUND=.9;
/** Wrists, right hand first: the left has the board against the forearm, the right hangs, writes, and hangs again. */
const BOARD=V(.17,1.06,.27),DOWN=V(-.25,.84,.04),PEN=V(-.03,1.17,.37);
export class LastLook implements Way{
 readonly seconds:number;readonly board=new T.Group();private readonly walk;private readonly at:number;private readonly skin=paintedMaterial(.7,0);
 readonly hands={rest:[DOWN,BOARD] as const,raised:V(-.25,1.24,.33),hold:V(0,0,1)};
 constructor(route:readonly StepPoint[],stacks:StepPoint,private readonly face:number){
  const [a,b]=route,end=route[route.length-1];this.at=Math.atan2(stacks.x-end.x,stacks.z-end.z);this.walk=planWalk(route,Math.atan2(b.x-a.x,b.z-a.z),this.at);this.seconds=this.walk.seconds+LOOK+TICK+ROUND;
  const part=(w:number,h:number,d:number,x:number,y:number,z:number,color:number)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);this.board.add(m);};
  part(.23,.32,.008,0,0,0,0x7a5636);part(.205,.275,.004,0,-.012,.006,0xf3f1ea);part(.1,.026,.016,0,.146,.008,0xaeb6bd);for(let i=0;i<6;i++){part(.12,.005,.002,.02,.09-i*.036,.009,0x9aa3ab);part(.014,.014,.002,-.075,.09-i*.036,.009,0x3b8f5a);}
  fuse(this.board,this.skin);this.board.visible=false;
 }
 place(actor:CrewActor,time:number){
  const f=this.walk.at(time),t=time-this.walk.seconds,write=ease((t-LOOK)/.35)*ease((LOOK+TICK-t)/.35),r=actor.root;r.position.set(f.x,0,f.z);r.rotation.set(0,(t>0?this.at:f.yaw)+turned(this.face-this.at)*ease((t-LOOK-TICK)/ROUND),0);
  const pen=PEN.clone();if(write>.9)pen.add(V(Math.sin(t*17)*.012,Math.sin(t*11)*.02,0));const right=DOWN.clone().lerp(pen,write);if(f.moving)right.z+=Math.sin(walkPhase(f.gone))*.12;
  actor.pose(walkPhase(f.gone),f.moving,0,1,1,{hands:[right,BOARD.clone()]});r.updateMatrixWorld(true);
  // Across the left forearm, tipped back to be read, and it goes with them.
  this.board.visible=time>0;this.board.position.copy(r.localToWorld(V(.09,1.16,.35)));this.board.rotation.set(-.85,r.rotation.y+Math.PI,0,'YXZ');
 }
 dispose(){this.board.removeFromParent();this.board.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});this.skin.dispose();}
}
