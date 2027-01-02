import * as T from 'three';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {at} from '../plant/forklift-motion';
import {blendShot,type Shot} from '../plant/platform-view';
import {BARRIER_HALF} from './job';
import {cabEye,createCab} from './cab';
import {PALLET,T9,forkPoint,type Load,type TelePose} from './tele-motion';
import type {TeleShift} from './tele-shift';
/** The telehandler as it is seen: the supplied machine with its joints working,
 * the painted help on the ground, and where the picture is taken from. Every job
 * with this machine in it uses these, so it looks and handles the same in all. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** A timber pallet whose slots are where the tines go in. */
export function timberPallet(to:T.Object3D,wood:T.Material,light:T.Material){
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);to.add(o);};
 for(const [x,hx] of PALLET.bearers)box(hx*2,PALLET.boards,.82,x,PALLET.boards/2,0,wood);for(let z=-.36;z<=.38;z+=.18)box(.96,.04,.14,0,PALLET.boards+.02,z,light);
}
export type TeleView='chase'|'cab'|'forks'|'side'|'top';
export class TeleRig{
 /** The machine as it sits, with its nod under braking. */
 readonly root=new T.Group();private readonly cab=createCab();private readonly glass:T.MeshStandardMaterial[]=[];private readonly nod={at:0,speed:0,last:0};
 private constructor(private readonly fleet:FleetGlb){
  this.root.rotation.order='YXZ';
  fleet.root.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial&&m.name==='glass'&&!this.glass.includes(m))this.glass.push(m);});
  fleet.root.add(this.cab.root);fleet.root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.root.add(fleet.root);
 }
 static async create(){
  const fleet=await loadFleetGlb('T9');if(!fleet.node('ForkSocket')||!fleet.node('BoomElevation')||!fleet.node('AttachmentTilt')){fleet.dispose();throw Error('The T9 fork rig is unavailable');}
  return new TeleRig(fleet);
 }
 /** Looking out from the seat: the cab's own inside is there, and its glass can be seen through. */
 inside(on:boolean){this.cab.root.visible=on;for(const m of this.glass){m.transparent=on;m.opacity=on?.09:1;m.depthWrite=!on;m.needsUpdate=true;}}
 /** Standing still on its springs, for a fresh start. */
 settle(){Object.assign(this.nod,{at:0,speed:0,last:0});}
 pose(p:TelePose,dt:number,calm=false){
  // It leans on its springs as it picks up speed and as it stops.
  const n=this.nod,pull=dt>0?clamp((p.speed-n.last)/dt,-4,4):0;n.last=p.speed;for(let left=Math.min(dt,.3);left>1e-4;){const d=Math.min(1/60,left);n.speed+=((-pull*.0055-n.at)*95-n.speed*11)*d;n.at+=n.speed*d;left-=d;}
  this.root.position.set(p.x,0,p.z);this.root.rotation.set(calm?0:n.at,p.heading,0);
  const fleet=this.fleet,angle=p.lift*Math.PI/180;fleet.rotate('BoomElevation','x',-angle);for(let i=0;i<2;i++)fleet.translate('Extension_'+i,'z',T9.slide/2*p.reach);fleet.rotate('AttachmentTilt','x',angle-p.tilt);this.cab.wheel.rotation.z=p.steer*2.2;
  for(const w of fleet.wheels){fleet.rotate(w.wheel.name,'x',p.roll);if(w.steer)fleet.rotate(w.steer.name,'y',p.steer*T9.maxSteer*(w.rear?T9.rearSteer:-1));}
  this.root.updateMatrixWorld(true);
 }
 /** A load where it stands, or on the forks, where it leans and nods with the machine. */
 place(g:T.Object3D,l:Load,p:TelePose|null){
  if(!p){g.position.set(l.x,l.y,l.z);g.rotation.set(0,l.yaw,0);return;}
  const c=Math.cos(p.heading),s=Math.sin(p.heading),dx=l.x-p.x,dz=l.z-p.z,yaw=l.yaw-p.heading;
  g.position.set(dx*c-dz*s,l.y,dx*s+dz*c);this.root.localToWorld(g.position);g.quaternion.copy(this.root.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-(l.pitch??0)*(Math.cos(yaw)<0?-1:1),yaw,0,'YXZ')));
 }
 dispose(){this.fleet.dispose();this.root.removeFromParent();}
}
/** Where the load would come down now: an outline under it, and a line ahead to steer by. */
export class LandingGuide{
 readonly root=new T.Group();private readonly outline=new T.Group();private readonly line:T.Mesh;private readonly paint=new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.9,depthWrite:false});
 constructor(){
  for(const s of [-1,1]){const a=new T.Mesh(new T.PlaneGeometry(PALLET.hx*2+.07,.07),this.paint),b=new T.Mesh(new T.PlaneGeometry(.07,PALLET.hz*2+.07),this.paint);a.position.z=s*PALLET.hz;b.position.x=s*PALLET.hx;for(const m of [a,b]){m.rotation.x=-Math.PI/2;this.outline.add(m);}}
  this.line=new T.Mesh(new T.PlaneGeometry(.09,1).rotateX(-Math.PI/2),this.paint);this.root.add(this.outline,this.line);this.root.visible=false;
 }
 show(s:TeleShift,on:boolean){
  const p=s.motion.pose,c=s.c,spot=on&&s.phase==='carry'?s.landing():null;this.root.visible=!!spot;if(!spot)return;
  this.outline.position.set(spot.x,spot.y+.022,spot.z);this.outline.rotation.y=spot.yaw;const off=Math.abs(s.aim()),good=p.reach>.02?spot.ok:off<.3;this.paint.color.set(good?0x5dff9b:0xffce49);
  const from=s.motion.load!,far=Math.max(.2,(c.barrier-BARRIER_HALF-from.z-PALLET.hz)/Math.max(.3,Math.cos(p.heading)));this.line.visible=p.reach<.02&&from.z+PALLET.hz<c.barrier-.6&&Math.cos(p.heading)>.3;this.line.scale.z=far;this.line.rotation.y=p.heading;this.line.position.set(from.x+Math.sin(p.heading)*(PALLET.hz+far/2),.03,from.z+Math.cos(p.heading)*(PALLET.hz+far/2));
 }
}
export type TeleEye={/** the working view: 0 driving, 1 the boom is the job */reach:number;/** 0 to 1 as the forks come up to a pallet */near:number};
/** How far the working view and the close one have come in. The working view comes in only when the boom is really the
 * job: past the angle it may travel at, or going out. It also shows the finished drop. */
