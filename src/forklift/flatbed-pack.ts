import {balanceOf,fetchable,type Lorry} from './flatbed-load';
import {atOnce,type Slow} from './flatbed-way';
import type {Vec3,Yaw} from '../game/types';

/** A load still to go on, and the way round it comes off the forks. */
export interface ToLoad{uid:string;typeId:string;yaw:Yaw}
export interface Put{uid:string;pos:Vec3}
/** How far in the middle of a load can go from the side it is loaded from, in cells. */
const REACH=2;
/** A good order and place for what is left, starting from what is already on. Null when it cannot all go on like this. */
export type Packed={puts:Put[];balance:number;/** how many go in with no play at all, something solid touching both ends */tight:number;/** the first of them */snug:string|null};
/** Nothing to spare: a load or the cab at both ends. Past the tail there is only air. */
export function tightAt(state:Lorry['state'],pos:Vec3,dims:readonly number[]):boolean{
 const [x,y,z]=pos,[w,h,d]=dims as [number,number,number],full=(b:number)=>{for(let a=x;a<x+w;a++)for(let c=y;c<y+h&&c<state.H;c++)if(state.getCell(a,c,b))return true;return false;};
 return z>0&&full(z-1)&&(z+d>=state.D||full(z+d));
}
export const packing=(lorry:Lorry,left:readonly ToLoad[],floor:number,highest:number,roll:()=>number=Math.random,tries=70):Packed|null=>atOnce(findPacking(lorry,left,floor,highest,roll,tries));
/** The same, a little at a time. */
export function* findPacking(lorry:Lorry,left:readonly ToLoad[],floor:number,highest:number,roll:()=>number=Math.random,tries=70,/** places already looked at and not wanted */not?:ReadonlySet<string>):Slow<Packed|null>{
 let best:Packed|null=null;
 for(let t=0;t<tries;t++){
  const state=lorry.state.clone(),l:Lorry={...lorry,state},puts:Put[]=[];let tight=0,snug:string|null=null;const order=[...left].map(v=>[roll(),v] as const).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);let ok=true;
  for(const load of order){
   yield;
   const [w,h,d]=state.dimsOf(load.typeId,1,load.yaw),spots:{pos:Vec3;score:number}[]=[];
   for(let x=0;x+w<=state.W&&x+w/2<=REACH;x++)for(let z=0;z+d<=state.D;z++){
    let top=0;for(let a=x;a<x+w;a++)for(let b=z;b<z+d;b++)for(let y=top;y<state.H;y++)if(state.getCell(a,y,b))top=y+1;
    if(top>highest||top+h>state.H)continue;
    // It goes on from the near side, so nothing may stand in front of the place.
    const pos:Vec3=[x,top,z];if(!fetchable(l,pos,[w,h,d])||not?.has(String(pos))||!state.canPlace(load.typeId,pos,1,load.yaw).ok)continue;
    const next=state.clone();next.place({uid:load.uid,typeId:load.typeId,pos,up:1,yaw:load.yaw});spots.push({pos,score:balanceOf({...l,state:next})+x*6-top*8-(tightAt(state,pos,[w,h,d])?60:0)+roll()*40});
   }
   const spot=spots.sort((a,b)=>b.score-a.score)[0];if(!spot){ok=false;break;}
   if(tightAt(state,spot.pos,[w,h,d])){tight++;snug??=load.uid;}
   state.place({uid:load.uid,typeId:load.typeId,pos:spot.pos,up:1,yaw:load.yaw});puts.push({uid:load.uid,pos:spot.pos});
  }
  if(!ok||!state.metrics().valid)continue;const balance=balanceOf(l);
  // A bit of play for everything comes first: a gap exactly as long as the load only takes it dead square.
  if(balance>=floor&&(!best||best.balance<floor||tight<best.tight||tight===best.tight&&balance>best.balance)||balance<floor&&(!best||best.balance<floor&&balance>best.balance))best={puts,balance,tight,snug};if((!best!.tight||t>=20)&&best!.balance>=Math.min(92,floor+25))break;
 }
 return best&&best.balance>=floor?best:null;
}

/** Whether a load on the lorry can be driven up to and lifted off as things stand. */
export const canFetch=(l:Lorry,uid:string)=>{const p=l.state.pieces.find(q=>q.uid===uid);return !!p&&fetchable(l,p.pos,l.state.dimsOfPiece(p));};
/** The load that has to move so that the rest go on with more play than `tight` of them having none, or null when moving one is no help. */
export function* toMove(lorry:Lorry,left:readonly ToLoad[],on:readonly ToLoad[],tight:number,roll:()=>number=Math.random):Slow<string|null>{
 let move:string|null=null,least=tight;
 for(const s of on){if(!canFetch(lorry,s.uid))continue;const state=lorry.state.clone();state.remove(s.uid);const p=yield* findPacking({...lorry,state},[...left,s],0,2,roll,30);if(p&&p.tight<least){least=p.tight;move=s.uid;if(!least)break;}}
 return move;
}
/** For the player: which load on the lorry is in the way, and of which one still to come. */
export function* inTheWay(lorry:Lorry,left:readonly ToLoad[],on:readonly ToLoad[],roll:()=>number=Math.random):Slow<{move:string;of:string}|null>{
 if(!left.length||!on.length)return null;const p=yield* findPacking(lorry,left,0,2,roll);if(p&&!p.tight)return null;
 const move=yield* toMove(lorry,left,on,p?p.tight:99,roll),long=(l:ToLoad)=>lorry.state.dimsOf(l.typeId,1,l.yaw)[2];
 return move?{move,of:p?.snug??[...left].sort((a,b)=>long(b)-long(a))[0]!.uid}:null;
}
