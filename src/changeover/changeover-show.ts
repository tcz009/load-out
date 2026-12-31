import type {FxBeam,FxShow} from '../fx/show-fx';
import {ACTS} from '../touring/tour-day';
import {TRUSS,type ActId} from './changeover-plan';
/** The tour's own fictional acts. */
export const actName=(id:ActId)=>ACTS.find(a=>a.id===id)!.name;
/** The next act's lights, from the lamps already hanging over this stage. */
const LAMPS=[0,1,2,3,4,5,6,7].map(i=>-5.6+i*1.6);
const front:FxBeam[]=LAMPS.map((x,i)=>({from:[x,5.8,TRUSS.front],to:[x*1.3,-1.45,13+(i%3)*2],sky:[x*2.2,14,20],width:1.1,sweep:1.4,gain:.85,floor:-1.47,crowd:i%2===0}));
const rear:FxBeam[]=LAMPS.filter((_,i)=>i%2===1).map((x,i)=>({from:[x,5.8,TRUSS.back],to:[x*.8,.02,.6],width:.8,sweep:.5,gain:.6+.05*(i%2),floor:.01}));
export const CHANGE_SHOW:FxShow={seed:2612,loop:44,palette:[0x59c8ff,0x9a6bff,0xff6fae,0xffc06a],beams:[...front,...rear],glow:[0,3,3],haze:[{at:[-3.5,2,-3.4],size:[4,1.6],colour:0x7fb4ff,strength:.18},{at:[3.5,2.1,-3.2],size:[4,1.6],colour:0xb79bff,strength:.16},{at:[0,.6,10],size:[9,2],colour:0x86a8e6,strength:.1}]};
