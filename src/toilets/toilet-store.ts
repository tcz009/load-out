import {wayRound} from './toilet-run';
import {LANE,type Point,type Shift,type Task} from './toilet-plan';
/** Where the fence kit lies before it goes up: small lots dropped down both sides,
 * outside the line, so nobody carries anything far. The back stays open for the
 * forklift. GUESS: how many lots, and that they are down before the toilets go in. */
export type Lot=Readonly<{x:number;z:number;/** 1 on the right of the compound, -1 on the left. */side:1|-1}>;
/** From the fence line out to where a lot starts, and the ground it covers from there. */
export const LOT={out:4.6,near:-.95,far:2.2,back:-3,front:2.6} as const;
export type Kit='blocks'|'panels'|'cloth';
export type Rest=Readonly<{lot:number;/** How many of its kind lie under it. */k:number}>;
export type Store=Readonly<{lots:readonly Lot[];rest:Record<Kit,readonly Rest[]>;/** The walk with each, in metres. */carry:Record<Kit,readonly number[]>}>;
const long=(l:readonly Point[])=>l.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-l[i][0],p[1]-l[i][1]),0);
export function storeOf(p:Shift):Store{
 const f=p.fence,deep=f.z1-f.z0,n=Math.max(2,Math.round(deep/7)),a=f.z1-1.5,b=f.z0-1,lots=Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1)).flatMap(z=>([1,-1] as const).map((side):Lot=>({side,z,x:(side>0?f.x1:f.x0)+side*LOT.out})));
 const wall={x0:f.x0-LANE+.02,x1:f.x1+LANE-.02,z0:f.z0-LANE+.02,z1:f.z1+LANE-.02},local={panels:.95,blocks:-1.35,cloth:-2.3} as const;
 const near=(kit:Kit,x:number,z:number)=>{const goal:Point=[x<=f.x0+.1?f.x0-LANE:x>=f.x1-.1?f.x1+LANE:x,z>=f.z1-.1?f.z1+LANE:z<=f.z0+.1?f.z0-LANE:z];return lots.map((l,lot)=>({lot,d:long(wayRound([[(l.side>0?f.x1:f.x0)+l.side*LANE,l.z+local[kit]],goal],[wall]))})).sort((q,r)=>q.d-r.d)[0];};
 const lay=(kit:Kit,at:readonly {x:number;z:number}[])=>{const best=at.map(q=>near(kit,q.x,q.z));/* the first to go lies on top */return {rest:best.map((q,i):Rest=>({lot:q.lot,k:best.slice(i+1).filter(o=>o.lot===q.lot).length})),carry:best.map(q=>q.d)};};
 const blocks=lay('blocks',p.blocks),panels=lay('panels',p.panels),cloth=lay('cloth',p.panels);
 return {lots,rest:{blocks:blocks.rest,panels:panels.rest,cloth:cloth.rest},carry:{blocks:blocks.carry,panels:panels.carry,cloth:cloth.carry}};
}
/** What a task is fetched from, if anything. */
export const lotFor=(s:Store,t:Task):number|null=>t.stage==='blocks'||t.stage==='panels'||t.stage==='cloth'?s.rest[t.stage][t.i].lot:null;
