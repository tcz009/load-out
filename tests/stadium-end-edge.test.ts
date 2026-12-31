import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {EndJob,SHAPE,freshSave} from '../src/stadium/end-job';
import {BOWL,BOWL_PLAN} from '../src/stadium/end-bowl';
import {LANE_B,TUNNEL,TUNNEL_WALLS} from '../src/stadium/end-plan';
import {buildStadiumBowl} from '../src/stadium/stadium-bowl';
import {ForkliftMotion} from '../src/plant/forklift-motion';
import {boxes,standing} from '../src/plant/traffic';
/* Out from the pitch and from the mouth of the way out, in sixteen directions, on foot and at the wheel: nobody
 * ends up inside anything that is drawn. What is drawn comes from the scene's own shapes between shin and head
 * height, not from the job's list of solids. */
type Pt={x:number;z:number};
const G=.12,DT=1/40,drawn=new Set<string>(),cell=(x:number,z:number)=>Math.round(x/G)+','+Math.round(z/G);
{const g=new T.Group();g.position.set(BOWL.x,0,BOWL.z);g.rotation.y=Math.PI/2;g.scale.set(BOWL.across,BOWL.up,BOWL.across);buildStadiumBowl(g,BOWL_PLAN);g.updateMatrixWorld(true);
 const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],m=new T.Matrix4();
 g.traverse(o=>{if(!(o instanceof T.Mesh))return;const pos=o.geometry.attributes.position,ix=o.geometry.index,n=(ix?ix.count:pos.count)/3,many=o instanceof T.InstancedMesh?o.count:1;
  for(let c=0;c<many;c++){if(o instanceof T.InstancedMesh){o.getMatrixAt(c,m);m.premultiply(o.matrixWorld);}else m.copy(o.matrixWorld);
   for(let t=0;t<n;t++){v.forEach((q,k)=>q.fromBufferAttribute(pos as T.BufferAttribute,ix?ix.getX(t*3+k):t*3+k).applyMatrix4(m));if(Math.max(v[0].y,v[1].y,v[2].y)<.25||Math.min(v[0].y,v[1].y,v[2].y)>1.6)continue;
    const d=Math.ceil(Math.max(v[0].distanceTo(v[1]),v[1].distanceTo(v[2]),v[2].distanceTo(v[0]))/G);for(let a=0;a<=d;a++)for(let b=0;a+b<=d;b++){const p=d?a/d:0,q=d?b/d:0,r=1-p-q,y=v[0].y*r+v[1].y*p+v[2].y*q;if(y>.25&&y<1.6)drawn.add(cell(v[0].x*r+v[1].x*p+v[2].x*q,v[0].z*r+v[1].z*p+v[2].z*q));}}}});
 for(const [z0,z1] of TUNNEL_WALLS)for(let x:number=TUNNEL.mouth;x<=TUNNEL.end;x+=G)for(let z=z0;z<=z1;z+=G)drawn.add(cell(x,z));}
