import {describe,expect,it} from 'vitest';
import {game} from './flatbed-play';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {packing,type ToLoad} from '../src/forklift/flatbed-pack';
import {Loader} from '../src/forklift/flatbed-loader';
import {dice} from './flatbed-play';
import type {Yaw} from '../src/game/types';

const quarter=(yaw:number)=>((Math.round(yaw/(Math.PI/2))%4)+4)%4 as Yaw;
/** Something solid at both ends of a place, worked out here from the bed itself. */
function noPlay(state:any,pos:readonly number[],dims:readonly number[]):boolean{
 const [x,y,z]=pos as [number,number,number],[w,h,d]=dims as [number,number,number],full=(b:number)=>{for(let a=x;a<x+w;a++)for(let c=y;c<y+h&&c<state.H;c++)if(state.getCell(a,c,b))return true;return false;};
 return z>0&&full(z-1)&&(z+d>=state.D||full(z+d));
}
/** The best that can be done with what is still to go on: how many loads get no play. */
const least=(lorry:any,left:ToLoad[])=>{let best=99;for(let s=1;s<=12&&best;s++){const p=packing(lorry,left,0,2,dice(s),40);if(!p)continue;const state=lorry.state.clone();let tight=0;for(const put of p.puts){const l=left.find(q=>q.uid===put.uid)!;if(noPlay(state,put.pos,state.dimsOf(l.typeId,1,l.yaw)))tight++;state.place({uid:l.uid,typeId:l.typeId,pos:put.pos,up:1,yaw:l.yaw});}best=Math.min(best,tight);}return best;};
/** The crew with this load on the forks: where do they mean to put it? */
function choice(n:number,uid:string,seed:number):{g:any;put:readonly number[]|null}{
 const g=game(n),c=g.cargos.find((q:any)=>q.uid===uid),b=g.solids().find((q:any)=>q.id===uid);
 Object.assign(g,{carry:c,seat:{ahead:3,across:0,yaw:0,hw:b.hw,hd:b.hd,height:b.y1-b.y0}});c.state='carried';Object.assign(g.fork,{x:-7,z:-1,heading:0});g.changed();
 // The way there does not matter here, only the place.
 const hands=new Loader(seed,7).begin({...g.yard(),solids:[]}) as any;hands.part='think';hands.step({...g.yard(),solids:[]},1/60);return {g,put:hands.put};
}
describe('room to get the loads in',()=>{
 it('shift 14: wherever the crew put the dolly, the long mats still have some play',()=>{
  const g=game(13),dolly=g.cargos.find((c:any)=>c.typeId==='base_plate_dolly'),mats=g.cargos.find((c:any)=>c.typeId==='flooring-heavy-pallet-loaded'),bad:string[]=[],places=new Set<string>();
  for(let seed=1;seed<=60;seed++){const {g:now,put}=choice(13,dolly.uid,seed);expect(put,'a place for it').toBeTruthy();places.add(String(put));
   const lorry=now.lorries()[0];expect(lorry.state.place({uid:dolly.uid,typeId:dolly.typeId,pos:put,up:1,yaw:quarter(dolly.yaw+Math.PI/2)}).ok).toBe(true);
   if(least(lorry,[{uid:mats.uid,typeId:mats.typeId,yaw:quarter(mats.yaw+Math.PI/2)}]))bad.push(`seed ${seed}: dolly at ${put}`);}
  expect(places.size,'they do not always choose the same').toBeGreaterThan(1);expect(bad).toEqual([]);
 },30_000);
 it('on every shift the plan for a lorry leaves play wherever that can be done',()=>{
  const bad:string[]=[];for(const [n,level] of FORKLIFT_LEVELS.entries()){const g=game(n);for(const [t,lorry] of g.lorries().entries()){
   const left:ToLoad[]=g.cargos.filter((c:any)=>c.truck===t).map((c:any)=>({uid:c.uid,typeId:c.typeId,yaw:quarter(c.yaw+Math.PI/2)}));if(!left.length)continue;const can=least(lorry,left);
   for(let seed=21;seed<=26;seed++){const p=packing(lorry,left,24,2,dice(seed))??packing(lorry,left,0,2,dice(seed));expect(p,`${level.id} ${seed}`).toBeTruthy();const state=lorry.state.clone();let tight=0;for(const put of p!.puts){const l=left.find(q=>q.uid===put.uid)!;if(noPlay(state,put.pos,state.dimsOf(l.typeId,1,l.yaw)))tight++;state.place({uid:l.uid,typeId:l.typeId,pos:put.pos,up:1,yaw:l.yaw});}
    if(tight&&!can)bad.push(`${level.id} lorry ${t+1} seed ${seed}: ${tight} with no play`);}}}
  expect(bad).toEqual([]);
 },58_000);
});
