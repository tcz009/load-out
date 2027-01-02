import {wrapAngle,type Pt} from './forklift-motion';
/** The last few metres on to a mark: a machine draws itself straight, a little
 * at a time and only while it is being driven there, so lining up by thumb is
 * nice and not fussy. Game help: nobody is moved who is not moving already. */
export type DrawIn={/** how near the mark it starts */from:number;/** no further off the line than this */across:number;/** nor turned further than this */yaw:number;/** metres across for a metre driven */slide:number;/** radians for a metre driven */turn:number;/** never past the mark */short?:boolean};
export function drawIn(p:{x:number;z:number;heading:number;speed:number},to:Pt&{heading:number},dt:number,r:DrawIn,clear:()=>boolean,/** the point that is being lined up, this far ahead of its middle */ahead=0){
 if(Math.abs(p.speed)<.08)return false;const s=Math.sin(to.heading),c=Math.cos(to.heading),yaw=wrapAngle(p.heading-to.heading),x=p.x+Math.sin(p.heading)*ahead-to.x,z=p.z+Math.cos(p.heading)*ahead-to.z,across=x*c-z*s,along=x*s+z*c;
 if(Math.hypot(across,along)>r.from||Math.abs(across)>r.across||Math.abs(yaw)>r.yaw)return false;
 const go=Math.abs(p.speed)*dt,old={x:p.x,z:p.z,heading:p.heading},by=Math.max(-r.slide*go,Math.min(r.slide*go,-across)),round=Math.max(-r.turn*go,Math.min(r.turn*go,-yaw));
 // Turned about the point that is being lined up, so that does not wander off while the tail comes round.
 p.heading=wrapAngle(p.heading+round);p.x+=c*by+(Math.sin(old.heading)-Math.sin(p.heading))*ahead;p.z+=-s*by+(Math.cos(old.heading)-Math.cos(p.heading))*ahead;if(!clear()){Object.assign(p,old);return false;}return true;
}
