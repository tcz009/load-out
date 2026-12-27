import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {layoutPedBundle} from '../src/barrier/ped-bundle-layout.mjs';
import {pedestrianRoute,type PedestrianSolid} from '../src/render/pedestrian-nav';
import {soloGripAt} from '../src/barrier/solo-carry';
import {pedCarryRoute,pedMarkFacing} from '../src/barrier/ped-carry-route';

const E=Math.PI/2,slot=(x:number,z:number,yaw=E)=>({pos:new T.Vector3(x,0,z),yaw}),Q=[slot(1.18,2.6),slot(1.18,.34),slot(-2.5,.34),slot(-2.5,2.6)],END=slot(-.68,3.73,0);
const JOBS=[{bay:-3.4,slots:[3.545,1.255,-1.035,-3.325].map(z=>slot(1.18,z))},{bay:-4.05,slots:[...Q,END]},{bay:-4.05,slots:[...Q,slot(1.18,-1.92),slot(-2.5,-1.92),END]}];
type Box={x:number;z:number;yaw:number};const HALF=1.11,DEEP=.03;
/** Do two upright barriers, seen from above, cross? */
const cross=(a:Box,b:Box)=>[a.yaw,a.yaw+E,b.yaw,b.yaw+E].every(y=>{const ax=[Math.cos(y),-Math.sin(y)],r=(o:Box)=>HALF*Math.abs(Math.cos(o.yaw-y))+DEEP*Math.abs(Math.sin(o.yaw-y));return Math.abs((a.x-b.x)*ax[0]+(a.z-b.z)*ax[1])<r(a)+r(b);});
describe('Peds carried round the pack and up the lane',()=>{
 for(const {bay,slots} of JOBS)it(slots.length+' peds go out and come home without touching the pack or the line',()=>{
  const n=slots.length,layout=layoutPedBundle(n),packed=(i:number):Box=>({x:bay+layout[i].position[0],z:2.8+layout[i].position[2],yaw:0});
  for(const reverse of [false,true])for(let k=0;k<n;k++){
   const s=slots[k],stock=Array.from({length:n-1-k},(_,i)=>packed(i)),up=slots.slice(0,k).map(o=>({x:o.pos.x,z:o.pos.z,yaw:o.yaw})),others=[...stock,...up];
   const solids:PedestrianSolid[]=others.map((o,i)=>({id:''+i,...o,halfX:1.14,halfZ:.09})),ready=new T.Vector3(bay+layout[n-1-k].position[0],0,4.35),face=pedMarkFacing(s),label=n+'/'+k+(reverse?' home':' out');
   const [from,to,fy,ty,ff,tf]=reverse?[s.pos,ready,s.yaw+Math.PI,0,face,Math.PI]:[ready,s.pos,0,s.yaw,Math.PI,face];
   const pickup=soloGripAt(from,fy,solids,new T.Vector3(-.66,0,4.7),.4,ff)!,drop=soloGripAt(to,ty,solids,pickup?.root,.4,tf)!;expect(pickup&&drop,label).toBeTruthy();
   const route=pedCarryRoute(pickup,drop,fy,reverse,solids)!;expect(route,label).toBeTruthy();
   let here=pickup.root,facing=pickup.facing,yaw=fy;
   const check=(p:{x:number;z:number},f:number,y:number)=>{const held={x:p.x+Math.sin(f)*.4,z:p.z+Math.cos(f)*.4,yaw:y};for(const o of others)expect(cross(held,o),label+' at '+p.x.toFixed(2)+','+p.z.toFixed(2)).toBe(false);return held;};
   for(const g of route){
    if(g.kind==='turn')for(let i=0;i<=20;i++)check(here,g.fromFacing!+(g.facing-g.fromFacing!)*i/20,g.fromYaw!+(g.yaw-g.fromYaw!)*i/20);
    else{const path=[here,...pedestrianRoute(here,g.target,solids)!];expect(g.facing,label).toBeCloseTo(facing);for(let q=1;q<path.length;q++)for(let i=0;i<=20;i++)check({x:path[q-1].x+(path[q].x-path[q-1].x)*i/20,z:path[q-1].z+(path[q].z-path[q-1].z)*i/20},g.facing,g.yaw);}
    here=g.target;facing=g.facing;yaw=g.yaw;
   }
   const end=check(here,facing,yaw);expect(Math.hypot(end.x-to.x,end.z-to.z),label).toBeLessThan(.01);expect(Math.abs(Math.sin(yaw-ty)),label).toBeLessThan(.001);
  }
 });
});
