/** Shared rules for every show effect: quality levels, repeatable randomness
 * and the closed-form motion the shaders and the tests both use. No Three.js
 * scene code here, so it can be tested without a renderer. */
export type FxQuality='low'|'medium'|'high';
export type FxPoint=readonly [number,number,number];

/** Share of each effect that is drawn at every Graphics quality level. */
export const FX_LEVELS:Record<FxQuality,{confetti:number;streaks:number;haze:number;mist:number}>={
 low:{confetti:.35,streaks:.4,haze:.5,mist:0},
 medium:{confetti:.7,streaks:.7,haze:1,mist:1},
 high:{confetti:1,streaks:1,haze:1,mist:1},
};
let current:FxQuality='high';
/** Follows the player's Graphics quality setting, Auto included. */
export const setFxQuality=(level:FxQuality)=>{current=level;};
export const fxQuality=()=>current;
/** A scene that is already dropping detail on a slow phone takes its effects down too. */
export function lowerQuality(level:FxQuality,steps:number):FxQuality{const order:FxQuality[]=['low','medium','high'];return order[Math.max(0,order.indexOf(level)-Math.max(0,steps))];}

/** Same seed, same show. */
export function fxRandom(seed:number){let n=seed>>>0;return()=>((n=(n*1664525+1013904223)>>>0)/4294967296);}
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
export const ease=(x:number)=>{x=clamp01(x);return x*x*(3-2*x);};

/** Nothing in a show may flash more than three times a second. Every repeated
 * brightness change uses this slow breath; one-off bursts keep SHELL_GAP. */
export const BREATH_HZ=.25;
export const SHELL_GAP=.6;

/** One full lighting look: beams on the crowd, a lift into the sky, and back. */
export const LOOK_SECONDS=18;
export function beamLift(t:number){const s=((t%LOOK_SECONDS)+LOOK_SECONDS)%LOOK_SECONDS;return ease((s-6.5)/2.4)-ease((s-13.2)/2.4);}
/** Which pair of palette colours is showing, and how far the slow fade has got. */
export const COLOUR_SECONDS=6;
export function colourStep(t:number){const s=Math.max(0,t)/COLOUR_SECONDS,step=Math.floor(s);return {step,mix:ease((s-step-.72)/.28)};}

/** Paper: quick out of the cannon, then drag wins and it flutters down at its
 * own falling speed. */
export const PAPER_DRAG=1.7;
export const paperHeight=(y0:number,vy:number,fall:number,t:number)=>y0+(vy+fall)*(1-Math.exp(-PAPER_DRAG*t))/PAPER_DRAG-fall*t;
/** The moment a piece touches the floor, so it can lie flat and stay there. */
export function paperLandTime(y0:number,vy:number,fall:number,floor:number){
 let lo=0,hi=1;while(paperHeight(y0,vy,fall,hi)>floor&&hi<120)hi*=2;
 // Skip the climb: start the search from the top of the arc.
 if(vy>0)lo=Math.log((vy+fall)/fall)/PAPER_DRAG;
 if(paperHeight(y0,vy,fall,lo)<=floor)return lo;
 for(let i=0;i<32;i++){const m=(lo+hi)/2;if(paperHeight(y0,vy,fall,m)>floor)lo=m;else hi=m;}
 return hi;
}

/** Aerial shells are decoration, spaced so two never burst together. */
export type FxShell={at:number;from:FxPoint;burst:FxPoint;radius:number;colour:number;heart:number;kind:'peony'|'willow'|'ring'};
export function spaceShells<S extends {at:number}>(shells:readonly S[],gap=SHELL_GAP):S[]{
 let last=-Infinity;return [...shells].sort((a,b)=>a.at-b.at).map(s=>{const at=Math.max(s.at,last+gap);last=at;return {...s,at};});
}
