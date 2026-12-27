import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {pedestrianClear,pedestrianRoute,pedestrianRouteLength,pedestrianSegmentClear,type PedestrianPoint,type PedestrianSolid} from '../src/render/pedestrian-nav';
/** Obstacles and walkers recorded from the Main Stage strike, where one route
 * search took 0.7-1.5 seconds and froze the game while the cable came back. */
type Recorded={name:string;from:PedestrianPoint;goal:PedestrianPoint;solids:[string,number,number,number,number,number][]};
const recorded=(JSON.parse(readFileSync(new URL('./fixtures/main-stage-strike-routes.json',import.meta.url),'utf8')) as Recorded[])
  .map(r=>({...r,solids:r.solids.map(([id,x,z,halfX,halfZ,yaw]):PedestrianSolid=>({id,x,z,halfX,halfZ,yaw}))}));
const named=(name:string)=>recorded.find(r=>r.name===name)!;
const fastest=(run:()=>unknown)=>{let best=Infinity;for(let i=0;i<4;i++){const t=performance.now();run();best=Math.min(best,performance.now()-t);}return best;};
describe('Main Stage strike route searches',()=>{
  // About 6-8 ms on an M1; the old search needed 650-970 ms. The limit is
  // loose enough for a busy test machine and far below the old cost.
  it.each(recorded)('$name is found without stalling the game',({from,goal,solids})=>{
    expect(solids.length).toBeGreaterThan(300);
    expect(fastest(()=>pedestrianRoute(from,goal,solids))).toBeLessThan(120);
  },20000);
  it('still walks the cable crew all the way round instead of through the barrier',()=>{
    const {from,goal,solids}=named('round the front barrier'),route=pedestrianRoute(from,goal,solids)!;
    expect(pedestrianRouteLength(route)).toBeCloseTo(68.08,1);
    route.forEach((p,i)=>{expect(pedestrianClear(p,solids)).toBe(true);if(i)expect(pedestrianSegmentClear(route[i-1],p,solids)).toBe(true);});
  });
  it('still reports no way in to a closed light-tower fence, and finds one once a panel is out',()=>{
    const {from,goal,solids}=named('fenced-in goal');
    expect(pedestrianRoute(from,goal,solids)).toBeNull();
    const open=solids.filter(b=>!b.id.startsWith('tower-fence-2-')),route=pedestrianRoute(from,goal,open);
    expect(route).not.toBeNull();route!.forEach((p,i)=>{if(i)expect(pedestrianSegmentClear(route![i-1],p,open)).toBe(true);});
  });
  it('keeps the corners of a gently curved run of panels',()=>{
    const curve:PedestrianSolid[]=[];let x=-4,z=0,yaw=-.2;
    for(let i=0;i<9;i++){x+=.5*Math.cos(yaw);z-=.5*Math.sin(yaw);curve.push({id:'c'+i,x,z,halfX:.5,halfZ:.06,yaw});x+=.5*Math.cos(yaw);z-=.5*Math.sin(yaw);yaw+=.05;}
    const from={x:0,z:-1.5},goal={x:0,z:3},route=pedestrianRoute(from,goal,curve)!;
    expect(route).not.toBeNull();route.forEach((p,i)=>{if(i)expect(pedestrianSegmentClear(route[i-1],p,curve)).toBe(true);});
  });
});
