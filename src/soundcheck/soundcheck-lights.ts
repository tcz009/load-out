import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {aimAt,found,type Aim,type FocusLamp,type FocusRule} from '../plant/lamp-focus';
import {LampRig,discTexture} from '../scissor/focus-venue';
import type {FixTask,LightFault} from './soundcheck-plan';
/** The four lights on two low stands at the front corners of the stage, checked before a note is played: rule 80.
 * Swinging and clamping one is the same as up on the scissor lift; only the lamps and how close is close enough are ours.
 *
 * GUESS, all of it: that they stand where a hand can reach them, that a plug has worked loose or the wrong colour is in the
 * front, that the good colour hangs on the stand, and that the sound man does the lights and then the sound.
 * On a real show the lights are usually somebody else's job, the lighting tech's. */
const Z=2.6,Y=1.5;
export const LIGHTS:readonly FocusLamp[]=[
 {id:0,x:-5.3,y:Y,z:Z,deck:0,mark:{x:-3.5,z:-2.05},off:{pan:-.3,tilt:.2},slip:0},
 {id:1,x:-4.5,y:Y,z:Z,deck:0,mark:{x:-.3,z:-2.2},off:{pan:0,tilt:0},slip:0},
 {id:2,x:2.1,y:Y,z:Z,deck:0,mark:{x:-.3,z:.83},off:{pan:.6,tilt:-.1},slip:0},
 {id:3,x:2.9,y:Y,z:Z,deck:0,mark:{x:3.15,z:-2.15},off:{pan:.42,tilt:.12},slip:0},
];
/** Metres off that will do, and spot on. Nothing creeps down here. */
export const NEAR_ENOUGH:FocusRule={ring:.55,spot:.3,creep:0};
export const STANDS=[{x:-4.9,z:Z},{x:2.5,z:Z}] as const;
export const STAND={hx:.8,hz:.17} as const;
const DECK={x:6.9,z0:-5.6,z1:3.75,y:0},WRONG=[0x35d06a,0xff3b30,0x4a6cff,0x35d06a],WHITE=0xffe3b8,OUT=.2,/** how far out the two tabs of a colour are, one for each hand */TAB=.156,PLUG=.085,WIDE=2.3,/** how far out from its knob the bar of the clamp is, and how far round it goes: from slack to tight */CLAMP_OUT=-.062,/** and how far along the bar the hand is, clear of the stem at its end */GRIP_UP=.056,SLACK=-1.2,TIGHT=-.3,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Where the mains goes in, under the back of the lamp: the plug hangs down, so that it never points at the face of whoever stands behind. */
const SOCKET={x:-.03,y:-.13,z:-.15} as const;
/** The handle at the back, far enough out for a fist. It leans out at the top, so that a wrist close behind it stays straight. */
const HANDLE={x:.055,y:.05,z:-.334} as const;
/** The way it runs, up towards the thumb. */
export const HANDLE_WAY=V(Math.SQRT1_2,Math.SQRT1_2,0);
/** What the job says about each one: how far up, what is wrong with it, the hands on it, and where it points. */
export type LampState={level:number;fault:LightFault|null;fix:FixTask|null;aim:Aim|null;/** 0 slack to 1 tight */clamp:number;/** a hand is wanted on the clamp */turning:boolean};
export type LampHold='back'|'clamp'|'plug'|'frame'|'frame left';
/** The light's own plug: blue, thick enough to see out of both sides of a fist, with its lead looped under the lamp and up to the bar. */
function mains(){
 const g=new T.Group(),blue=new T.MeshStandardMaterial({color:0x2f86dc,roughness:.45}),black=new T.MeshStandardMaterial({color:0x202428,roughness:.7}),add=(geo:T.BufferGeometry,m:T.Material)=>{const o=new T.Mesh(geo,m);o.castShadow=true;g.add(o);};
 add(new T.CylinderGeometry(.021,.021,.04,18).translate(0,-.012,0),blue);add(new T.CylinderGeometry(.03,.03,.016,18).translate(0,.014,0),blue);add(new T.CylinderGeometry(.0191,.0191,.19,18).translate(0,.115,0),blue);add(new T.CylinderGeometry(.01,.014,.03,12).translate(0,.223,0),black);
 add(new T.TubeGeometry(new T.CatmullRomCurve3([V(0,.23,0),V(.015,.29,-.01),V(.09,.33,-.05),V(.19,.27,-.1),V(.27,.1,-.14),V(.29,-.1,-.15),V(.25,-.28,-.15),V(.18,-.4,-.15)]),36,.0065,7),black);return g;
}
export class StageLights{
 readonly state:LampState[]=LIGHTS.map(()=>({level:0,fault:null,fix:null,aim:null,clamp:1,turning:false}));private readonly rigs:LampRig[];private readonly frames:T.Mesh[]=[];private readonly plugs:T.Group[]=[];private readonly clamps:T.Group[]=[];private readonly good:T.Mesh[]=[];private readonly cross=new T.Group();private readonly lens:T.MeshStandardMaterial[][]=[];private readonly key=new T.SpotLight(WHITE,0,0,.17,.6,0);readonly textures:T.Texture[]=[];private readonly shown=LIGHTS.map(()=>0);private readonly colours=LIGHTS.map(()=>-1);
 constructor(parent:T.Object3D,lamp:T.Group){
  const disc=discTexture();this.textures.push(disc);const steel={metal:.6,rough:.4};
  for(const s of STANDS){for(const e of [-1,1]){addBox(parent,[.05,Y+.33,.05],[s.x+e*(STAND.hx-.05),(Y+.33)/2,s.z],'#2a3036',steel);addBox(parent,[.07,.05,STAND.hz*2],[s.x+e*(STAND.hx-.05),.025,s.z],'#2a3036',steel);}addBox(parent,[STAND.hx*2,.05,.05],[s.x,Y+.335,s.z],'#c9ced4',{metal:.7,rough:.35});}
  this.rigs=LIGHTS.map(l=>{
   const r=new LampRig(l,lamp,disc,parent,DECK);/* one real light for all four: the pools and beams are drawn anyway */r.spot.removeFromParent();r.spot.target.removeFromParent();
   const lens:T.MeshStandardMaterial[]=[];r.tilt.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;if(m.emissive?.getHex()===new T.Color(WHITE).getHex())lens.push(m);}});this.lens.push(lens);
   // Its clamp: a yellow bar on the knob of the yoke, turned by hand. A handle at the back to swing it by. Both are as thick as a hand shuts on (src/render/hand-holds.ts): 13 and 16 mm round, once the lamp is drawn 1.15 times. A holder in front for the colour, and the plug underneath.
   const c=new T.Group(),bar=new T.MeshStandardMaterial({color:0xf2b632,metalness:.2,roughness:.45}),steel2=new T.MeshStandardMaterial({color:0x9aa4ae,metalness:.6,roughness:.4});c.name='clamp-'+l.id;c.position.set(-.149,0,0);
   for(const m of [new T.Mesh(new T.CylinderGeometry(.008,.008,.068,12).rotateZ(Math.PI/2).translate(-.03,0,0),steel2),new T.Mesh(new T.CapsuleGeometry(.0113,.112,5,16).translate(CLAMP_OUT,GRIP_UP-.004,0),bar)]){m.castShadow=true;c.add(m);}r.pan.add(c);this.clamps.push(c);
   const h=new T.Group();h.name='handle-'+l.id;h.position.set(HANDLE.x,HANDLE.y,HANDLE.z);h.quaternion.setFromUnitVectors(V(0,1,0),HANDLE_WAY);for(const m of [new T.Mesh(new T.CylinderGeometry(.0125,.0125,.208,16).translate(0,-.0015,0),steel2),...[[-.093,-.093],[.09,.03]].map(([bar,lamp])=>{/* wide enough apart for a whole hand; the top one comes in to meet the lamp */const a=V(0,bar,0),b=V(0,lamp,-.222-HANDLE.z),o=new T.Mesh(new T.CylinderGeometry(.0085,.0085,a.distanceTo(b),10),steel2);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());return o;})]){m.castShadow=true;h.add(m);}r.tilt.add(h);
   const film=()=>{const m=new T.Mesh(new T.BoxGeometry(.17,.19,.006),new T.MeshStandardMaterial({color:WHITE,roughness:.35,transparent:true,opacity:.82,side:T.DoubleSide})),black=new T.MeshStandardMaterial({color:0x20252b,roughness:.6});for(const e of [-1,1]){const tab=new T.Mesh(new T.BoxGeometry(.05,.05,.007),black),neck=new T.Mesh(new T.BoxGeometry(.05,.016,.005),black);tab.position.x=e*TAB;neck.position.x=e*(TAB-.045);m.add(tab,neck);}return m;};
   const f=film();f.name='colour-'+l.id;r.tilt.add(f);this.frames.push(f);const g=film();g.position.set(l.x+(l.id%2?.28:-.28),1,l.z-.05);parent.add(g);this.good.push(g);const p=mains();p.name='mains-'+l.id;const socket=new T.Mesh(new T.CylinderGeometry(.031,.031,.05,18),new T.MeshStandardMaterial({color:0x2f86dc,roughness:.45}));socket.position.set(SOCKET.x,SOCKET.y+.03,SOCKET.z);r.tilt.add(p,socket);this.plugs.push(p);return r;});
  for(const a of [.785,-.785]){const m=addBox(this.cross,[.5,.008,.07],[0,.012,0],'#ffffff');m.rotation.y=a;m.castShadow=false;}parent.add(this.cross,this.key,this.key.target);
 }
 /** Right behind it, wherever it points: people go round with a lamp as they swing it. */
 behind(i:number,back:number){const a=this.state[i].aim??(this.state[i].fault==='aim'?found(LIGHTS[i]):aimAt(LIGHTS[i])),l=LIGHTS[i];return {x:l.x-Math.sin(a.pan)*back,z:l.z+Math.cos(a.pan)*back,yaw:Math.PI-a.pan};}
 /** Where hands go on a lamp, in the world, the middle of each: the handle at the back, the bar of the clamp, the plug, or a tab of the colour. */
 hold(i:number,what:LampHold,out=V()){
  const r=this.rigs[i],t=r.tilt;r.pan.updateWorldMatrix(true,true);if(what==='clamp')return this.clamps[i].localToWorld(out.set(CLAMP_OUT,GRIP_UP,0));
  if(what==='plug')return this.plugs[i].localToWorld(out.set(0,.138,0));if(what==='frame'||what==='frame left')return t.localToWorld(out.copy(this.frames[i].position).add(V(what==='frame'?TAB:-TAB,0,0)));
  return t.localToWorld(out.set(HANDLE.x,HANDLE.y,HANDLE.z));
 }
 /** The same for ways on the yoke and the clamp, which do not tilt. `turned` goes round with the bar. */
 onYoke(i:number,v:T.Vector3,turned=false){return v.applyQuaternion((turned?this.clamps[i]:this.rigs[i].pan).getWorldQuaternion(new T.Quaternion()));}
 /** The lamp as it is drawn. */
 rig(i:number){return this.rigs[i];}
 along(i:number,v:T.Vector3){return v.applyQuaternion(this.rigs[i].tilt.getWorldQuaternion(new T.Quaternion()));}
 private tint(i:number,c:number){if(this.colours[i]===c)return;this.colours[i]=c;const r=this.rigs[i];((r.cone.material as T.ShaderMaterial).uniforms.color.value as T.Color).setHex(c);(r.pool.material as T.MeshBasicMaterial).color.setHex(c);for(const m of this.lens[i])m.emissive.setHex(c);}
 step(dt:number,still:boolean){
  let best=-1,most=.02;const held=this.state.findIndex(s=>!!s.aim&&s.fault==='aim');this.cross.visible=held>=0;if(held>=0)this.cross.position.set(LIGHTS[held].mark.x,0,LIGHTS[held].mark.z);
  this.state.forEach((s,i)=>{
   const l=LIGHTS[i],r=this.rigs[i],t=s.fix,wrong=s.fault==='colour'&&!(t&&t.at>0),out=t&&s.fault==='colour'?1-t.value:0,live=s.fault==='dead'?t&&t.value>.9?1:0:1,want=s.level*live;
   const v=this.shown[i]=still?want:this.shown[i]+(want-this.shown[i])*Math.min(1,dt*(s.fault==='dead'?30:9));r.level=v<.004?0:v;this.tint(i,wrong&&out<=.6?WRONG[i]:WHITE);r.aim(s.aim??(s.fault==='aim'?found(l):aimAt(l)));/* opened out: a pool somebody can stand in, not a pin spot */for(const m of [r.cone,r.pool]){m.scale.x*=WIDE;if(m===r.cone)m.scale.z*=WIDE;else m.scale.y*=WIDE;}
   this.clamps[i].rotation.x=SLACK+(TIGHT-SLACK)*s.clamp;
   const f=this.frames[i];f.position.set(out*OUT,-.02,.264);(f.material as T.MeshStandardMaterial).color.setHex(wrong?WRONG[i]:WHITE);this.good[i].visible=wrong;
   this.plugs[i].position.set(SOCKET.x,SOCKET.y-(s.fault==='dead'?1-(t?t.value:.2):0)*PLUG,SOCKET.z);this.plugs[i].rotation.set(Math.PI,0,0);if(v>most){most=v;best=i;}
  });
  if(best>=0){const r=this.rigs[best];this.key.position.copy(r.spot.position);this.key.target.position.copy(r.spot.target.position);this.key.color.setHex(this.colours[best]);}this.key.intensity=best>=0?most*9:0;
 }
}
