import * as T from 'three';
// Movement for the last load of a compact single-carrier job: the toolbox goes
// aboard, the forklift drives round to the carrier, backs off, and the truck
// closes up and drives away. Plain numbers only, so it can be tested directly.
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const ease=(n:number)=>n*n*(3-2*n);
const part=(u:number,from:number,to:number)=>clamp((u-from)/(to-from));

/** Parked beside the lane, forks pointing along it and clear of the carrier. */
export const COMPACT_PARK={x:-4.5,z:6.1,yaw:Math.PI/2} as const;
export const TIN_SITE={x:-2.75,z:2.55} as const;
/** Long enough for the toolbox to be carried at a walk. */
export const LOAD_SECONDS=10,TIN_SECONDS=7.5,LEAVE_SECONDS=6,LEAVE_DISTANCE=18,BACK_OFF=1.7;
/** Where the two crew wait while the forklift works: clear of its path. */
export const COMPACT_CLEAR=[{x:-5.4,z:4.2},{x:-2.5,z:3.9}] as const;

/** Toolbox and the person carrying it. w=0 on the truck deck, w=1 on site. */
export function tinCarry(w:number,deckX:number,deckY:number,deckZ:number){
 const walk=ease(part(w,.18,.85)),fromDeck=ease(part(w,0,.18)),toFloor=ease(part(w,.85,1));
 const carried=.85,y=T.MathUtils.lerp(T.MathUtils.lerp(deckY,carried,fromDeck),0,toFloor);
 const x=T.MathUtils.lerp(deckX,TIN_SITE.x,walk),z=T.MathUtils.lerp(deckZ,TIN_SITE.z,walk);
 return {tin:{x,y,z},person:{x:x+.6*(1-walk),z:z+.55*walk},walking:walk>0&&walk<1};
}
/** Forklift from its parking place round to the carrier: always nose first, and
 * lined up before the forks reach the carrier, so the last stretch is straight. */
export function forkApproach(v:number,endX:number,endZ:number){
 const lined=endX+1.5,P=[[COMPACT_PARK.x,COMPACT_PARK.z],[-.4,COMPACT_PARK.z],[lined+3.2,endZ],[lined,endZ]];
 const at=(u:number,i:0|1)=>{const q=1-u;return q*q*q*P[0][i]+3*q*q*u*P[1][i]+3*q*u*u*P[2][i]+u*u*u*P[3][i];};
 const slope=(u:number,i:0|1)=>{const q=1-u;return q*q*(P[1][i]-P[0][i])+2*q*u*(P[2][i]-P[1][i])+u*u*(P[3][i]-P[2][i]);};
 const N=48,lengths=[0];for(let k=1;k<=N;k++)lengths.push(lengths[k-1]+Math.hypot(at(k/N,0)-at((k-1)/N,0),at(k/N,1)-at((k-1)/N,1)));
 const curve=lengths[N],roll=(curve+lined-endX)*ease(clamp(v));
 if(roll>=curve)return {x:lined-(roll-curve),z:endZ,yaw:-Math.PI/2,roll:roll/.3};
 let k=1;while(lengths[k]<roll)k++;
 const u=(k-1+(roll-lengths[k-1])/(lengths[k]-lengths[k-1]))/N;
 return {x:at(u,0),z:at(u,1),yaw:Math.atan2(slope(u,0),slope(u,1)),roll:roll/.3};
}
/** Forklift backs out first, then the doors shut, then the truck drives. */
export function truckLeaving(seconds:number,duration=LEAVE_SECONDS){
 const u=clamp(seconds/duration),drive=part(u,.38,1);
 return {backOff:BACK_OFF*ease(part(u,0,.2)),doors:1-ease(part(u,.18,.36)),travel:LEAVE_DISTANCE*drive*drive,driving:drive>0&&drive<1,done:u===1};
}
