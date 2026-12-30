import * as T from 'three';
// Movement for the last load of a compact single-carrier job: the toolbox goes
// aboard, the forklift drives round to the carrier, backs off, and the truck
// closes up and drives away. Plain numbers only, so it can be tested directly.
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const ease=(n:number)=>n*n*(3-2*n);
const part=(u:number,from:number,to:number)=>clamp((u-from)/(to-from));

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
/** Forklift backs out first, then the doors shut, then the truck drives. */
export function truckLeaving(seconds:number,duration=LEAVE_SECONDS){
 const u=clamp(seconds/duration),drive=part(u,.38,1);
 return {backOff:BACK_OFF*ease(part(u,0,.2)),doors:1-ease(part(u,.18,.36)),travel:LEAVE_DISTANCE*drive*drive,driving:drive>0&&drive<1,done:u===1};
}
