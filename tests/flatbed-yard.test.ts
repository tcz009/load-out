import {describe,expect,it} from 'vitest';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {EDGES,ROW_Z,depth,machineBoxes,machineOf,touching,type Pose} from '../src/forklift/flatbed-yard';
import {dice,game,stops,tick} from './flatbed-play';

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
      const at={...g.fork},damage=g.damage,elapsed=g.elapsed;let out=false;const moves=[-1,1].flatMap(throttle=>[0,-1,1].map(steer=>({throttle,steer})));
      // One move, or a bit back and forth the way anybody shuffles out of a corner.
      for(const first of moves)for(const second of [first,...moves])if(!out){Object.assign(g.fork,at,{speed:0});g.elapsed=elapsed;for(let k=0;k<400&&!out;k++){tick(g,k%120<60?first:second);out=Math.hypot(g.fork.x-at.x,g.fork.z-at.z)>.5;}}
      // Or the forks up first, over something low.
      if(!out)for(const first of moves)if(!out){Object.assign(g.fork,at,{speed:0});for(let k=0;k<120;k++)tick(g,{lift:1});for(let k=0;k<200&&!out;k++){tick(g,first);out=Math.hypot(g.fork.x-at.x,g.fork.z-at.z)>.5;}}
      expect(out,`stuck at ${JSON.stringify(at)}`).toBe(true);g.damage=damage;g.elapsed=elapsed;moved={x:g.fork.x,z:g.fork.z};}
    }
    expect(hits,'it did run into things').toBeGreaterThan(20);expect(worst.worst,worst.what).toBeLessThan(.03);
   }
  });
 });
 it('straight back out of a pallet always works, however crooked the forks went in',()=>{
  for(const n of [0,2,12])for(const heading of [-.33,-.305,-.2,.1,.301,.34]){const g=game(n),c=g.cargos.find((q:any)=>!q.yaw),m=machineOf(g.spec.id);
   Object.assign(g.fork,{x:c.origin[0]-Math.sin(heading)*3,z:c.origin[1]-Math.cos(heading)*(m.tip-.1),heading,speed:0,steer:0,lift:0});if(machineBoxes(m,g.pose(),g.forkHeight(),null).some(b=>EDGES.some(e=>depth(b,e)>0)))continue;const z=g.fork.z;for(let i=0;i<90;i++)tick(g,{throttle:-.7});expect(z-g.fork.z,`shift ${n+1} at ${heading}`).toBeGreaterThan(.8);}
 });
 it('the machine is never held fast by Jim standing right beside it',()=>{
  const g=game(0);for(const heading of [1.8624,.3,-2.1])for(const throttle of [-1,1]){Object.assign(g.fork,{x:g.jimSpot.x-Math.sin(heading)*.4+Math.cos(heading)*.6,z:g.jimSpot.z-Math.cos(heading)*.4-Math.sin(heading)*.6,heading,speed:0,steer:0,lift:0,shift:0});const at={...g.fork};for(let i=0;i<60;i++)tick(g,{throttle});expect(Math.hypot(g.fork.x-at.x,g.fork.z-at.z),`${heading} ${throttle}`).toBeGreaterThan(.3);}
 });
 it('a load goes into a gap exactly as wide as itself, a hand off the middle and a bit crooked, without a mark',()=>{
  for(const aside of [-.08,-.03,.05,.08])for(const heading of [-.03,.02]){
   const g=game(0),c=g.cargos.find((q:any)=>!q.yaw);g.autoAssist=false;pick(g,c);expect(g.carry).toBeTruthy();Object.assign(g.fork,{x:-6,z:-5,heading,speed:0,steer:0,lift:1,shift:0});
   const load=g.carriedBox(),real=g.solids.bind(g),wide=Math.abs(Math.cos(load.yaw))*load.hw+Math.abs(Math.sin(load.yaw))*load.hd,mid=load.x+aside,z=load.z+load.hd+load.hw+1.2;
   const walls=[-1,1].map(k=>({x:mid+k*(wide+.5),z,yaw:0,hw:.5,hd:1,y0:.9,y1:3.4,id:'cab'}));g.solids=()=>[...real().filter((b:any)=>b.y1<1.5&&!b.id.startsWith('ff-cargo')),...walls];
   let deep=0;for(let i=0;i<420;i++){tick(g,{throttle:.2});for(const w of walls)deep=Math.max(deep,depth(g.carriedBox(),w));if(g.carriedBox().z>z)break;}
   /* its middle is past their front edge; any further and the machine itself would meet them */expect(g.carriedBox().z,`${aside} ${heading} went to ${g.carriedBox().x.toFixed(3)} (middle ${mid.toFixed(3)}, ${wide.toFixed(3)}), heading ${g.fork.heading.toFixed(3)}, held ${g.seat.across.toFixed(3)} ${g.seat.yaw.toFixed(3)}${stops(g)}`).toBeGreaterThan(z-.95);expect(deep).toBeLessThan(.015);expect(g.damage).toBe(0);
  }
 });
 it('forks inside a pallet cannot be shifted sideways through it',()=>{
  const g=game(0),c=g.cargos[0],m=machineOf(g.spec.id);for(const way of [-1,1]){Object.assign(g.fork,{x:c.origin[0],z:c.origin[1]-m.tip+.3,heading:0,speed:0,steer:0,lift:0,shift:0});for(let i=0;i<120;i++)tick(g,{shift:way});expect(Math.abs(g.fork.shift)*.3).toBeLessThan(.13);}
  Object.assign(g.fork,{x:-6,z:-4});for(let i=0;i<120;i++)tick(g,{shift:1});expect(g.fork.shift).toBe(1);
 });
});
