import {overlaps,penetration,wrapAngle,type Solid} from './forklift-motion';
/** What every machine that lifts a person has in common, whatever is underneath:
 * the levers it is given, how a platform starts and stops, what it may touch and
 * how it stands against a mark. Pure game maths in metres, not operating guidance.
 * The scissor lift is built on this; a boom lift or a hoist can be as well. */
/** Every value runs from -1 to 1, so a lever moved a little asks for a little. */
export type LiftInput={throttle:number;steer:number;lift:number;creep?:boolean};
export type LiftEvent={kind:'bump'|'overhead'|'raised'|'top'|'landed';id:string;/** speed at contact */hit:number};
export type Rect={x:number;z:number;hx:number;hz:number;yaw:number};
/** One part of a machine that can touch something: its footprint and how high it reaches.
 * A solid with its underside above `top` is passed under. Give a `bottom` to a part
 * that hangs in the air, such as a basket on a boom, and it passes over low things. */
export type Part={rect:Rect;top:number;bottom?:number};
const rectOf=(s:Solid):Rect=>({x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0});
const level=(p:Part,s:Solid,gap=0)=>(s.y0??0)<p.top+gap&&(p.bottom===undefined||(s.y1??Infinity)>p.bottom-gap);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** How deep a machine, given as its parts, is in each solid. */
export function depths(parts:readonly Part[],solids:readonly Solid[]){
 const out=new Map<string,number>();
 for(const s of solids){const r=rectOf(s);let deep=0;for(const p of parts)if(!deep&&level(p,s))deep=penetration(p.rect,r);if(deep>1e-6)out.set(s.id,Math.max(deep,out.get(s.id)??0));}
 return out;
}
/** Every solid within `gap` of any part. */
export function near(parts:readonly Part[],solids:readonly Solid[],gap:number){
 const out=new Set<string>();for(const s of solids)for(const p of parts)if(level(p,s,gap)&&overlaps({...p.rect,hx:p.rect.hx+gap,hz:p.rect.hz+gap},rectOf(s)))out.add(s.id);return out;
}
/** Remembers what the machine is against, so that one contact is told once. */
export class Contacts{
 private touching=new Set<string>();
 /** The solid that stops a move. Something already touching never holds the
  * machine: any move that does not go deeper is allowed, so there is always a way out. */
 stops(from:readonly Part[],to:readonly Part[],solids:readonly Solid[]){const was=depths(from,solids);for(const [id,d] of depths(to,solids))if(d>(was.get(id)??0)+1e-5)return id;return null;}
 /** True the first time only, until the machine has moved clear again. */
 fresh(id:string){if(this.touching.has(id))return false;this.touching.add(id);return true;}
 settle(parts:readonly Part[],solids:readonly Solid[]){if(!this.touching.size)return;const now=near(parts,solids,.05);for(const id of this.touching)if(!now.has(id))this.touching.delete(id);}
 clear(){this.touching.clear();}
}
/** How far and how fast a platform goes. `down` and `top` are heights of its floor. */
export type RaiseRule={down:number;top:number;up:number;lower:number;liftAccel:number};
/** The next platform speed: proportional to the lever, gentle at the start and at both ends. */
export function raiseSpeed(p:{floor:number;rise:number},lift:number,dt:number,rule:RaiseRule,creep:boolean){
 const room=lift>0?rule.top-p.floor:p.floor-rule.down,want=lift*(lift>0?rule.up:rule.lower)*clamp(room/.22,.16,1)*(creep?.45:1),step=rule.liftAccel*dt*(want===0?2.4:1);return p.rise+clamp(want-p.rise,-step,step);
}
/** A spot to stop on, facing `heading`. */
export type Spot={x:number;z:number;heading:number};
/** Where the machine stands compared with a mark: + across to its left, + past the mark. */
export function lineUp(p:{x:number;z:number;heading:number},m:Spot){const dx=p.x-m.x,dz=p.z-m.z,s=Math.sin(m.heading),c=Math.cos(m.heading);return {across:dx*c-dz*s,along:dx*s+dz*c,yaw:wrapAngle(p.heading-m.heading)};}
