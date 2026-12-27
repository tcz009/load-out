/** Main Stage working site: the show once the pit line is signed over. All
 * points are measured from the middle of the stage. Beams start at the nine
 * front and eight rear lamps already hanging on the rig. */
import type {FxBeam,FxShow} from './show-fx';

const front:FxBeam[]=[-8,-6,-4,-2,0,2,4,6,8].map((x,i)=>i===3||i===5
 ?{from:[x,7.7,3.4],to:[x*.8,1.05,.9],width:1.5,sweep:.15,gain:.6,floor:1.04}
 :{from:[x,7.7,3.4],to:[x*1.05,.05,12+(i%3)*2.4],sky:[x*2.3,17,21],width:1.25,sweep:1.5,gain:.95,floor:.03,crowd:i===0||i===2||i===6||i===8});
const rear:FxBeam[]=[0,2,5,7].map((k,i)=>{const x=-8.75+k*2.5;return {from:[x,6.75,-2.0],to:[x*1.25,3.4,16],sky:[x*1.9,10.6,17],width:1.05,sweep:1.2,gain:.6+.05*(i%2)};});
export const WORKING_SITE_SHOW:FxShow={
 seed:7219,origin:[0,0,-20],loop:44,palette:[0x59c8ff,0x9a6bff,0xff6fae,0xffc06a],beams:[...front,...rear],glow:[0,4.6,3],
 haze:[
  {at:[-5.5,2.6,1.6],size:[5.4,1.9],colour:0x7fb4ff,strength:.24},{at:[5.5,2.7,1.8],size:[5.4,1.9],colour:0xb79bff,strength:.22},
  {at:[0,6.6,4.4],size:[10.5,2.2],colour:0x86a8e6,strength:.16},{at:[-6,2.8,11],size:[7.5,2.4],colour:0x6d8fd0,strength:.10},{at:[7,3,13],size:[7.5,2.4],colour:0x8c7fd0,strength:.10},
 ],
 confetti:{cannons:[{at:[-9.4,1.5,3.2],aim:[5,18,8.5],spread:4},{at:[-4.4,1.2,3.6],aim:[1.6,15,6],spread:3.6},{at:[4.4,1.2,3.6],aim:[-1.6,15,6],spread:3.6},{at:[9.4,1.5,3.2],aim:[-5,18,8.5],spread:4}],
  shots:[1.6,7.2,15.2,21],pieces:1000,size:.17,floor:.04,colours:[0xffd43b,0xff5a87,0x4ac9ff,0xc8ee3b,0xa98bff,0xfff8e7]},
 fountains:{at:[-8.9,-6,-3.1,3.1,6,8.9].map(x=>[x,1.06,3.2] as const),height:3.1,starts:[1.2,14.8,28],seconds:3.8},
};
