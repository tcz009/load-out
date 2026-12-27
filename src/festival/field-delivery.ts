import { PRECISION_FACTORS, type DriveAxes } from '../telehandler/drive-input';
/** Fictional game lane and proportional steering, not real machine guidance. */
export const FIELD_DELIVERY_START=[41,.09,15] as const;
export const FIELD_DELIVERY_TARGET=[41,.09,-17] as const;
export const FIELD_DELIVERY_RADIUS=1.7;
export type FieldDeliveryPose={x:number;z:number;heading:number};
const limit=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
export function fieldDeliveryDrive(pose:FieldDeliveryPose,axes:DriveAxes,dt:number,precision=false):FieldDeliveryPose{
  const throttle=limit(axes.throttle,-1,1),steer=limit(axes.steer,-1,1),seconds=limit(dt,0,.18)*(precision?PRECISION_FACTORS.precision:1);
  if(!seconds||!throttle&&!steer)return pose;
  const dir=throttle||(steer?.32:0),speed=(dir<0?2.5:3.6)*dir;
  const heading=pose.heading+steer*(dir<0?-1:1)*1.12*seconds;
  const mid=(pose.heading+heading)/2;
  return {x:limit(pose.x+Math.sin(mid)*speed*seconds,36.5,44),z:limit(pose.z+Math.cos(mid)*speed*seconds,-23,27),heading};
}
export function fieldDeliveryDistance(x:number,z:number){return Math.hypot(x-FIELD_DELIVERY_TARGET[0],z-FIELD_DELIVERY_TARGET[2]);}
/** The landing is behind the machine, so driving on only takes it further away. */
export function fieldDeliveryBehind(x:number,z:number,heading:number){return (FIELD_DELIVERY_TARGET[0]-x)*Math.sin(heading)+(FIELD_DELIVERY_TARGET[2]-z)*Math.cos(heading)<0;}
