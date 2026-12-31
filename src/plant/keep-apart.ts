import {at,penetration,type Pt} from './forklift-motion';
import {pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
/** Rule 2: nobody, and nothing in anybody's hands, goes through anybody else. The parts
 * any job on foot can use: what somebody takes up, the way they are about to need, and
 * somewhere to stand while they have it. The job says who gives way to whom. */
type Stood=Pt&{heading:number};
/** A box straight in front of somebody, from so far to so far. */
export const inFront=(w:Stood,id:string,half:number,from:number,to:number):PedestrianSolid=>({id,...at(w,0,(from+to)/2),halfX:half,halfZ:(to-from)/2,yaw:w.heading});
export const wider=(b:PedestrianSolid,by:number):PedestrianSolid=>({...b,halfX:b.halfX+by,halfZ:b.halfZ+by});
const rect=(b:PedestrianSolid,by=0)=>({x:b.x,z:b.z,hx:b.halfX+by,hz:b.halfZ+by,yaw:b.yaw??0});
/** How far one lot of boxes is into the other, at the worst place. 0 is clear. */
export function into(a:readonly PedestrianSolid[],b:readonly PedestrianSolid[],spare=0){let d=0;for(const p of a)for(const q of b)if(Math.abs(p.x-q.x)+Math.abs(p.z-q.z)<4)d=Math.max(d,penetration(rect(p,spare),rect(q)));return d;}
/** The next `most` metres of the way somebody is going. */
export function roadOf(w:Pt,route:readonly Pt[],half:number,most:number):PedestrianSolid[]{
 const out:PedestrianSolid[]=[];let a=w,left=most;for(const q of route){const d=Math.hypot(q.x-a.x,q.z-a.z);if(d<1e-3)continue;const go=Math.min(d,left),b={x:a.x+(q.x-a.x)*go/d,z:a.z+(q.z-a.z)*go/d};out.push({id:'their way',x:(a.x+b.x)/2,z:(a.z+b.z)/2,halfX:half,halfZ:go/2+half*.5,yaw:Math.atan2(b.x-a.x,b.z-a.z)});left-=go;a=b;if(left<=1e-3)break;}return out;
}
/** The same boxes, drawn in where somebody is already stood inside the room round them. */
export const letOut=(w:Pt,boxes:readonly PedestrianSolid[],by:number)=>boxes.flatMap(b=>{for(let k=by;k>=0;k-=.06){const q=wider(b,k);if(pedestrianClear(w,[q]))return [q];}for(const r of [.2,.12]){const q=wider(b,r-.27);if(q.halfX>.02&&q.halfZ>.02&&pedestrianClear(w,[q]))return [q];}return [];});
/** The nearest place off all of `road` that can be stepped to. */
export function stepAside(w:Pt,road:readonly PedestrianSolid[],walls:readonly PedestrianSolid[],most=2.8):Pt|null{
 for(let r=.3;r<=most;r+=.25)for(let i=0;i<20;i++){const a=i*Math.PI/10,p={x:w.x+Math.sin(a)*r,z:w.z+Math.cos(a)*r};if(pedestrianClear(p,road)&&pedestrianClear(p,walls)&&pedestrianSegmentClear(w,p,walls))return p;}return null;
}
