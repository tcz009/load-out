import * as T from 'three';
import {CrewSkin,type CrewActor,type CrewSkinId,type CrewTemplate,type Sat} from '../render/crew-skin';
/** Who can be seen driving a forklift: an approved 3D person, sat in the cab with their own hands on the steering knob and the
 * levers. Nothing of the person is changed; only the way they sit and hold is worked out here. */
export type DriverId=Exclude<CrewSkinId,'dj'>;
/** What the player sees of their own arms from the seat, so that they are plainly the driver's. */
export type DriverLook={sleeve:number;skin:number;watch:boolean;/** The hip joints over the seat, how far they sit forward of the back of it, and how far the boots are apart. */sit:number;ahead:number;apart:number;slouch?:number;/** only for trucks the crew drive */crew?:true};
/** Colours read off each person's own picture. */
export const DRIVERS:Partial<Record<CrewSkinId,DriverLook>>={
 terry:{sleeve:0x3a3b49,skin:0xe8b395,watch:false,sit:.078,ahead:.195,apart:.135},
 rigger:{sleeve:0x1b1c1f,skin:0xe3a585,watch:false,sit:.115,ahead:.225,apart:.135},
 colin:{sleeve:0x8f2420,skin:0xdc9b78,watch:false,sit:.13,ahead:.285,apart:.16,slouch:.30},
 // Behind the wheel of trucks the crew drive. Sat a little further forward with the back let go, as people do on a long shift: that is what gets
 // them under the roof as they are. Not measured leaning out or on the mast levers, so not for the player's own truck.
 maya:{sleeve:0x2d3a55,skin:0xa86a48,watch:false,sit:0.08,ahead:0.21,apart:0.13,slouch:0.21,crew:true},
 sam:{sleeve:0x2c3440,skin:0xd99a78,watch:false,sit:0.04,ahead:0.266,apart:0.14,slouch:0.53,crew:true},
 dj:{sleeve:0x1c1c20,skin:0x8a5638,watch:false,sit:0.14,ahead:0.19,apart:0.15,slouch:0.775,crew:true},
 medic:{sleeve:0x2f5b3a,skin:0xe0a888,watch:false,sit:0.075,ahead:0.194,apart:0.12,slouch:0.356,crew:true},
};
/** The seat and the floor of a cab: top of the cushion, front of the seat back at the hips, and the plate the boots are on: how high it is at `z`, and how steep. */
export type Cab={seat:number;back:number;plate:{y:number;z:number;slope:number};/** Where the boots go when there is no choice: across and along. */boots?:Record<'L'|'R',[number,number]>;/** How far they sit to their left of the wheel. */aside?:number};
/** One hand: the middle of what it holds, which way is up out of the top of it. */
export type Held={at:T.Vector3;up:T.Vector3};
export type Posed={on:number;round:number;over:number;neck:number;nod:number;tilt:number;left:Held;right:Held};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Leg as bent as it is comfortable: share of its full length from hip to ankle. */const BENT=.9;
/** The fist closes on a ball, not on itself, and the fingers stay clear of the stem under it. */const CURL={L:.78,R:.62};
/** The ball sits this far under the middle of a fist that comes down on it. */const UNDER=.012;
/** A figure that nothing walks: only somewhere for the person to be. */
const place=()=>{const root=new T.Group();return {root,hands:[],boots:[],uppers:[],shoulders:[],pose(){},posture:{walking:false,strides:false,reach:0,low:0,bend:0,clap:0,one:false,rail:null},wear(o:T.Object3D|null){if(o)root.add(o);}} as unknown as CrewActor;};
export class SeatedDriver{
 readonly skin:CrewSkin;readonly root:T.Object3D;private readonly sat:Sat;private seen=-1;private set=false;private readonly elbows={L:V(.3,1.4,0),R:V(-.3,1.4,0)};
 constructor(readonly who:CrewSkinId,model:CrewTemplate,private readonly cab:Cab,seed=7){
  const look=DRIVERS[who];if(!look)throw Error('Nobody has sat this one down yet: '+who);
  const actor=place();this.root=actor.root;this.root.name='seated-driver-'+who;const s=this.skin=new CrewSkin(actor,model,seed),size=(a:string,b:string)=>{s.root.updateMatrixWorld(true);return s.root.getObjectByName(a)!.getWorldPosition(V()).distanceTo(s.root.getObjectByName(b)!.getWorldPosition(V()));};
  const leg=size('thighL','shinL')+size('shinL','footL'),hips=V(cab.aside??0,cab.seat+look.sit,cab.back+look.ahead),{plate}=cab,sole=model.gait.L.stand.at.y;
  // As far up the plate as leaves the knees well bent.
  let z=plate.z;for(;z<.62;z+=.005){const a=V(look.apart,plate.y+(z-plate.z)*plate.slope+sole,z);if(a.distanceTo(V(hips.x+.09,hips.y,hips.z))>leg*BENT)break;}
  const foot=(m:number)=>{const [x,at]=cab.boots?.[m===1?'L':'R']??[m*look.apart,z];return {at:V(x,plate.y+(at-plate.z)*plate.slope,at),up:Math.atan(plate.slope),out:cab.boots?.02:.12};};
  this.sat={hips,on:0,round:0,over:0,neck:0,nod:0,tilt:0,slouch:look.slouch??.1,feet:{L:foot(1),R:foot(-1)}};s.sat=this.sat;
  // Whoever draws them picks the lighter figure when they are small in the picture: no job has to.
  s.root.traverse(o=>{if(o instanceof T.Mesh)o.onBeforeRender=(r,_s,c)=>{const f=r.info.render.frame;if(f===this.seen||!(c instanceof T.PerspectiveCamera))return;this.seen=f;s.show(c,r.domElement.height);};});
 }
 sync(p:Posed,dt:number){
  Object.assign(this.sat,{on:p.on,round:p.round,over:p.over,neck:p.neck,nod:p.nod,tilt:p.tilt});
  for(const [k,h,m] of [['L',p.left,1],['R',p.right,-1]] as const){const g=this.skin.grips[k];g.weight=1;g.curl=CURL[k];g.at.copy(h.at).addScaledVector(h.up,UNDER);
   /* The hand points the way the forearm does, so the wrist stays nearly straight. */const elbow=this.elbows[k],now=this.root.worldToLocal(this.skin.root.getObjectByName('forearm'+k)!.getWorldPosition(V()));if(this.set)elbow.lerp(now,1-Math.exp(-dt*6));const from=V(m*.24,h.at.y,this.sat.hips.z+.08).lerp(elbow,.45),way=h.at.clone().sub(from).setY(0).normalize();(g.fingers??=V()).copy(way).addScaledVector(h.up,-way.dot(h.up)).normalize();g.along.crossVectors(h.up,g.fingers).multiplyScalar(m===1?-1:1).normalize();(g.elbow??=V()).set(m,-.8,-.15);}
  this.skin.update(dt);this.set=true;
 }
 get distant(){return this.skin.distant;}
 dispose(){this.skin.dispose();this.root.removeFromParent();}
}
