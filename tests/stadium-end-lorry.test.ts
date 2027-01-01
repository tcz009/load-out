import {expect,it} from 'vitest';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {LORRY,lorrySolids} from '../src/stadium/end-plan';
/* Where the lorry is drawn between shin and head height, measured in the scene: its wheels, bed and lights stand out
 * 13 to 15 cm past the outline that the forklifts work to. */
const DRAWN={x0:16.38,x1:24.66,z0:-15.9,z1:-13.32},SHOULDER=.24,DT=1/40;
const apart=(p:{x:number;z:number})=>Math.hypot(Math.max(DRAWN.x0-p.x,0,p.x-DRAWN.x1),Math.max(DRAWN.z0-p.z,0,p.z-DRAWN.z1));
it('nobody on foot puts a shoulder into the lorry, from any side',()=>{
 const bad:string[]=[];let met=0;for(const who of ['me','crew'] as const)for(let k=0;k<48;k++){const j=new EndJob({...freshSave(),phase:'work'});j.s.aboard=false;for(const m of j.machines)Object.assign(m.motion.pose,{x:-4,z:-60});Object.assign(j.motion.pose,{x:-8,z:-24});
  const w=who==='me'?j.me:j.pairs[1].who[0],h=k*Math.PI/24,at={x:20.5+Math.sin(h)*6.2,z:LORRY.z+Math.cos(h)*4.6},to={x:DRAWN.x0+(k%8+.5)/8*(DRAWN.x1-DRAWN.x0),z:LORRY.z},n=Math.hypot(to.x-at.x,to.z-at.z);Object.assign(w,at);w.stop();
  let near=9;for(let t=0;t<14;t+=DT){w.step(DT,{x:(to.x-at.x)/n,z:(to.z-at.z)/n},j.around(w));near=Math.min(near,apart(w));}if(near<SHOULDER)bad.push(who+' from '+at.x.toFixed(1)+','+at.z.toFixed(1)+' '+near.toFixed(2));if(near<.5)met++;}
 expect(bad).toEqual([]);expect(met,'up against it').toBeGreaterThan(60);
},60000);
it('the forklifts keep the outline they load to',()=>{const j=new EndJob({...freshSave(),phase:'work'});expect(j.lorry()).toEqual(lorrySolids(0));expect(j.nearby().filter(s=>s.id==='the lorry')).toEqual(lorrySolids(0));expect(j.hard(j.machines[0]).filter(s=>s.id==='the lorry').every(s=>lorrySolids(0).some(q=>q.hz===s.hz))).toBe(true);});
