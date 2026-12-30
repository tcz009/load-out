import * as T from 'three';
import {DRIVER_ARM as D} from './driver-arm-data';
/** The driver's arms in the cab. One hand is shaped twice over, closed round the wheel and with its palm on a lever knob,
 * and goes from one to the other. What is held is cut out of the flesh, so nothing goes through it.
 * All sums are done for the left arm; the right one is its mirror. */
export const UPPER=.29,FORE=.215;
type Side=-1|1;const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),of=(a:readonly number[])=>V(a[0],a[1],a[2]),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const SHOULDER=of(D.shoulder),ELBOW=of(D.elbow),TWIST=ELBOW.clone().multiplyScalar(.5),JOINTS=[SHOULDER,ELBOW,TWIST,V()],ALONG=of(D.along).normalize(),RIM_AT=of(D.rim),KNOB_AT=of(D.knob),KNOB_UP=of(D.knobUp);
/** How far the hand may roll round the rim either side of the way it was shaped there, in radians. */const ROLL={at:D.roll as number,most:.2};
/** The hand comes up off one thing before it goes down on the other. */const LIFT=.05;
const basis=(x:T.Vector3,y:T.Vector3)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y)));
const turnOf=(along:T.Vector3,across:T.Vector3)=>{const y=along.clone().normalize();return basis(across.clone().addScaledVector(y,-across.dot(y)).normalize(),y);};
const ACROSS=V().crossVectors(ELBOW.clone().sub(SHOULDER),ELBOW.clone().negate()),UPPER_REST=turnOf(ELBOW.clone().sub(SHOULDER),ACROSS).invert(),FORE_REST=turnOf(Y,ACROSS).invert();
const flip=(v:T.Vector3,side:Side)=>v.clone().setX(v.x*side),flipTurn=(q:T.Quaternion,side:Side)=>side===1?q:q.set(q.x,-q.y,-q.z,q.w);
/** Both arms of every machine share these; they are made once and kept. */
const made=new Map<string,T.BufferGeometry>();
/** Sleeves take the driver's own colour; skin, nails and watch stay as they are. */
function shape(side:Side,sleeve:number,skin:number|undefined,watch:boolean){
 const key=[side,sleeve,skin,watch].join('_'),had=made.get(key);if(had)return had;
 const raw=atob(D.bytes),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);const n=D.vertices,h=D.hand,view=new DataView(b.buffer);let o=0;
 const places=(count:number)=>{const a=new Float32Array(n*3);for(let i=0;i<count*3;i++,o+=2)a[i]=view.getInt16(o,true)/D.step*(i%3?1:side);return a;},ways=(count:number)=>{const a=new Float32Array(n*3);for(let i=0;i<count*3;i++,o++)a[i]=view.getInt8(o)/127*(i%3?1:side);return a;};
 const pos=places(n),knob=places(h),index=new Uint16Array(D.indices);
 // A mirrored arm has its triangles turned round again, or it would be inside out.
 for(let i=0;i<D.indices;i++,o+=2)index[side===1?i:i-i%3+2-i%3]=view.getUint16(o,true);
 const nor=ways(n),knobNor=ways(h);for(let i=0;i<h*3;i++){knob[i]-=pos[i];knobNor[i]-=nor[i];}
 const tint=new T.Color(1,1,1),own=new T.Color().setRGB(221/255,150/255,103/255,T.SRGBColorSpace);if(skin!==undefined){tint.set(skin);tint.setRGB(tint.r/own.r,tint.g/own.g,tint.b/own.b);}
 const col=new Float32Array(n*4),cloth=new T.Color(sleeve),c=new T.Color(),isCloth=new Uint8Array(n),isWatch=new Uint8Array(n),bones=new Uint8Array(n*4);for(let i=D.skin;i<D.cloth;i++)isCloth[index[i]]=1;for(let i=D.cloth;i<D.indices;i++)isWatch[index[i]]=1;
 // The fourth number is how rough the surface is: nails and watch shine a little, cloth does not.
 for(let i=0;i<n;i++,o+=4){if(isCloth[i])c.copy(cloth).multiplyScalar(b[o]/225);else c.setRGB(b[o]/255,b[o+1]/255,b[o+2]/255,T.SRGBColorSpace);if(!isCloth[i]&&!isWatch[i])c.multiply(tint);c.toArray(col,i*4);col[i*4+3]=b[o+3]/255;bones.set([0,1,2,3],i*4);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,4));
 g.setAttribute('skinIndex',new T.BufferAttribute(bones,4));g.setAttribute('skinWeight',new T.BufferAttribute(b.slice(o,o+n*4),4,true));g.setIndex(new T.BufferAttribute(index,1));
 g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(knob,3)];g.morphAttributes.normal=[new T.BufferAttribute(knobNor,3)];
 // One watch is enough: it stays on the left.
 if(side===-1||!watch)g.setDrawRange(0,D.cloth);made.set(key,g);return g;
}
function finish(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness*vColor.a;');};m.customProgramCacheKey=()=>'driver-arm';return m;
}
/** Something to hold: where, which way the rim runs on past the thumb, and which way is up out of the wheel or knob. */
export type Rim={at:T.Vector3;along:T.Vector3;up:T.Vector3;/** For a wheel that stands tipped: how far the hand may roll round its rim. */roll?:number};export type Knob={at:T.Vector3;up:T.Vector3;/** A round knob: how far the hand may tip on it to stay in line with the forearm. */tip?:number};
export class DriverArm{
 readonly mesh:T.SkinnedMesh;readonly shoulder=V();readonly elbow=V();readonly wrist=V();readonly grip=V();
 /** Radians between the forearm and the back of the hand. */bend=0;
 private readonly bones=[0,1,2,3].map(()=>new T.Bone());
 constructor(readonly side:Side,sleeve:number,/** The driver's own colour, and whether they wear a watch. */skin?:number,watch=true){
  this.mesh=new T.SkinnedMesh(shape(side,sleeve,skin,watch),finish());this.mesh.frustumCulled=false;this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.add(...this.bones);
  this.mesh.bind(new T.Skeleton(this.bones,JOINTS.map(p=>new T.Matrix4().makeTranslation(-p.x*side,-p.y,-p.z))),new T.Matrix4());
 }
 /** Shoulder, elbow and wrist for a hand at `wrist`. Too far to reach: the shoulder comes forward, the arm never stretches. */
 private bent(from:T.Vector3,wrist:T.Vector3,out:T.Vector3){
  const shoulder=from.clone(),line=wrist.clone().sub(shoulder),d=T.MathUtils.clamp(line.length(),Math.abs(UPPER-FORE)+.001,UPPER+FORE-.001),short=line.length()-d;line.normalize();if(short>0)shoulder.addScaledVector(line,short);
  const reach=(UPPER*UPPER-FORE*FORE+d*d)/(2*d),pole=out.clone().addScaledVector(line,-out.dot(line)).normalize();return {shoulder,elbow:shoulder.clone().addScaledVector(line,reach).addScaledVector(pole,Math.sqrt(Math.max(0,UPPER*UPPER-reach*reach)))};
 }
 /** The hand on the rim, rolled round it as far as it may to stay in line with the forearm. */
 private onRim(shoulder:T.Vector3,rim:Rim,out:T.Vector3){
  const most=rim.roll??ROLL.most,t=rim.along.clone().normalize(),turn=new T.Quaternion(),up=V(),flat=(v:T.Vector3)=>v.addScaledVector(t,-v.dot(t));let roll:number=ROLL.at;
  const set=()=>{up.copy(Z).applyAxisAngle(ALONG,-roll);turn.copy(turnOf(t,rim.up)).multiply(turnOf(ALONG,up).invert());};
  for(let i=0;i<4;i++){set();const wrist=RIM_AT.clone().negate().applyQuaternion(turn).add(rim.at),arm=this.bent(shoulder,wrist,out),fore=flat(wrist.sub(arm.elbow)),hand=flat(Y.clone().applyQuaternion(turn));
   roll=T.MathUtils.clamp(roll+Math.atan2(V().crossVectors(hand,fore).dot(t),hand.dot(fore)),ROLL.at-most,ROLL.at+most);}
  set();return turn;
 }
 /** The palm on top of the knob, pointing the way the forearm comes. */
 private onKnob(shoulder:T.Vector3,knob:Knob,out:T.Vector3){
  const up=knob.up.clone().normalize(),turn=new T.Quaternion(),home=turnOf(KNOB_UP,X).invert(),way=knob.at.clone().sub(shoulder);
  for(let i=0;i<3;i++){turn.copy(turnOf(up,V().crossVectors(way,up))).multiply(home);const wrist=KNOB_AT.clone().negate().applyQuaternion(turn).add(knob.at);way.copy(wrist).sub(this.bent(shoulder,wrist,out).elbow);}
  if(knob.tip){const straight=turn.clone(),side=X.clone().applyQuaternion(turn),flat=(v:T.Vector3)=>v.addScaledVector(side,-v.dot(side));let tip=0;
   for(let i=0;i<5;i++){const hand=flat(Y.clone().applyQuaternion(turn)),wrist=KNOB_AT.clone().negate().applyQuaternion(turn).add(knob.at),fore=flat(wrist.sub(this.bent(shoulder,wrist,out).elbow));
    tip=T.MathUtils.clamp(tip+Math.atan2(V().crossVectors(hand,fore).dot(side),hand.dot(fore)),-knob.tip,knob.tip);turn.setFromAxisAngle(side,tip).multiply(straight);}}
  return turn;
 }
 /** `reach` runs from the rim, 0, to the knob, 1. The elbow hangs towards `out`. */
 pose(shoulder:T.Vector3,rim:Rim,out:T.Vector3,knob:Knob|null=null,reach=0){
  const m=this.side,s=flip(shoulder,m),o=flip(out,m),turn=this.onRim(s,{at:flip(rim.at,m),along:flip(rim.along,m),up:flip(rim.up,m),roll:rim.roll},o),at=flip(rim.at,m),hold=RIM_AT.clone();
  if(knob&&reach>0){const k={at:flip(knob.at,m),up:flip(knob.up,m)};turn.slerp(this.onKnob(s,k,o),reach);at.lerp(k.at,reach);hold.lerp(KNOB_AT,reach);at.y+=Math.sin(Math.PI*reach)*LIFT;}
  this.set(s,o,turn,at,hold,knob?reach:0);
 }
 /** The palm on a knob and nowhere else. */
 poseKnob(shoulder:T.Vector3,knob:Knob,out:T.Vector3){
  const m=this.side,s=flip(shoulder,m),o=flip(out,m),at=flip(knob.at,m);this.set(s,o,this.onKnob(s,{at,up:flip(knob.up,m),tip:knob.tip},o),at,KNOB_AT.clone(),1);
 }
 private set(s:T.Vector3,o:T.Vector3,turn:T.Quaternion,at:T.Vector3,hold:T.Vector3,shape:number){
  const m=this.side;this.mesh.morphTargetInfluences![0]=shape;
  const wrist=hold.negate().applyQuaternion(turn).add(at),arm=this.bent(s,wrist,o),up=arm.elbow.clone().sub(arm.shoulder),on=wrist.clone().sub(arm.elbow),across=V().crossVectors(up,on);
  this.bend=on.angleTo(Y.clone().applyQuaternion(turn));
  const upper=turnOf(up,across).multiply(UPPER_REST),fore=turnOf(on,across).multiply(FORE_REST),local=fore.clone().invert().multiply(turn),roll=2*Math.atan2(local.y,local.w);
  // Half of any turn of the wrist happens along the forearm, as it does in a real arm.
  const twist=fore.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,Math.atan2(Math.sin(roll),Math.cos(roll))*.5));
  [upper,fore,twist,turn].forEach((q,i)=>this.bones[i].quaternion.copy(flipTurn(q,m)));
  [arm.shoulder,arm.elbow,arm.elbow.clone().lerp(wrist,.5),wrist].forEach((p,i)=>this.bones[i].position.copy(flip(p,m)));
  this.shoulder.copy(this.bones[0].position);this.elbow.copy(this.bones[1].position);this.wrist.copy(this.bones[3].position);this.grip.copy(flip(at,m));
 }
 dispose(){(this.mesh.material as T.Material).dispose();this.mesh.skeleton.dispose();}
}
