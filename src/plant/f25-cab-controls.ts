import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {ForkInput,ForkPose} from './forklift-motion';

export type GameLever='lift'|'tilt'|'shift';
const order:readonly GameLever[]=['lift','tilt','shift'];
/** Measured baked knob centres in the supplied F25 GLB. This is a visual
 * mapping for the game's existing controls, NOT a real Samuk lever diagram. */
const zByLever:Record<GameLever,number>={lift:.328,tilt:.249,shift:.170};
/** The baked levers stand one behind the other, so a lever pushed forward went through the next one and so did the fingers on it.
 * They stand side by side here as on a real truck, lift nearest the wheel, each with room for a hand. */
const SIDE_BY_SIDE:Record<GameLever,{x:number;z:number}>={lift:{x:-.238,z:.265},tilt:{x:-.311,z:.268},shift:{x:-.384,z:.275}};
const kinds=['wheel',...order] as const;
type Part=typeof kinds[number];
/** The steering knob: Tommy drives with one hand on it and the other on the levers. Where it stands on the rim with the wheel
 * straight, in radians from the driver's left towards the front, how far out, and how high the middle of the ball is over the rim. */
export const STEER_KNOB={at:.45,out:.150,high:.066,ball:.0245} as const;
/** Middle of the rim, where the hands close. */const RIM=.1655;
/** Hands sit at ten to two. The rim slides a little through them as it turns, or the wrists would have to fold at full lock. */const TEN_TO_TWO=.88,WITH_WHEEL=.25;
/** Where a hand is on a flat wheel of that size turned by `turn`, from its middle, and which way the rim runs on past the thumb. */
export function handOnWheel(side:-1|1,turn:number,radius:number){const a=TEN_TO_TWO-side*turn*WITH_WHEEL;return {at:new T.Vector3(side*Math.cos(a)*radius,0,Math.sin(a)*radius),along:new T.Vector3(-side*Math.sin(a),0,Math.cos(a))};}
const wheelCentre=new T.Vector3(0,1.45,.27);
/** The baked knobs are as fat as jam jars and leave no room for fingers between them: they are drawn in to a real knob's size. */const KNOB_IN=.7,KNOB_LOW=1.18;
function slimKnobs(g:T.BufferGeometry,off?:T.Vector3){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i)+(off?.x??0),y=p.getY(i)+(off?.y??0),z=p.getZ(i)+(off?.z??0),k=order.find(n=>Math.abs(z-zByLever[n])<=.039),side=Math.sign(x)*.32;
 if(!k||y<KNOB_LOW||y>1.26||Math.abs(x-side)>.04)continue;p.setX(i,side+(x-side)*KNOB_IN-(off?.x??0));p.setZ(i,zByLever[k]+(z-zByLever[k])*KNOB_IN-(off?.z??0));}p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
const pivotFor=(kind:Part)=>kind==='wheel'?wheelCentre.clone():new T.Vector3(-.32,.825,zByLever[kind]);
function contains(kind:Part,material:string,x:number,y:number,z:number){
 if(kind==='wheel')return material==='rubber'&&Math.abs(x)<=.19&&y>=1.425&&y<=1.475&&z>=.08&&z<=.46;
 return (material==='rubber'||material==='metallic')&&x>=-.36&&x<=-.28&&y>=.82&&y<=1.26&&Math.abs(z-zByLever[kind])<=.039;
}
function compact(g:T.BufferGeometry,indices:number[],offset?:T.Vector3){
 const map=new Map<number,number>(),old:number[]=[],out:number[]=[];
 for(const i of indices){let next=map.get(i);if(next===undefined){next=old.length;map.set(i,next);old.push(i);}out.push(next);}
 const result=new T.BufferGeometry();for(const [name,attr] of Object.entries(g.attributes)){
  const a=new Float32Array(old.length*attr.itemSize);
  for(let i=0;i<old.length;i++)for(let c=0;c<attr.itemSize;c++)a[i*attr.itemSize+c]=attr.getComponent(old[i],c);
  if(name==='position'&&offset)for(let i=0;i<old.length;i++){a[i*3]-=offset.x;a[i*3+1]-=offset.y;a[i*3+2]-=offset.z;}
  result.setAttribute(name,new T.BufferAttribute(a,attr.itemSize));
 }result.setIndex(out);result.computeBoundingBox();result.computeBoundingSphere();return result;
}

/** Detach exactly the existing ring and three right-hand baked levers from
 * this F25 runtime instance. All remaining triangles, left-bank geometry,
 * colours and normals are unchanged. If the asset geometry ever changes,
 * return null BEFORE editing it, so the existing forklift can still run. */