/** Anything drawn within this much of the point. */
const into=(p:Pt,r:number)=>{const n=Math.ceil(r/G);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)if(Math.hypot(a,b)*G<=r&&drawn.has(cell(p.x+a*G,p.z+b*G)))return true;return false;};
const underneath=(m:ForkliftMotion)=>boxes(standing(m.pose,m.carrying),SHAPE,-.12).some(b=>{const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);for(let x=-b.hx;x<=b.hx;x+=G)for(let z=-b.hz;z<=b.hz;z+=G)if(drawn.has(cell(b.x+c*x+s*z,b.z-s*x+c*z)))return true;return false;});
const FROM:readonly Pt[]=[{x:14,z:-4},{x:-14,z:-22},{x:24,z:0},{x:TUNNEL.mouth-1.5,z:LANE_B-4},{x:TUNNEL.mouth-1.5,z:(TUNNEL.lorry0+TUNNEL.lorry1)/2}],WAYS=Array.from({length:16},(_,k)=>k*Math.PI/8);
const out=(who:string,at:Pt)=>who+' '+at.x.toFixed(1)+','+at.z.toFixed(1),far=(p:Pt)=>p.x>TUNNEL.curtain||p.x<-60||p.z>40||p.z<-150;
const bare=()=>{const j=new EndJob({...freshSave(),phase:'work'});j.s.aboard=false;return j;};
describe('The no-crane end: nobody goes through the seats, the concourse or the walls of the way out',()=>{
 it('something is drawn all round, and the two ways out are left open',()=>{expect(drawn.size).toBeGreaterThan(5000);for(const p of FROM)expect(into(p,.3)).toBe(false);for(let x=30;x<TUNNEL.end;x+=.5)for(const z of [LANE_B,(TUNNEL.lorry0+TUNNEL.lorry1)/2])expect(into({x,z},1),x+','+z).toBe(false);});
 it('the player and one of the crew on foot, straight at it and along it',()=>{
  const bad:string[]=[],j=bare();let met=0;for(const who of ['me','crew'] as const)for(const p of FROM)for(const h of WAYS){const w=who==='me'?j.me:j.pairs[1].who[0];Object.assign(w,p);w.stop();for(let t=0;t<60;t+=DT){w.step(DT,{x:Math.sin(h),z:Math.cos(h)},j.around(w));if(into(w,.1)||far(w)){bad.push(out(who,p)+' towards '+(h*57.3).toFixed(0)+' in at '+w.x.toFixed(1)+','+w.z.toFixed(1));break;}}if(into(w,.6))met++;Object.assign(w,{x:who==='me'?-1.2:-6.4,z:2.6});}
  expect(bad).toEqual([]);expect(met,'up against something drawn').toBeGreaterThan(60);
 },300000);
 it('the player at the wheel, forwards and back',()=>{
  const bad:string[]=[];for(const p of FROM)for(const h of WAYS)for(const go of [1,-1]){const j=new EndJob({...freshSave(),phase:'work'});for(const m of j.machines)m.job='away';Object.assign(j.motion.pose,{x:p.x,z:p.z,heading:h,speed:0,steer:0});for(let t=0;t<40;t+=DT){j.wheel(DT,{throttle:go,steer:0,lift:0});if(underneath(j.motion)||far(j.motion.pose)){bad.push(out('forklift',p)+' heading '+(h*57.3).toFixed(0)+' going '+go+' in at '+j.motion.pose.x.toFixed(1)+','+j.motion.pose.z.toFixed(1));break;}}}
  expect(bad).toEqual([]);
 },300000);
 it('every working forklift, whichever way it is pushed',()=>{
  const bad:string[]=[];for(let n=0;n<bare().machines.length;n++)for(const p of FROM)for(const h of WAYS)for(const go of [1,-1]){const j=bare(),m=j.machines[n];Object.assign(m.motion.pose,{x:p.x,z:p.z,heading:h,speed:0,steer:0,fork:.15});for(const o of j.machines)if(o!==m)Object.assign(o.motion.pose,{x:-4,z:-60});/* nobody else about */for(let t=0;t<40;t+=DT){m.motion.step({throttle:go,steer:0,lift:0},DT,j.hard(m),[],null);if(m.motion.pose.x>TUNNEL.end)break;if(underneath(m.motion)){bad.push(out(m.who,p)+' heading '+(h*57.3).toFixed(0)+' going '+go+' in at '+m.motion.pose.x.toFixed(1)+','+m.motion.pose.z.toFixed(1));break;}}}
  expect(bad).toEqual([]);
 },300000);
 it('a save made out past the seats puts them back on the floor',()=>{const s=freshSave();s.phase='work';s.aboard=false;s.me={x:120,z:0};const j=new EndJob(s);expect(Math.hypot(j.me.x,j.me.z)).toBeLessThan(12);});
});
