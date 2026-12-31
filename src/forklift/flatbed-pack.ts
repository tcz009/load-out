import {balanceOf,type Lorry} from './flatbed-load';
import {atOnce,type Slow} from './flatbed-way';
import type {Vec3,Yaw} from '../game/types';

/** A load still to go on, and the way round it comes off the forks. */
export interface ToLoad{uid:string;typeId:string;yaw:Yaw}
export interface Put{uid:string;pos:Vec3}
/** How far in the middle of a load can go from the side it is loaded from, in cells. */
const REACH=2;
/** A good order and place for what is left, starting from what is already on. Null when it cannot all go on like this. */
export type Packed={puts:Put[];balance:number;/** how many go in with no play at all, something solid touching both ends */tight:number};
/** Nothing to spare: a load or the cab at both ends. Past the tail there is only air. */
export function tightAt(state:Lorry['state'],pos:Vec3,dims:readonly number[]):boolean{
 const [x,y,z]=pos,[w,h,d]=dims as [number,number,number],full=(b:number)=>{for(let a=x;a<x+w;a++)for(let c=y;c<y+h&&c<state.H;c++)if(state.getCell(a,c,b))return true;return false;};
 return z>0&&full(z-1)&&(z+d>=state.D||full(z+d));
}
export const packing=(lorry:Lorry,left:readonly ToLoad[],floor:number,highest:number,roll:()=>number=Math.random,tries=70):Packed|null=>atOnce(findPacking(lorry,left,floor,highest,roll,tries));
/** The same, a little at a time. */
export function* findPacking(lorry:Lorry,left:readonly ToLoad[],floor:number,highest:number,roll:()=>number=Math.random,tries=70):Slow<Packed|null>{
 let best:Packed|null=null;
 for(let t=0;t<tries;t++){
  const state=lorry.state.clone(),l:Lorry={...lorry,state},puts:Put[]=[];let tight=0;const order=[...left].map(v=>[roll(),v] as const).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);let ok=true;
  for(const load of order){
   yield;
   const [w,h,d]=state.dimsOf(load.typeId,1,load.yaw),spots:{pos:Vec3;score:number}[]=[];
   for(let x=0;x+w<=state.W&&x+w/2<=REACH;x++)for(let z=0;z+d<=state.D;z++){
    let top=0;for(let a=x;a<x+w;a++)for(let b=z;b<z+d;b++)for(let y=top;y<state.H;y++)if(state.getCell(a,y,b))top=y+1;
    if(top>highest||top+h>state.H)continue;
    // It goes on from the near side, so nothing may stand in front of the place.
    let shut=false;for(let a=0;a<x&&!shut;a++)for(let b=z;b<z+d&&!shut;b++)for(let y=top;y<top+h&&!shut;y++)shut=!!state.getCell(a,y,b);
    const pos:Vec3=[x,top,z];if(shut||!state.canPlace(load.typeId,pos,1,load.yaw).ok)continue;
    const next=state.clone();next.place({uid:load.uid,typeId:load.typeId,pos,up:1,yaw:load.yaw});spots.push({pos,score:balanceOf({...l,state:next})+x*6-top*8-(tightAt(state,pos,[w,h,d])?60:0)+roll()*40});
   }
   const spot=spots.sort((a,b)=>b.score-a.score)[0];if(!spot){ok=false;break;}
   if(tightAt(state,spot.pos,[w,h,d]))tight++;
   state.place({uid:load.uid,typeId:load.typeId,pos:spot.pos,up:1,yaw:load.yaw});puts.push({uid:load.uid,pos:spot.pos});
  }
  if(!ok||!state.metrics().valid)continue;const balance=balanceOf(l);
  // A bit of play for everything comes first: a gap exactly as long as the load only takes it dead square.
  if(balance>=floor&&(!best||best.balance<floor||tight<best.tight||tight===best.tight&&balance>best.balance)||balance<floor&&(!best||best.balance<floor&&balance>best.balance))best={puts,balance,tight};if((!best!.tight||t>=20)&&best!.balance>=Math.min(92,floor+25))break;
 }
 return best&&best.balance>=floor?best:null;
}
