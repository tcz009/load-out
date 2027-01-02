import * as T from 'three';
import {at} from '../plant/forklift-motion';
import {NEW_SHOT} from '../plant/drive-controls';
import {blendShot,overShoulder,type Shot} from '../plant/platform-view';
import {LIFT,type LiftPose} from './scissor-motion';
import {HALL,REACH,STAGE,lampSpot,onSpot,type Lamp} from './scissor-plan';
/** Where the camera of Lamp Focus stands while the lift is at work, and how it follows. */
export type View='chase'|'platform'|'top';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
/** The part of the picture with no panel, button or stick over it, as shares of its width and height from the top left. */
export const FREE={tall:{x0:.03,x1:.97,y0:.2,y1:.68},wide:{x0:.18,x1:.72,y0:.25,y1:.98}} as const;
/** The mark on the stage only has to be seen: it may come nearer the edge. */
const MARK={tall:{x0:.05,x1:.95,y0:.2,y1:.66},wide:{x0:.05,x1:.9,y0:.27,y1:.9}} as const;
/** A little inside that, because the camera follows a moment late. */
const SPARE={tall:{x:.075,y:.055},wide:{x:.03,y:.055}} as const,WIDEST=84;
/** Half a hard hat across, metres: the first of `people` is the head, and the whole hat stays in. */
export const HAT=.17;
/** Turns a shot, and opens it up if that is not enough, until all of these are in the free part of the picture. */
export function keepIn(s:Shot,people:readonly T.Vector3[],mark:T.Vector3|null,aspect:number,much=1):Shot{
 if(!people.length||much<=0)return s;const tall=aspect<.8,k=tall?'tall':'wide',a=FREE[k],m=MARK[k],e=SPARE[k],d=s.target.clone().sub(s.eye),far=d.length();let yaw=Math.atan2(d.x,d.z),pitch=Math.asin(d.y/far),fov=s.fov;const q=V(0,0,0),yaw0=yaw,pitch0=pitch;
 for(let i=0;i<14;i++){
  const t=Math.tan(fov*Math.PI/360),sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);let left=0,right=0,up=0,down=0;
  const see=(o:T.Vector3,b:{x0:number;x1:number;y0:number;y1:number},r=0)=>{q.copy(o).sub(s.eye);const f=q.x*sy+q.z*cy,z=Math.max(.15,f*cp+q.y*sp),x=.5-(q.x*cy-q.z*sy)/z/(t*aspect)/2,y=.5-(q.y*cp-f*sp)/z/t/2,w=r/z/(t*aspect)/2;left=Math.max(left,b.x0-x+w);right=Math.max(right,x+w-b.x1);up=Math.max(up,b.y0-y);down=Math.max(down,y-b.y1);};
  for(const [i,o] of people.entries())see(o,{x0:a.x0+e.x,x1:a.x1-e.x,y0:a.y0+e.y,y1:a.y1-e.y},i?0:HAT);if(mark)see(mark,m);
  if(Math.max(left,right,up,down)<.002)break;
  if((Math.min(left,right)>0||Math.min(up,down)>0||i>7)&&fov<WIDEST)fov=Math.min(WIDEST,fov+1.5+40*Math.max(Math.min(left,right),Math.min(up,down)));
  yaw+=Math.atan((left-right)*2*t*aspect)*.9;pitch+=Math.atan((up-down)*2*t)*.9;
 }
 yaw=yaw0+(yaw-yaw0)*much;pitch=pitch0+(pitch-pitch0)*much;
 return {eye:s.eye,target:V(s.eye.x+Math.sin(yaw)*Math.cos(pitch)*far,s.eye.y+Math.sin(pitch)*far,s.eye.z+Math.cos(yaw)*Math.cos(pitch)*far),fov:lerp(s.fov,fov,much)};
}
/** The shot for the lift at work, and how far up it is to the lamp from 0 to 1. `people` are the head and hands to keep in it. */
export function focusShot(p:LiftPose,l:Lamp|null,view:View,aspect:number,look:{yaw:number;pitch:number;zoom:number},people:readonly T.Vector3[]):{shot:Shot;up:number}{
 const tall=aspect<.8,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);};let low:Shot;
 if(view==='top'){const f=o(0,0,1.2);low={eye:V(f.x,(tall?14:11)*look.zoom,f.z+.02),target:f,fov:46};}
 else if(view==='platform'){const y=look.yaw,q=o(.05,LIFT.down+2.02,-.5),h=p.heading+y;low={eye:q,target:V(q.x+Math.sin(h)*4,q.y-2.0-look.pitch*3,q.z+Math.cos(h)*4),fov:tall?74:60};}
 else{const d=(tall?6.3:5.2)*look.zoom,h=p.heading+Math.PI+look.yaw+.3,e=clamp(.4+look.pitch,.08,1.35),f=o(0,1.25,.5);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.55,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1:1.15,tall?1.5:1.8),fov:tall?60:50};}
 // Up at the lamp: over the shoulder, under the truss, on to the stage.
 const top=(l?l.y-REACH.low:3)-.15,up=clamp((p.floor-LIFT.down-.25)/Math.max(.5,top-LIFT.down-.25),0,1);if(view==='top')return {shot:low,up};
 const there=!!l&&onSpot(p,lampSpot(l)),shot=up&&l?blendShot(low,overShoulder(p,{x:l.mark.x,y:STAGE.y,z:l.mark.z},there,tall,look.zoom),up):low,s=up*up*(3-2*up);
 // Whoever is on it stays in the picture all the way up and down, unless the player is looking round.
 const much=p.floor>LIFT.down+.02?(view==='platform'?s:1)*clamp(1.4-4*(Math.abs(look.yaw)+Math.abs(look.pitch)),0,1):0;
 return {shot:keepIn(shot,people,there&&up>.95&&l?V(l.mark.x,STAGE.y,l.mark.z):null,aspect,much),up};
}
/** The camera itself: it glides after the shot, and cuts when that is somewhere else altogether. */
export class FocusCamera{
 readonly eye=V(4,5,12);readonly target=V(9,1,6);cut=true;private wanted={eye:V(0,0,0),target:V(0,0,0)};
 follow(camera:T.PerspectiveCamera,v:Shot,dt:number,view:View,/** the player has hold of the picture */looking:boolean,/** no gliding at all */still:boolean){
  const e=v.eye,out=Math.max(0,Math.abs(e.x)-(HALL.x1+5),e.z-(HALL.z1-.7),HALL.z0+.7-e.z);if(out>0){e.x=clamp(e.x,HALL.x0-5,HALL.x1+5);e.z=clamp(e.z,HALL.z0+.7,HALL.z1-.7);e.y+=out*.35;}e.y=Math.min(e.y,view==='top'?14:HALL.h-.5);
  if(!looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);
  const k=this.cut||still?1:1-Math.exp(-dt*(view==='platform'?14:6));this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);camera.position.copy(this.eye);camera.lookAt(this.target);if(Math.abs(camera.fov-v.fov)>.02){camera.fov=lerp(camera.fov,v.fov,k);camera.updateProjectionMatrix();}
 }
}
