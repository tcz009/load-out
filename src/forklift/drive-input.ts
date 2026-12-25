/** Game-only thumb input math, independent of rendering and vehicle data. */
export function thumbAxes(dx:number,dy:number,radius:number){
 const r=Math.max(1,radius);let x=dx/r,y=dy/r;
 const n=Math.hypot(x,y);if(n>1){x/=n;y/=n;}
 const dead=.085;
 if(n<=dead)return {x:0,y:0,steer:0,throttle:0};
 const magnitude=Math.min(1,(Math.min(1,n)-dead)/(1-dead))**1.22,cl=Math.hypot(x,y)||1;
 return {x,y,steer:x/cl*magnitude,throttle:-y/cl*magnitude};
}
/** Existing normal acceleration/braking limits, with an actual proportional
 * speed demand rather than accumulating partial thumb input to full speed. */
export function proportionalDriveSpeed(speed:number,throttle:number,dt:number,acceleration:number,brake:number,forwardLimit:number,reverseLimit:number,creep:boolean){
 const target=throttle>=0?throttle*forwardLimit:throttle*reverseLimit;
 if(Math.abs(throttle)<=.05){
  const stop=brake*(creep?1.15:.75)*dt;
  return Math.sign(speed)*Math.max(0,Math.abs(speed)-stop);
 }
 const braking=target*speed<0||Math.abs(speed)>Math.abs(target);
 const rate=braking?brake:acceleration*Math.abs(throttle);
 const delta=target-speed;
 const next=speed+Math.sign(delta)*Math.min(Math.abs(delta),rate*dt);
 return Math.max(-reverseLimit,Math.min(forwardLimit,next));
}
