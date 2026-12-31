import * as T from 'three';
import type {ForkliftMotion,ForkPose} from '../plant/forklift-motion';

/** One hint at a time, and only while it is true. Driver warnings fade once
 * their cause has gone; what the forks are doing now comes before them. */
export const WARN_SECONDS=2.5;
export type PalletEntry=Pick<ReturnType<ForkliftMotion['entry']>,'inserted'|'level'|'across'|'yaw'|'engaged'>;
export class RestockHints{
 private issue='';private issueAt=-99;private blockedAt=-99;
 clear(){this.issueAt=this.blockedAt=-99;}
 /** Once a frame: what stopped the machine, and which lever was refused. */
 step(time:number,blocked:boolean,issue:string|undefined,entry:PalletEntry|null,moving=false){
  if(issue){this.issue=issue;this.issueAt=time;}
  // Meeting the pallet with the forks right home is arriving, not a problem.
  if(entry?.engaged||(!blocked&&moving))this.blockedAt=-99;
  else if(blocked)this.blockedAt=time;
 }
 /** `entry` is null while carrying or withdrawing; `floor` means the pallet was
  * set down outside the bay; `note` is the standing instruction. */
 text(time:number,note:string,e:PalletEntry|null,floor:boolean):string{
  const home=!!e&&e.engaged&&Math.abs(e.level)<.025;
  if(time-this.issueAt<(home?.4:WARN_SECONDS))return this.issue;
  if(home)return floor?'Not checked in. Raise the same pallet and take it to the yellow bay.':'Forks home. Raise the pallet.';
  // Tips at the pallet face but above or below the openings. The levelling aid
  // has finished by here, so this is for the player to put right.
  if(e&&e.inserted>-.35&&e.inserted<.15&&Math.abs(e.across)<.35&&Math.abs(e.yaw)<.3&&Math.abs(e.level)>.05)return e.level>0?'Forks are too high for the openings. Lower them a touch.':'Forks are too low for the openings. Raise them a touch.';
  return time-this.blockedAt<WARN_SECONDS?'Something is in the way. Stop and check the camera.':note;
 }
}

/** Looking back along the machine from ahead of it. An upright phone is narrow,
 * so there it stands further ahead and higher: load, driver and the way back all
 * fit, seen past the lorry's corner at the tail lift and over the cold store. */
export function restockRearView(p:Pick<ForkPose,'x'|'z'|'heading'>,aspect:number){
 const f=new T.Vector3(Math.sin(p.heading),0,Math.cos(p.heading)),side=new T.Vector3(f.z,0,-f.x),at=(ahead:number,left:number,y:number)=>new T.Vector3(p.x,y,p.z).addScaledVector(f,ahead).addScaledVector(side,left);
 return aspect<.85?{eye:at(5.5,-4.2,5.2),target:at(.2,.2,.7),fov:70}:{eye:at(4,-4.7,4.1),target:at(-1.7,0,.9),fov:64};
}
