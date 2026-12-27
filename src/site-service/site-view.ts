import * as T from 'three';
/** A solid the opening view must show whole: centre on the ground, half sizes and height, in metres. */
export type ViewBox=readonly [x:number,z:number,halfX:number,halfZ:number,height:number];
/** One standing crew member. */
export const crewBox=(p:{x:number;z:number}):ViewBox=>[p.x,p.z,.3,.3,1.8];
const SIDE=.93,UP=.86;
/** Ordinary wide screens keep a margin: the building stays in the picture and people near the edge do not look tilted.
 * Tall phones, and phones on their side, need every bit of the screen. */
export const roomy=(aspect:number)=>aspect>1&&aspect<2.8?.68:1;
/** Finds the closest camera that shows every box, centred, looking along `-offset`. Works for any screen shape,
 * so phones do not cut kit off at the edge or fill a third of the picture with empty ground.
 * Returns the point to look at when the camera stands `offset` away from it. */
export function siteFocus(boxes:readonly ViewBox[],offset:T.Vector3,fov:number,aspect:number,out=new T.Vector3()){
 const back=offset.clone().normalize(),right=new T.Vector3(0,1,0).cross(back).normalize(),up=back.clone().cross(right),tanY=Math.tan(T.MathUtils.degToRad(fov/2)),room=roomy(aspect),tx=tanY*aspect*SIDE*room,ty=tanY*UP*room;
 let r=-Infinity,l=-Infinity,t=-Infinity,b=-Infinity;const p=new T.Vector3();
 for(const [x,z,hx,hz,h] of boxes)for(let i=0;i<8;i++){p.set(x+(i&1?hx:-hx),i&2?h:0,z+(i&4?hz:-hz));const u=p.dot(right),v=p.dot(up),d=p.dot(back);r=Math.max(r,u+tx*d);l=Math.max(l,-u+tx*d);t=Math.max(t,v+ty*d);b=Math.max(b,-v+ty*d);}
 const depth=Math.max((r+l)/(2*tx),(t+b)/(2*ty));
 return out.set(0,0,0).addScaledVector(right,(r-l)/2).addScaledVector(up,(t-b)/2).addScaledVector(back,depth-offset.length());
}
