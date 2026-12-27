import type * as T from 'three';
import {SIGNAL_YARD,YARD_PROP_URLS,buildEventYard,loadYardDressing,yardLight,type YardMark} from './event-yard';

/** Signal Check's own names for its shared event yard. */
export const SIGNAL_YARD_URLS=Object.fromEntries(SIGNAL_YARD.props.map(([id])=>[id,YARD_PROP_URLS[id]]));
export const SIGNAL_DRESSING=SIGNAL_YARD.props;
/** The crew and kit stay inside this rectangle for the whole job. */
export const SIGNAL_WORK={x0:-3.2,x1:3.2,z0:-3,z1:3.2} as const;
export const signalLight=(scene:T.Scene,renderer?:T.WebGLRenderer)=>yardLight(scene,SIGNAL_YARD.light,renderer);
export const buildSignalYard=(marks:readonly YardMark[])=>buildEventYard(SIGNAL_YARD,marks);
export const loadSignalDressing=(load?:(url:string)=>Promise<T.Group>)=>loadYardDressing(SIGNAL_YARD,load);
