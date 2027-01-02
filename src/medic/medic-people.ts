import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import type {CrewTemplate} from '../render/crew-skin';
import {BOTTLE,SEAT,STAGE,hash} from './medic-plan';
import {HAND_NIA,MedicSim,TABLE_NIA,bottleOnTable} from './medic-sim';
import {GuestFigures,YELLOW,groove,lookOf,waveHand,type GuestPose} from './guest-figures';
/** Everybody in the picture, put where the piece says they are: Nia's own finished figure, the two friends, the crowd, and
 * the act. Hands are placed on the thing itself, so what is held is held. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n)),soft=(u:number)=>{const k=clamp(u);return k*k*(3-2*k);},lerp=T.MathUtils.lerp;
/** Nia has the bottom half of the bottle and they take the top half. */
export const HER_HALF=-.052,THEIR_HALF=.056;
/** How far the bottle is tipped to them as it is handed over, radians. */
const TILT=.5;
const DIZZY_LOOK={shirt:0x2f86d6,trouser:0x3b4f6b,skin:0xcf9877,hair:0x5b3d28,hat:YELLOW,size:1},FRIEND_LOOK={shirt:0xff5fa2,trouser:0x2c3350,skin:0x915c3e,hair:0x261c19,long:true,size:.975};
/** Somewhere from somebody's own side: their left, up, and ahead. */
const from=(p:{x:number;z:number;yaw:number},left:number,up:number,on:number)=>V(p.x+Math.cos(p.yaw)*left+Math.sin(p.yaw)*on,up,p.z-Math.sin(p.yaw)*left+Math.cos(p.yaw)*on);
const ACT=[{x:0,z:STAGE.z0+2.9},{x:-2.5,z:STAGE.z0+1.5},{x:2.6,z:STAGE.z0+1.6}];
export class MedicPeople{
 readonly guests:GuestFigures;private crew=makeMojoCrew('crew',1);readonly cast:CrewCast;readonly bottle=new T.Group();private phase=0;private last=V();private evening=false;/** where her hand was when she let go */private let=V();private look=V();/** the picture has just jumped */cut=true;readonly dizzy:number;readonly friend:number;
 constructor(readonly scene:T.Scene,audio:ConstructorParameters<typeof CrewCast>[0]|AudioEngine,private sim:MedicSim,model:CrewTemplate|null){
  const n=sim.crowd.length;this.dizzy=n;this.friend=n+1;this.guests=new GuestFigures([...sim.crowd.map((_,i)=>lookOf(i)),DIZZY_LOOK,FRIEND_LOOK,...ACT.map((_,i)=>({...lookOf(900+i),shirt:[0x17181d,0xff8426,0x8f5cf0][i],hat:undefined}))]);scene.add(this.guests.group,this.crew.actors[0].root,this.bottle);
  this.cast=new CrewCast(audio);this.cast.add('medic',this.crew.actors[0],model,5);
  const clear=new T.MeshStandardMaterial({color:0x9ed8f5,roughness:.12,metalness:.05,transparent:true,opacity:.78}),cap=new T.MeshStandardMaterial({color:0x2a6fd0,roughness:.5}),label=new T.MeshStandardMaterial({color:0xf6fbff,roughness:.7});
  const body=new T.Mesh(new T.LatheGeometry([[0,0],[.031,0],[BOTTLE.r,.008],[BOTTLE.r,.15],[.031,.172],[.014,.196],[.014,.206],[0,.206]].map(([x,y])=>new T.Vector2(x,y)),20).translate(0,-BOTTLE.h/2,0),clear),top=new T.Mesh(new T.CylinderGeometry(.017,.017,.019,14).translate(0,BOTTLE.h/2-.0095,0),cap),band=new T.Mesh(new T.CylinderGeometry(BOTTLE.r+.0005,BOTTLE.r+.0005,.045,20,1,true).translate(0,-.005,0),label);for(const m of [body,top,band]){m.castShadow=true;this.bottle.add(m);}
 }
 get nia(){return this.crew.actors[0];}
 private from(p:{x:number;z:number;heading:number},v:T.Vector3){return v.clone().sub(V(p.x,0,p.z)).applyAxisAngle(V(0,1,0),-p.heading);}
 /** `job` is how much of the piece went by in `dt`. */
 update(dt:number,time:number,camera:T.PerspectiveCamera,dots:number,job=dt,still=false){
  const s=this.sim,g=this.guests,beat=still?0:1,later=['dance','wave','done'].includes(s.phase)||s.phase==='later'&&s.bottle==='none';if(later!==this.evening){this.evening=later;for(let i=0;i<g.poses.length;i++)g.jump(i);}
  s.crowd.forEach((c,i)=>{const p=g.poses[i],v=Math.hypot(c.vx,c.vz);Object.assign(p,{x:c.x,z:c.z,yaw:c.yaw+c.look*.25*(i%2?1:-1)});groove(p,i,time,beat*(1-clamp(v*1.4)*.8));this.clear(p,camera,dt);if(c.look>.05){const to=Math.atan2(s.centre.x-c.x,s.centre.z-c.z)-p.yaw;p.turn=lerp(p.turn,clamp(Math.atan2(Math.sin(to),Math.cos(to)),-1,1),c.look);}if(v>.3){p.right=p.left=null;}});
  this.clear(g.poses[this.friend],camera,dt);ACT.forEach((a,i)=>{const p=g.poses[this.friend+1+i];Object.assign(p,{x:a.x,y:STAGE.h,z:a.z,yaw:Math.PI});groove(p,i===0?511:700+i*3,time,beat);if(i===0){p.right=V(a.x+.22,STAGE.h+1.02,a.z-.3);p.left=V(a.x-.22,STAGE.h+1.02+.03*beat*Math.sin(time*13),a.z-.3);}else p.right=waveHand(p,-1,still?0:time*.9+i);});
  this.two(time,later,still);this.cut=false;g.update(job);this.her(dt,time,camera,dots,job,still);
 }
 /** Nobody's head or back fills the picture: whoever stands between it and the two it is about thins out, and comes back after. */
 private clear(p:GuestPose,camera:T.PerspectiveCamera,dt:number){const s=this.sim,e=camera.position,x=p.x-e.x,z=p.z-e.z,hid=(t:{x:number;z:number})=>{const ax=t.x-e.x,az=t.z-e.z,l=Math.hypot(ax,az)||1,on=(x*ax+z*az)/l,off=Math.abs(x*az-z*ax)/l;return on>-.3&&on<l-.35&&off<.42+.22*on/l;};const to=Math.hypot(x,z)<(s.phase==='dance'||s.phase==='wave'||s.phase==='done'?3.4:2.3)||hid(s.nia)||(s.led||s.down>0||s.phase==='dance'||s.phase==='wave')&&p!==this.guests.poses[this.dizzy]&&hid(s.dizzy)?0:1;p.show=this.cut?to:clamp(p.show+Math.sign(to-p.show)*dt*4);}
 /** The one who came over dizzy, and the friend. */
 private two(time:number,later:boolean,still:boolean){
  const s=this.sim,d=this.guests.poses[this.dizzy],f=this.guests.poses[this.friend],beat=still?0:1;Object.assign(d,{x:s.dizzy.x,z:s.dizzy.z,yaw:s.dizzy.yaw,roll:0,back:0,turn:0,left:null,right:null});Object.assign(f,{x:s.friend.x,z:s.friend.z,yaw:s.friend.yaw,roll:0,back:0,turn:0,left:null,right:null});
  if(later){groove(d,41,time,1.25*beat);groove(f,67,time+.2,1.1*beat);d.left=from(d,.24,1.05+.04*Math.sin(time*13)*beat,.27);d.right=waveHand(d,-1,still?.1:time);f.left=from(f,.25,1.62,.1);f.right=from(f,-.22,1.06,.27);d.turn=f.turn=0;return;}
  f.drop=.01;f.lean=.03;f.nod=0;const sway=Math.sin(time*1.3)*.02*beat;
  if(s.phase==='find'||s.phase==='hello'||s.phase==='take'){
   const up=s.phase==='take'?1-soft(s.at/.7):1;Object.assign(d,{lean:.12+.43*up,nod:.1+.3*up,drop:.015+.05*up,roll:sway,left:from(d,.2,lerp(.95,1.17,up),lerp(.15,.66,up)),right:from(d,-.2,lerp(1,1.17,up),lerp(.28,.66,up))});
   if(s.phase==='find'){f.left=waveHand(f,1,still?0:time,.975);f.right=from(f,-.3,1.62,.12);}else f.right=from(f,-.08,1.2,.22);return;}
  const u=soft(s.down),hold=clamp(s.arm);// Boots stay put; the bottom goes down and back on to the rug, over a back that leans forward and comes up again.
  Object.assign(d,{drop:.02+.735*u,back:SEAT.back*soft(s.down*1.05),lean:.1+.42*Math.sin(Math.PI*clamp(s.down))+.06*u,nod:.16-.06*u,roll:sway*(1-u)});
  const knee=(side:number)=>this.guests.knees[this.dizzy][side<0?0:1].clone().add(V(0,.085,0)).add(from({x:0,z:0,yaw:d.yaw},side*-.01,0,-.07)),near=s.phase==='lower'||s.phase==='rise'?soft(s.phase==='rise'?1:s.at/.45):0,arm=from(d,-.4,lerp(.99,.74,u),lerp(lerp(.28,.02,near),-.05,u)+.15*Math.sin(Math.PI*clamp(s.down)));d.right=s.down>0||hold>0?arm.lerp(knee(-1),s.down>=1?1-soft(hold):0):null;d.left=s.down>0?from(d,.22,.86,.05).lerp(knee(1),u):null;
  if(s.down>=1){f.lean=.1;f.nod=.3;}
  if(s.phase==='offer'||s.phase==='drink'||s.phase==='later'){
   const b=this.carry(time),top=b.at.clone().add(V(0,THEIR_HALF,0).applyQuaternion(b.turn)),grip=this.palm(top,b.turn);d.right=knee(-1).lerp(grip,s.phase==='offer'?soft((s.offer-.18)/.42):1);if(s.phase!=='offer'){const sip=this.sip();d.nod=lerp(.1,-.22,sip);d.lean=.12-.04*sip;}}
 }
 /** Where their wrist goes for the hand to be round the bottle. */
 private palm(at:T.Vector3,turn:T.Quaternion){const fore=at.clone().sub(this.guests.arms[this.dizzy][0].elbow).normalize(),up=V(0,1,0).applyQuaternion(turn),square=fore.clone().addScaledVector(up,-fore.dot(up)).normalize();return at.clone().addScaledVector(square,-(BOTTLE.r+.031)).addScaledVector(fore,-.03);}
 /** Which way her knuckles lie round something: on from her own arm, square to it, and a little across her. No wrist is bent for show. */
 private knuckles(side:1|-1,at:T.Vector3,along:T.Vector3,across:number){const way=at.clone().sub(V(side*.17,1.06,.06)).normalize();way.x+=across;return way.addScaledVector(along,-way.dot(along)).normalize();}
 private sip(){const s=this.sim;return s.phase==='drink'?soft((s.at-.9)/.7)*(1-soft((s.at-3.1)/.7)):0;}
 /** The bottle: on the table, in her hand, between them, and up to their mouth. */
 private carry(_time:number):{at:T.Vector3;turn:T.Quaternion}{
  const s=this.sim,up=new T.Quaternion(),t=bottleOnTable(),table=V(t.x,t.y,t.z),n={x:s.nia.x,z:s.nia.z,yaw:s.nia.heading},held=from(n,-.2,1.07,.31),give=from(SEAT,-.05,.74,.02);
  if(s.bottle==='table')return {at:table,turn:up};if(s.phase==='grab')return {at:table.lerp(held,soft((s.grab-.5)/.5)).add(V(0,Math.sin(Math.PI*clamp((s.grab-.5)/.5))*.04,0)),turn:up};
  if(s.phase==='offer')return {at:held.lerp(give,soft((s.offer-.12)/.46)),turn:this.tip(TILT*soft((s.offer-.12)/.46))};
  if(s.bottle==='guest'){const k=this.sip(),gone=s.phase==='drink'?soft(s.at/.9):1;return {at:from(SEAT,-.1,.6,-.12).lerp(give,1-gone).lerp(from(SEAT,-.02,.80,-.235),k),turn:this.tip(lerp(TILT*(1-gone),1.75,k))};}
  return {at:held,turn:up};
 }
 /** Tipped over towards whoever is sat down. */
 private tip(by:number){return new T.Quaternion().setFromAxisAngle(V(Math.cos(SEAT.yaw),0,-Math.sin(SEAT.yaw)),-by);}
 private her(dt:number,time:number,camera:T.PerspectiveCamera,dots:number,job:number,still:boolean){
  const s=this.sim,n=s.nia,a=this.crew.actors[0],skin=this.cast.skin('medic'),g=this.guests,b=this.carry(time);a.root.position.set(n.x,0,n.z);a.root.rotation.y=n.heading;const moved=Math.hypot(n.x-this.last.x,n.z-this.last.z),walking=moved>1e-4&&moved<.5;if(walking)this.phase+=moved*4.4;this.last.set(n.x,0,n.z);
  this.bottle.visible=s.bottle!=='none';this.bottle.position.copy(b.at);this.bottle.quaternion.copy(b.turn);
  const own=(p:T.Vector3)=>this.from(n,p);let reach=0,crouch=0,one=false,right=V(-.2,.9,.2),left=V(.2,.9,.2);const lower=b.at.clone().add(V(0,HER_HALF,0).applyQuaternion(b.turn));let rightOn=0,arm=0;const way=V(0,1,0);
  // Her far hand goes across to their forearm, over the top of it, and stays there all the way down to the rug.
  if(s.arm>0){const r=g.arms[this.dizzy][0];right=own(r.elbow.clone().lerp(r.wrist,.66));one=true;arm=soft(s.arm);reach=s.phase==='lower'?soft(s.at/.4):s.phase==='rise'?arm:s.phase==='take'?arm:0;way.copy(own(r.elbow.clone().add(V(n.x,0,n.z)).sub(r.wrist))).normalize();}
  if(s.phase==='grab'){rightOn=s.grab<.5?soft(s.grab/.42):1;right=own(lower);reach=s.grab<.5?soft(s.grab/.42):1-soft((s.grab-.5)/.45);one=true;}
  else if(s.bottle==='nia'||s.bottle==='both'){rightOn=1;right=own(lower);if(s.phase==='offer'){reach=soft(s.offer/.25);left=V(.17,.58,.28);this.let.copy(right);}}
  else if(s.phase==='drink'){rightOn=0;const k=soft(s.offer);reach=k;right=V(-.2,.8,.16).lerp(this.let,k);left=V(.17,.58,.28);}
  if(skin){const r=skin.grips.R;if(s.raise>0){const k=soft(s.raise),w=still?0:Math.sin(time*7)*.28*k;r.at.set(-.34-Math.sin(w)*.12,lerp(1.1,1.70,k),.2);r.along.set(Math.cos(w),Math.sin(w),0);r.fingers=(r.fingers??V()).set(-Math.sin(w),Math.cos(w),.05);r.hold='wave';r.weight=clamp(s.raise*1.6);r.elbow=V(-.6,-.5,-.1);}
   else{r.elbow=null;if(arm>0){r.at.copy(right);r.along.copy(way);r.fingers=this.knuckles(-1,right,way,.1);r.hold='mug';r.curl=1;r.weight=arm;}else if(rightOn>0){r.at.copy(right);r.along.set(0,1,0);r.along.copy(own(V(n.x,0,n.z).add(V(0,1,0).applyQuaternion(b.turn))));r.fingers=this.knuckles(-1,right,r.along,.3);r.hold='mug';r.curl=1;r.weight=rightOn;}else if(s.phase==='drink'&&s.offer>0){r.at.copy(right);r.curl=soft(s.offer);r.weight=clamp(s.offer*1.6);}else r.weight=Math.max(0,r.weight-job*3);}
   const d=g.poses[this.dizzy];skin.watch=s.phase==='find'||s.phase==='lead'||s.phase==='water'||s.phase==='carry'||s.phase==='grab'?null:this.look.set(d.x,s.down>.5?.85:1.55,d.z);}
  a.pose(this.phase,walking,crouch,reach,.76,{hands:[arm>0&&s.down>0?right.clone().addScaledVector(right.clone().sub(V(-.17,1.06,.06)).normalize(),.07):right,left],one,lean:reach>0?.02:undefined});this.cast.feel('medic',s.phase==='wave'||s.phase==='done'||s.phase==='dance'?'well-done':null);this.cast.update(dt,camera,dots,job);
 }
 dispose(){this.cast.dispose();this.crew.dispose();this.guests.dispose();this.bottle.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});this.bottle.removeFromParent();}
}
export {TABLE_NIA,HAND_NIA,hash};