export function teleEase(e:TeleEye,s:TeleShift,dt:number,calm=false,/** the job is over and the drop is being looked at */over=!s.driving){
 const want=!s.motion.stowed||over?1:0,close=s.phase==='carry'||s.phase==='collect'&&s.motion.entry(s.job).inserted>-1.9?1:0;
 e.reach=calm?want:clamp(e.reach+clamp(want-e.reach,-.9*dt,.9*dt),0,1);e.near=calm?close:clamp(e.near+clamp(close-e.near,-.8*dt,.8*dt),0,1);
}
export function teleShot(view:TeleView,p:TelePose,c:{target:number;targetTop:number},look:{yaw:number;pitch:number;zoom:number},tall:boolean,e:TeleEye):Shot{
 const o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},f=forkPoint(p,T9.forkY,.85),turn=(v:T.Vector3)=>{const q=v.clone();q.x-=p.x;q.z-=p.z;return q.applyAxisAngle(V(0,1,0),look.yaw).add(V(p.x,0,p.z));};
 if(view==='cab'){const q=cabEye(p.heading,p.x,p.z,look.yaw),up=clamp((f.y-.5)*.55,0,1.7);return {eye:q.position,target:q.target.add(V(0,up*1.4-look.pitch*3,0)),fov:(tall?80:64)*look.zoom};}
 if(view==='forks'){const q=o(-2.35,Math.max(1.75,f.y+1.75),f.z-1.6);return {eye:q,target:o(-.1,Math.max(.1,f.y-.15-look.pitch),f.z+.6),fov:(tall?66:56)*look.zoom};}
 if(view==='top'){const n=o(0,0,lerp(2,(f.z+1)/2,e.reach));return {eye:V(n.x,(tall?17:14)*look.zoom,n.z),target:n,fov:50};}
 if(view==='side'){const mid=lerp(1.6,(c.target-p.z+f.z)/2-.6,e.reach),away=(tall?11:9.5)*look.zoom*(1+.18*e.reach),y=lerp(1.2,Math.max(1.2,f.y*.7),e.reach);return {eye:turn(o(-away,y+2+look.pitch*3,mid-1.6)),target:o(0,y,mid),fov:tall?62:44};}
 // Behind and to the boom side; as the boom goes out the picture comes round to show how far and how high.
 // Close to the pallet it comes round and up, so the wheel and boom do not hide the forks going in.
 const back=(tall?10.4:8)*look.zoom,h=p.heading+Math.PI+look.yaw+.44+.24*e.near,up=clamp(.5+.2*e.near+look.pitch*.6,.1,1.35),m=o(-.1,1.1,1.4);
 const low:Shot={eye:V(m.x+Math.sin(h)*back*Math.cos(up),m.y+Math.sin(up)*back,m.z+Math.cos(h)*back*Math.cos(up)),target:o(tall?-.05:0,tall?.6:.8,tall?2.5:2.8),fov:tall?58:50};
 if(!e.reach)return low;
 const bay=c.target-p.z,high=Math.max(f.y,c.targetTop*.6),work:Shot={eye:turn(o((tall?-5.6:-5.2)*look.zoom,high+(tall?3.2:2.5)+look.pitch*3,Math.min(f.z,bay)-(tall?5.2:4.3)*look.zoom)),target:o(-.1,lerp(f.y,c.targetTop+.3,.35)+(tall?0:.1),lerp(f.z,bay,.45)),fov:tall?62:52};
 return blendShot(low,work,e.reach);
}
