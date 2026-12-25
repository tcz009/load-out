export type DriveAxes={throttle:number;steer:number};
export const neutralDrive:DriveAxes={throttle:0,steer:0};
export const DRIVE_DEADZONE=.16;
export const PRECISION_FACTORS={normal:1,precision:.38} as const;
/** Circular, centre-fixed thumb control, no implied real-machine controls. */
export function stickAxes(dx:number,dy:number,radius:number):DriveAxes{
 const mag=Math.hypot(dx,dy)/Math.max(1,radius);
 if(!Number.isFinite(mag)||mag<=DRIVE_DEADZONE)return {...neutralDrive};
 const scale=(Math.min(1,mag)-DRIVE_DEADZONE)/(1-DRIVE_DEADZONE)/mag/Math.max(1,radius);
 const throttle=-dy*scale,steer=dx*scale;
 return {throttle:Math.abs(throttle)<.035?0:throttle,steer:Math.abs(steer)<.035?0:steer};
}
/** Soft ramp while a finger is present only; release has no coasting. */
export function smoothDrive(from:DriveAxes,to:DriveAxes,dt:number):DriveAxes{
 const step=Math.min(1,Math.max(0,dt)*10);
 const axis=(a:number,b:number)=>b===0?0:a+(b-a)*step;
 return {throttle:axis(from.throttle,to.throttle),steer:axis(from.steer,to.steer)};
}
