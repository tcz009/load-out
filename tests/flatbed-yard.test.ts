import {describe,expect,it} from 'vitest';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {EDGES,ROW_Z,depth,machineBoxes,machineOf,touching,type Pose} from '../src/forklift/flatbed-yard';
import {dice,game,tick} from './flatbed-play';

/** How far any part of the machine or its load is inside something, forks in a pallet's own pockets aside. */
const inside=(g:any)=>{let worst=0,what='';const solids=g.solids();for(const b of machineBoxes(machineOf(g.spec.id),g.pose(),g.forkHeight(),g.seat))for(const s of solids){if(b.id==='forks'&&s.id.startsWith('ff-cargo'))continue;const d=depth(b,s);if(d>worst){worst=d;what=b.id+' in '+s.id;}}return {worst,what};};
const pick=(g:any,c:any)=>{const b=g.solids().find((s:any)=>s.id===c.uid),half=c.yaw?b.hw:b.hd;Object.assign(g.fork,{x:b.x,z:b.z-half-machineOf(g.spec.id).face-.02,heading:0,speed:0,steer:0,lift:0});g.primaryAction();};

describe('Flatbed Challenge yard',()=>{
 FORKLIFT_LEVELS.forEach((level,n)=>{
  it(`shift ${n+1}: every load stands free, and a machine can drive up to any of them first`,()=>{
   const g=game(n),m=machineOf(g.spec.id),solids=g.solids(),loads=solids.filter((s:any)=>s.id.startsWith('ff-cargo'));
   expect(loads).toHaveLength(g.requiredCount());
   expect(touching(m,g.pose(),g.forkHeight(),null,solids),'the start').toBe(false);
   for(const a of loads){for(const b of solids)if(b!==a)expect(depth(a,b),a.id+' in '+b.id).toBe(0);
    const half=Math.min(a.hw,a.hd);expect(a.z-half).toBeCloseTo(ROW_Z,6);
    for(const back of [.02,1,2,3]){const at:Pose={x:a.x,z:ROW_Z-m.face-back,heading:0,shift:0};expect(touching(m,at,g.forkHeight(),null,solids),`${a.id} from ${back} m`).toBe(false);
     // Clear of the lorries as well, on the way in and out.
     for(const t of g.trucks){const w=t.state.W/4+.37;if(at.z+m.face>-t.state.D/4&&at.z-m.rear<t.state.D/4+3.15)expect(Math.abs(a.x-t.x)-w-Math.max(m.hw,a.yaw?a.hd:a.hw),`${a.id} by lorry ${t.x}`).toBeGreaterThan(0);}}
   }
  });
  it(`shift ${n+1}: no way of driving gets the machine or its load into the stock, a kerb or a cone, or stuck`,()=>{
   for(const carrying of [false,true]){
    const g=game(n),roll=dice(n*2+(carrying?1:0)+3);if(carrying){pick(g,g.cargos[n%g.cargos.length]);expect(g.carry,g.said).toBeTruthy();}
    let worst={worst:0,what:''},still=0,hits=0,u={throttle:1,steer:0,lift:0,shift:0},hold=0,moved={x:g.fork.x,z:g.fork.z};
    for(let i=0;i<60*70;i++){
     if((hold-=1)<=0){hold=20+roll()*90;
      // Straight at something in the yard, or anything at all.
      const all=[...g.cargos.filter((c:any)=>c.state==='yard').map((c:any)=>c.origin),...EDGES.slice(4).map(e=>[e.x,e.z])],q=all[Math.floor(roll()*all.length)]??[0,0],w=Math.atan2(q[0]-g.fork.x,q[1]-g.fork.z)-g.fork.heading,e=Math.atan2(Math.sin(w),Math.cos(w));
      u=roll()<.6?{throttle:1,steer:Math.max(-1,Math.min(1,e*1.5)),lift:roll()<.3?roll()*2-1:0,shift:0}:{throttle:roll()<.55?-1:1,steer:roll()*2-1,lift:0,shift:roll()*2-1};}
     tick(g,u);if(Math.abs(g.fork.speed)<.05&&Math.abs(u.throttle)>.5)hits++;const d=inside(g);if(d.worst>worst.worst)worst=d;
     if(Math.hypot(g.fork.x-moved.x,g.fork.z-moved.z)>.4){moved={x:g.fork.x,z:g.fork.z};still=0;}else if((still+=1/60)>6){still=0;
      // Not moving for a while: there has to be a way out by hand.
      const at={...g.fork},damage=g.damage;let out=false;for(const throttle of [-1,1])for(const steer of [0,-1,1])for(const lift of [0,-1])if(!out){Object.assign(g.fork,at,{speed:0});for(let k=0;k<200&&!out;k++){tick(g,{throttle,steer,lift});out=Math.hypot(g.fork.x-at.x,g.fork.z-at.z)>.5;}}
      expect(out,`stuck at ${JSON.stringify(at)}`).toBe(true);g.damage=damage;moved={x:g.fork.x,z:g.fork.z};}
    }
    expect(hits,'it did run into things').toBeGreaterThan(20);expect(worst.worst,worst.what).toBeLessThan(.03);
   }
  });
 });
});
