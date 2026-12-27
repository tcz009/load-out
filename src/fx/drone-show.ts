/** Drone Show Crew: the little concert under the light pictures. The outer lamps
 * fan out into the sky and leave the middle dark for the drones to draw on; the
 * inner lamps light the crowd. Beams start at lamps already hanging on the truss. */
import type {FxBeam,FxShow} from './show-fx';

const lamp=(i:number)=>[-7+i*1.75,4.6,-9.66] as const;
const sky=(i:number,x:number,y:number):FxBeam=>({from:lamp(i),to:[x,y,-14],width:1.1,sweep:1.1,gain:.62});
const crowd=(i:number,x:number,z:number):FxBeam=>({from:lamp(i),to:[x,.05,z],width:1.15,sweep:1,gain:.7,floor:.02,crowd:true});
export const DRONE_SHOW:FxShow={
 seed:9041,loop:60,palette:[0xffd26a,0x4ee8fa,0xf784cf],glow:[0,3,-8],
 beams:[sky(0,-17,19),sky(1,-11.5,21),crowd(2,-5.5,-.6),crowd(3,-1.6,1.4),crowd(5,1.6,1.4),crowd(6,5.5,-.6),sky(7,11.5,21),sky(8,17,19)],
 haze:[{at:[-4.5,2.2,-7.4],size:[5.6,1.7],colour:0x6fb6ff,strength:.18},{at:[4.5,2.3,-7.2],size:[5.6,1.7],colour:0xc08cff,strength:.17},{at:[0,2.4,-2],size:[11,1.8],colour:0x6d8fd0,strength:.09}],
};