export function articulateF25Controls(body:T.Object3D):F25CabControls|null{
 const plans:{mesh:T.Mesh;remain:number[];pieces:Record<Part,number[]>}[]=[];
 for(const child of body.children){if(!(child instanceof T.Mesh)||Array.isArray(child.material))continue;
  const material=child.material.name;if(material!=='rubber'&&material!=='metallic')continue;
  if(child.position.lengthSq()>1e-8||child.quaternion.angleTo(new T.Quaternion())>1e-6||child.scale.distanceTo(new T.Vector3(1,1,1))>1e-6)return null;
  const pos=child.geometry.getAttribute('position'),idx=child.geometry.getIndex();if(!pos||!idx||Object.values((child.geometry as T.BufferGeometry).attributes).some(a=>a.itemSize>4))return null;
  const remain:number[]=[],pieces={wheel:[],lift:[],tilt:[],shift:[]} as Record<Part,number[]>;
  for(let i=0;i<idx.count;i+=3){const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];const kind=kinds.find(k=>tri.every(v=>contains(k,material,pos.getX(v),pos.getY(v),pos.getZ(v))));(kind?pieces[kind]:remain).push(...tri);}
  plans.push({mesh:child,remain,pieces});
 }
 const rubber=plans.find(p=>(p.mesh.material as T.Material).name==='rubber'),metal=plans.find(p=>(p.mesh.material as T.Material).name==='metallic');
 // The exact approved native source has 60 wheel triangles and 28 + 28
 // shaft/knob triangles per lever. Never detach arbitrary cab body surfaces.
 if(!rubber||!metal||rubber.pieces.wheel.length!==180||metal.pieces.wheel.length!==0||order.some(k=>rubber.pieces[k].length!==84||metal.pieces[k].length!==84))return null;
 const groups=Object.fromEntries(kinds.map(kind=>{const group=new T.Group();group.name='F25_game_'+kind;group.position.copy(pivotFor(kind));return [kind,group];})) as Record<Part,T.Group>;
 let moved=0;for(const p of plans){const source=p.mesh.geometry,remaining=compact(source,p.remain);for(const k of kinds){const part=p.pieces[k];if(!part.length)continue;
  moved+=part.length/3;const shape=compact(source,part,pivotFor(k));if(k!=='wheel'&&p===rubber)slimKnobs(shape,pivotFor(k));const m=new T.Mesh(shape,p.mesh.material);m.name='F25_native_'+k+'_'+(p.mesh.material as T.Material).name;m.castShadow=p.mesh.castShadow;m.receiveShadow=p.mesh.receiveShadow;groups[k].add(m);
 }if(p===rubber)slimKnobs(remaining);p.mesh.geometry=remaining;source.dispose();}
 for(const k of kinds)body.add(groups[k]);
 for(const k of order){groups[k].position.x=SIDE_BY_SIDE[k].x;groups[k].position.z=SIDE_BY_SIDE[k].z;}
 // The source wheel is a solid 20-sided disc. A round rim takes its place, the
 // same size across, with three spokes and a cap so its turning can be seen. The spokes run
 // level and to the driver, clear of both hands however far it is turned.
 for(const m of [...groups.wheel.children] as T.Mesh[]){groups.wheel.remove(m);m.geometry.dispose();}
 const trim=new T.MeshStandardMaterial({color:0x3a3f44,roughness:.62}),rim=new T.Mesh(new T.TorusGeometry(RIM,.0145,10,44).rotateX(Math.PI/2),trim);rim.name='F25_wheel_rim';rim.position.y=.022;rim.castShadow=true;groups.wheel.add(rim);
 for(let i=0;i<3;i++){const a=Math.PI*(i+1)/2,m=new T.Mesh(new T.BoxGeometry(.026,.012,RIM),trim);m.position.set(Math.sin(a)*RIM/2,.014,Math.cos(a)*RIM/2);m.rotation.y=a;m.castShadow=true;groups.wheel.add(m);}
 const hub=new T.Mesh(new T.CylinderGeometry(.042,.045,.03,28),trim);hub.position.y=.004;hub.castShadow=true;groups.wheel.add(hub);
 // The ball turns freely on its stem, so it stays still in the palm while the wheel goes round.
 const black=new T.MeshStandardMaterial({color:0x17191c,roughness:.36}),ball=steeringKnob(black);ball.position.set(Math.cos(STEER_KNOB.at)*STEER_KNOB.out,.022,Math.sin(STEER_KNOB.at)*STEER_KNOB.out);ball.rotation.y=-STEER_KNOB.at;groups.wheel.add(ball);
 body.add(pedalPlate(trim,black),backPad(black));return new F25CabControls(groups,moved);
}

