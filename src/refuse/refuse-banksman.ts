import {fitOf,follow,type LorryPose} from './lorry-drive';
import {LORRY,local,type Point,type Shift,type Spot} from './refuse-plan';
/** The banksman, on their own: what they signal, how that looks, and where they
 * stand. Nothing here draws or moves anybody, so a shared one can take its place. */
export type Signal='back'|'left'|'right'|'steady'|'hold'|'forward';
/** Gone past the mark, or alongside it but not square: they need to pull forward and come again. Holds until there is room to straighten up. */
export function comeAgain(p:Spot,s:Pick<Shift,'stop'>,was:boolean):boolean{const f=fitOf(p,s.stop);return f.on?false:was?f.along<4.2:f.along<.05;}
/** What the banksman shows now: which way the tail has to go, or how far. They only ever say hold it where the lorry really can stay. */
export function signalFor(p:LorryPose,s:Shift,path:readonly Point[],again=comeAgain(p,s,false)):{signal:Signal;text:string}{
 const f=fitOf(p,s.stop);if(f.on&&f.along<.2)return {signal:'hold',text:'HOLD IT THERE'};if(again)return {signal:'forward',text:'PULL FORWARD'};
 const w=follow(p,path,true),ask=w.steer-p.steer/LORRY.maxSteer;
 if(Math.abs(ask)>.3)return ask>0?{signal:'right',text:'WHEEL RIGHT'}:{signal:'left',text:'WHEEL LEFT'};
 return w.left<2.2?{signal:'steady',text:'STEADY · '+w.left.toFixed(1)+' m'}:{signal:'back',text:'BACK · '+Math.round(w.left)+' m'};
}
/** Beside where the back of the lorry stops, out of its way and in the driver's mirror. `i` 1 is the banksman, 0 their mate. */
export function banksmanSpot(s:Pick<Shift,'stop'|'side'>,i:number):Spot{return {...local(s.stop,s.side*(i?2.35:3.55),-6.1),yaw:Math.atan2(Math.sin(s.stop.yaw-s.side*.55),Math.cos(s.stop.yaw-s.side*.55))};}
/** Both wrists in the banksman's own frame, x+ to their left: big, slow and plain from a cab. */
export function signalHands(signal:Signal,time:number):readonly [readonly [number,number,number],readonly [number,number,number]]{
 const w=Math.sin(time*4.4),out=(side:number)=>[[side<0?-.6:-.2,side<0?1.34+.05*w:.93,side<0?.16:.2],[side>0?.6:.2,side>0?1.34+.05*w:.93,side>0?.16:.2]] as const;
 if(signal==='back')return [[-.22,1.27+.13*w,.40-.1*w],[.22,1.27+.13*w,.40-.1*w]];if(signal==='steady')return [[-.36,1.0+.05*w,.38],[.36,1.0+.05*w,.38]];
 if(signal==='forward')return [[-.24,1.3,.34+.14*w],[.24,1.3,.34+.14*w]];
 if(signal==='hold')return [[-.27,1.68,.26],[.27,1.68,.26]];return out(signal==='right'?-1:1);
}
