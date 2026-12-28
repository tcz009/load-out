import type {CargoProfile} from '../plant/forklift-motion';
import type {Kind} from './toilet-plan';
/** What the forks find under each unit, measured on the models in the kit, and
 * how a tall light load rocks when it is driven roughly. Game maths, no drawing.
 * Not operating guidance. */
const tines={tineAt:.29,channelBottom:.012,engageMin:.9,engageMax:1.17,foot:.01} as const;
export const LOADS:Readonly<Record<Kind,CargoProfile>>={
 wc:{...tines,hx:.5625,hz:.65,slab:.11,height:2.35,loaded:2.35,footX:.48,footZ:.6,channelWalls:[[0,.048],[-.43,.048],[.43,.048]]},
 access:{...tines,hx:.9025,hz:1.016,slab:.11,height:2.35,loaded:2.35,footX:.82,footZ:.98,channelWalls:[[0,.048],[-.43,.048],[.43,.048],[-.77,.05],[.77,.05]]},
 urinal:{...tines,hx:.825,hz:.825,slab:.11,height:1.86,loaded:1.86,footX:.78,footZ:.78,channelWalls:[[0,.048],[-.43,.048],[.43,.048],[-.77,.05],[.77,.05]]},
};
/** Lean of the load on the forks. `side` + goes over to the machine's left, `fore` + goes over forwards. */
export type Sway={side:number;fore:number;vs:number;vf:number};
export const STILL:Sway={side:0,fore:0,vs:0,vf:0};
/** Lean where it starts to look bad, and where it goes over. */
export const ROCKING=.105,OVER=.19;
const SPRING=17.6,DAMP=1.7;
/** Radians of steady lean for each metre a second squared; more with the forks up. */
export const give=(fork:number)=>.029*(1+Math.max(0,fork-.35)*1.5);
/** One step. `along` is the machine's own acceleration, `across` the pull of the
 * bend towards its left; the load leans the other way from both. A knock comes
 * in as a sudden change of speed. */
export function rock(s:Sway,along:number,across:number,fork:number,dt:number,knock=0):Sway{
 const k=give(fork),to=(p:number,v:number,a:number):[number,number]=>{const n=v+(SPRING*(-k*a-p)-DAMP*v)*dt;return [p+n*dt,n];};
 const [side,vs]=to(s.side,s.vs,across),[fore,vf]=to(s.fore,s.vf+SPRING*k*knock,along);return {side,fore,vs,vf};
}
export const lean=(s:Sway)=>Math.hypot(s.side,s.fore);
export type Mood='steady'|'rocking'|'over';
export const mood=(s:Sway):Mood=>lean(s)>OVER?'over':lean(s)>ROCKING?'rocking':'steady';