/** The knob that clamps on a steering wheel: a ball on a stem, up from the rim, with its clamp round the rim under it. */
export function steeringKnob(black:T.Material){
 const ball=new T.Group();ball.name='F25_steering_knob';const steel=new T.MeshStandardMaterial({color:0x9aa0a6,roughness:.34,metalness:.75});
 const piece=(g:T.BufferGeometry,m:T.Material,x:number,y:number)=>{const o=new T.Mesh(g,m);o.position.set(x,y,0);o.castShadow=true;ball.add(o);};
 const b=STEER_KNOB.ball,side=[[.007,-.026],[.0175,-.025],[.0225,-.0215],[b,-.015],[b,.008],[.0232,.0145],[.0195,.0195],[.0125,.0228],[0,.024]].map(([x,y])=>new T.Vector2(x,y));
 piece(new T.LatheGeometry(side,22),black,0,STEER_KNOB.high);piece(new T.CylinderGeometry(.0065,.0075,STEER_KNOB.high,10),steel,0,STEER_KNOB.high/2);
 piece(new T.CylinderGeometry(.0125,.014,.006,14),steel,0,.0175);piece(new T.BoxGeometry(.040,.034,.030),black,.0085,0);return ball;
}
/** The floor plate at the driver's feet, just over the baked cab floor (.56): where its top is at `z`, and how steep. Any steeper and the right knee comes up into the hand on the lift lever: there is no room for it beside, between the levers and the column. */
export const PEDAL_PLATE={y:.585,z:.17,slope:.14} as const;
function pedalPlate(plate:T.Material,pad:T.Material){
 const g=new T.Group(),long=.42,up=Math.atan(PEDAL_PLATE.slope);g.name='F25_pedal_plate';g.position.set(0,PEDAL_PLATE.y,PEDAL_PLATE.z);g.rotation.x=-up;
 const box=(m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);};
 box(plate,.66,.016,long,0,-.008,long/2-.02);box(pad,.075,.02,.15,-.215,.012,long-.13);box(pad,.10,.02,.07,-.02,.012,long-.09);return g;
}
/** The baked engine cover comes as far forward as the seat back, so nobody could sit back against it. A pad on the seat back meets them. */
function backPad(m:T.Material){const g=new T.Group(),pad=new T.Mesh(new RoundedBoxGeometry(.38,.40,.075,3,.032),m);pad.castShadow=pad.receiveShadow=true;g.name='F25_back_pad';g.position.set(0,1.45,-.243);g.rotation.x=-.12;g.add(pad);return g;}
export function visualLever(input:ForkInput):GameLever|null{
 // Single visible right hand: lift takes precedence if several game keys
 // are held; this NEVER changes the physical input passed to ForkliftMotion.
 return Math.abs(input.lift)>.05?'lift':Math.abs(input.tilt??0)>.05?'tilt':Math.abs(input.shift??0)>.05?'shift':null;
}
/** The same knob and levers with nothing to see, for a truck drawn some other way (one of many copies): they only tell a driver where to hold. */
export function unseenControls(){
 const groups=Object.fromEntries(kinds.map(k=>{const g=new T.Group();g.position.copy(pivotFor(k));if(k!=='wheel'){g.position.x=SIDE_BY_SIDE[k].x;g.position.z=SIDE_BY_SIDE[k].z;}return [k,g];})) as Record<Part,T.Group>,ball=new T.Group();
 ball.name='F25_steering_knob';ball.position.set(Math.cos(STEER_KNOB.at)*STEER_KNOB.out,.022,Math.sin(STEER_KNOB.at)*STEER_KNOB.out);groups.wheel.add(ball);return new F25CabControls(groups,0);
}
export class F25CabControls{
 active:GameLever|null=null;
 /** The player, or the crew driving for them, is asking for reverse. */back=false;
 readonly wheel:T.Group;
 constructor(readonly joints:Record<Part,T.Group>,readonly movedTriangles:number){this.wheel=joints.wheel;}
 sync(p:Pick<ForkPose,'steer'>,input:ForkInput,dt:number){
  // Steering to the right (above 0) turns the truck clockwise seen from above, and a wheel goes the way its truck does.
  this.wheel.rotation.y=-T.MathUtils.clamp(p.steer,-1,1)*.72;this.active=visualLever(input);this.back=input.throttle<-.05;const a=1-Math.exp(-Math.max(0,Math.min(.3,dt))*12);
  for(const k of order){const value=k===this.active?(input[k]??0):0,target=T.MathUtils.clamp(value,-1,1)*.20,j=this.joints[k];j.rotation.x=T.MathUtils.lerp(j.rotation.x,target,a);if(Math.abs(j.rotation.x-target)<.0005)j.rotation.x=target;}
 }
 /** The middle of the steering knob and up out of the top of it. */
 wheelKnob(){return {at:new T.Vector3(0,STEER_KNOB.high,0).add(this.wheel.getObjectByName('F25_steering_knob')!.position).applyQuaternion(this.wheel.quaternion).add(this.wheel.position),up:new T.Vector3(0,1,0)};}
 wheelGrip(side:-1|1){const p=handOnWheel(side,this.wheel.rotation.y,RIM).at;p.y=.022;return p.add(this.wheel.position);}
 rimAlong(side:-1|1){return handOnWheel(side,this.wheel.rotation.y,RIM).along;}
 wheelUp(){return new T.Vector3(0,1,0);}
 /** Up out of the top of a lever's knob. */leverUp(k:GameLever){return new T.Vector3(0,1,0).applyQuaternion(this.joints[k].quaternion);}
 leverGrip(k:GameLever){const j=this.joints[k];return new T.Vector3(0,.405,0).applyQuaternion(j.quaternion).add(j.position);}
 snapshot(){return {wheel:this.wheel.rotation.y,levers:{lift:this.joints.lift.rotation.x,tilt:this.joints.tilt.rotation.x,shift:this.joints.shift.rotation.x},active:this.active,movedTriangles:this.movedTriangles};}
}
