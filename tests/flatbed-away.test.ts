import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {FLATBEDS,FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {KERB,EDGES,depth} from '../src/forklift/flatbed-yard';
import {Away,gateFor,inTheWay,outline,sizeOf} from '../src/forklift/flatbed-away';
import {frenzyJimSpot} from '../src/forklift/jim-spot';
import {SendOff,strapsFor} from '../src/forklift/flatbed-send-off';
import {game} from './flatbed-play';

describe('the loaded lorries leave the yard',()=>{
 FORKLIFT_LEVELS.forEach((level,n)=>it(`shift ${n+1}: every lorry gets out of the gate and touches nothing on the way`,()=>{
  const g=game(n),lorries=g.trucks.map((t:any,i:number)=>({x:t.x,size:sizeOf(FLATBEDS[level.trucks[i]!.flatbedId]!.grid)})).map((l:any)=>({...l,away:new Away(l.x,l.size)}));
  const [a,b]=gateFor(lorries.map((l:any)=>({line:l.away.line,size:l.size}))),spot=frenzyJimSpot(level.trucks.map(t=>FLATBEDS[t.flatbedId]!.grid)),jim={x:spot.x,z:spot.z,yaw:0,hw:.4,hd:.4,y0:0,y1:1.8,id:'jim'};
  // The last lorry goes first, so the one behind it has a clear run.
  for(let i=lorries.length-1;i>=0;i--){const {away,size}=lorries[i];
   const fixed=[...EDGES.slice(0,4).filter(k=>k.x<KERB.x1),...EDGES.slice(4),jim];
   for(const [z0,z1] of [[KERB.z0,a],[b,KERB.z1]] as const)fixed.push({x:KERB.x1+.08,z:(z0+z1)/2,yaw:0,hw:.08,hd:(z1-z0)/2,y0:0,y1:.42,id:'kerb'});
   for(const other of lorries.slice(0,i))fixed.push(...outline({x:other.x,z:0,yaw:0,gone:0},other.size));
   let last=away.at,t=0;while(!away.gone&&t<40){t+=1/60;const p=away.step(1/60);expect(Math.hypot(p.x-last.x,p.z-last.z)).toBeLessThan(.12);last=p;for(const o of outline(p,size))for(const f of fixed)expect(depth(o,f),`lorry ${i+1} in ${f.id} at ${JSON.stringify(p)}`).toBeLessThan(.001);}
   expect(away.out).toBe(true);expect(t).toBeLessThan(20);
   expect(inTheWay(away.line,size,[{x:8,z:4,yaw:0,hw:.7,hd:1.3,y0:0,y1:2,id:'body'}])).toBe(lorries.length===1||i===0);
   expect(inTheWay(away.line,size,[{x:-5,z:2,yaw:0,hw:.7,hd:1.3,y0:0,y1:2,id:'body'}])).toBe(false);}
 }));
 it('straps go over every load, down to the bed both sides, and through nothing',()=>{
  const deck=()=>1.07,box=(x:number,z:number,y:number,hw:number,hd:number,h:number)=>({x,z,yaw:0,hw,hd,y0:y,y1:y+h,id:'l'});
  for(const loads of [[box(-.95,-.9,1.07,.5,.5,1),box(.45,-2.1,1.07,1,.5,.5),box(.45,-2.1,1.57,.5,.5,1)],[box(0,1,1.07,1.2,2,1),box(-1,-2,1.07,.25,1,.5),box(1,-2.4,1.07,.25,.25,1)],[box(1.2,0,1.07,.25,.25,.4)]]){
   const straps=strapsFor(loads,1.5,deck);expect(straps.length).toBeLessThanOrEqual(loads.length+1);
   for(const l of loads)expect(straps.some(s=>Math.abs(s.z-l.z)<l.hd)).toBe(true);
   for(const s of straps){expect(s.over[0]![1]).toBeLessThan(1.07);expect(s.over.at(-1)![1]).toBeLessThan(1.07);expect(s.over[0]![0]).toBeLessThan(-1.5);expect(s.over.at(-1)![0]).toBeGreaterThan(1.5);
    for(let i=1;i<s.over.length;i++)for(let u=0;u<=1;u+=.05){const [ax,ay]=s.over[i-1]!,[bx,by]=s.over[i]!,x=ax+(bx-ax)*u,y=ay+(by-ay)*u;for(const l of loads)if(Math.abs(s.z-l.z)<l.hd)expect(Math.abs(x-l.x)<l.hw&&y>l.y0&&y<l.y1,`${x},${y}`).toBe(false);}}
  }
 });
 it('a load still coming to rest when the straps go on is put to rest first, and leaves with its lorry',()=>{
  const g=game(0),group=new T.Group(),to=new T.Vector3(6,1.4,-1);let left=-1;
  Object.assign(g,{award:()=>null,clearInputs(){},settling:[{group,from:new T.Vector3(6,1.6,-1),to,turn:new T.Quaternion(),end:new T.Quaternion(),t:.2}],strapDown(){left=g.settling.length;throw new Error('far enough');}});
  expect(()=>g.beginFinishClosing()).toThrow('far enough');expect(left).toBe(0);expect(group.position.distanceTo(to)).toBeLessThan(1e-6);
 });
 it('the lorry waits for the machine to be out of its way, then goes, and the gate shuts behind it',()=>{
  for(const two of [false,true]){
   const grid=FLATBEDS.rigid18!.grid,off=new SendOff(two?[{x:2.35,size:sizeOf(grid)},{x:12.1,size:sizeOf(FLATBEDS.rigid26!.grid)}]:[{x:6.4,size:sizeOf(grid)}]),body=(x:number,z:number)=>[{x,z,yaw:0,hw:.7,hd:1.3,y0:0,y1:2.6,id:'body'}],near=two?body(7.4,3):body(9,4),away=body(-6,1);
   for(let i=0;i<1200;i++)off.step(1/60,near);expect(off.stage).toBe(two?'clear':'clear');expect(off.tight).toBe(1);expect(off.away.every(a=>a.along===0||two)).toBe(true);
   let t=0;while(off.stage!=='done'&&t<60){off.step(1/60,away);t+=1/60;}
   expect(off.stage).toBe('done');expect(off.open).toBe(0);expect(off.away.every(a=>a.out)).toBe(true);expect(t).toBeLessThan(two?42:28);
   const quick=new SendOff([{x:6.4,size:sizeOf(grid)}]);quick.skip();expect(quick.stage).toBe('done');expect(quick.away[0]!.out).toBe(true);
  }
 });
});
