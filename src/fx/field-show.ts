/** Field to Festival: the night show on Main Stage and in the Live Lounge.
 * Beams start at the lamps already hanging on the two front trusses. */
import {LOUNGE,MAIN} from '../festival/festival-layout';
import type {FxBeam,FxShow} from './show-fx';
import type {FxShell} from './fx-core';

const deck=MAIN.deck+.17,lip=MAIN.z+5.85;
const FAN=[-3.4,3.5,0,-1.1,0,1.1,0,-3.5,3.4];
const main:FxBeam[]=FAN.map((fan,i)=>{
 const x=MAIN.x-8+i*2,from=[x,MAIN.roof-.3,MAIN.z+5.15] as const;
 // Two lamps stay home and light the band.
 if(i===2||i===6)return {from,to:[MAIN.x+(i===2?-2.7:2.7),deck,MAIN.z+1.7],width:1.9,sweep:.2,gain:.75,floor:deck};
 return {from,to:[x+fan,.1,MAIN.z+13+(i%3)*2.6],sky:[MAIN.x+(i-4)*4.6,25,MAIN.z+(i%2?15:9)],width:1.35,sweep:1.6,gain:1.05,floor:.02,crowd:i===1||i===3||i===5||i===7};
});
const lounge:FxBeam[]=[0,1,2,3].map(i=>{const x=LOUNGE.x-3.6+i*2.4,edge=i===0||i===3;
 return {from:[x,LOUNGE.roof-.6,LOUNGE.z+3.6],to:edge?[x,.1,LOUNGE.z+10]:[LOUNGE.x+(i-1.5)*2.2,LOUNGE.deck+.04,LOUNGE.z+1.5],width:edge?.95:1.25,sweep:edge?.6:.12,gain:.8,floor:edge?.02:LOUNGE.deck+.04};});
const BLUE=0x63c9ff,VIOLET=0xb07bff,AQUA=0x59efd0,GOLD=0xffc06a,PINK=0xff6fae;
const shell=(at:number,x:number,y:number,radius:number,kind:FxShell['kind'],colour:number,heart:number):FxShell=>({at,from:[MAIN.x+x*.35,2,-46],burst:[MAIN.x+x,y,-46],radius,kind,colour,heart});
export const FIELD_SHOW:FxShow={
 seed:46368,loop:36,palette:[BLUE,VIOLET,AQUA,GOLD,PINK],beams:[...main,...lounge],glow:[MAIN.x,6,MAIN.z+4],
 haze:[
  {at:[MAIN.x-5,MAIN.deck+1.5,MAIN.z+.4],size:[5.2,2.1],colour:0x7fb4ff,strength:.22},
  {at:[MAIN.x+5,MAIN.deck+1.6,MAIN.z+.8],size:[5.2,2.1],colour:0xb79bff,strength:.20},
  {at:[MAIN.x,MAIN.roof-1.6,MAIN.z+5.6],size:[10,2.6],colour:0x86a8e6,strength:.13},
  {at:[MAIN.x-6,3.4,MAIN.z+13],size:[8,2.7],colour:0x6d8fd0,strength:.10},
  {at:[MAIN.x+7,3.6,MAIN.z+15],size:[8,2.7],colour:0x8c7fd0,strength:.10},
  {at:[LOUNGE.x,LOUNGE.deck+1.4,LOUNGE.z+1.6],size:[4.4,1.6],colour:0xffd2a0,strength:.14},
 ],
 confetti:{cannons:[{at:[MAIN.x-9,deck+.5,lip],aim:[4.5,20,8.5],spread:4.2},{at:[MAIN.x+9,deck+.5,lip],aim:[-4.5,20,8.5],spread:4.2}],
  shots:[2.4,15.4],pieces:900,size:.25,floor:.02,colours:[0xffd43b,0xff5a87,0x4ac9ff,0xc8ee3b,0xa98bff,0xfff8e7]},
 fountains:{at:[-7.4,-4.6,4.6,7.4].map(x=>[MAIN.x+x,deck,lip-.35] as const),height:3.6,starts:[1.5,14.6,24],seconds:3.6},
 // Behind the stage and well above its roof, one at a time.
 shells:[
  shell(4.4,-9,20,5.6,'peony',GOLD,PINK),shell(5.7,9,22,5.8,'peony',BLUE,0xffffff),shell(7.2,0,23,6.4,'willow',0xffc878,GOLD),
  shell(9.6,-11,21,5.2,'ring',PINK,GOLD),shell(10.8,11,20,5.6,'peony',VIOLET,AQUA),
  shell(17.6,-7,22,5.8,'peony',AQUA,0xffffff),shell(18.9,8,21,5.4,'ring',GOLD,BLUE),shell(20.3,0,23,6.6,'willow',0xffd9a0,PINK),
  shell(26.2,-10,21,5.6,'peony',PINK,GOLD),shell(27.3,10,22,5.6,'peony',BLUE,VIOLET),shell(28.7,-2,24,6.4,'willow',0xffc878,0xffffff),
 ],
};
