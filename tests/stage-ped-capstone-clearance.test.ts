import {it,expect} from 'vitest';
import {STAGE_PED_SECTIONS,PED_STACK_DROP,stagePedSolids} from '../src/barrier/stage-ped-plan';
import {pedestrianClear,pedestrianOutside,pedestrianRoute,type PedestrianSolid} from '../src/render/pedestrian-nav';
import {SITE_SLOTS} from '../src/barrier/working-site-plan';
import {WORKING_SITE_STATIC_SOLIDS,workingSiteBarrierSolids} from '../src/barrier/working-site-pedestrians';
it('each final Ped contact in the full capstone has a real hard-surface-clear stock path',()=>{
 const outer:PedestrianSolid[]=[];
 for(let b=0;b<3;b++)for(let i=0;i<3;i++){outer.push({id:'outer-heras-'+b+'-'+i,x:-43+i*3,z:-21+b*6,halfX:1.5,halfZ:.12});outer.push({id:'outer-met-'+b+'-'+i,x:29.5,z:-10+b*8+i*2.25,halfX:1.125,halfZ:.12,yaw:Math.PI/2});}
 const context=[...outer,...WORKING_SITE_STATIC_SOLIDS,...workingSiteBarrierSolids(SITE_SLOTS.map(s=>s.id))];
 for(const p of STAGE_PED_SECTIONS.filter(p=>p.final)){
  const obstacles=[...context,...stagePedSolids(STAGE_PED_SECTIONS.filter(q=>q.id!==p.id).map(q=>q.id))];
  const source={x:PED_STACK_DROP.cargo.x+(p.side?.9:-.9),z:PED_STACK_DROP.cargo.z+1.65},target={x:p.x,z:p.z-.9};
  const a=pedestrianOutside(source,obstacles),b=pedestrianOutside(target,obstacles);
  expect(a&&b,`final Ped ${p.id} target/source obstructed`).toBeTruthy();expect(a&&b&&pedestrianRoute(a,b,obstacles),`final Ped ${p.id} cannot be reached without clipping`).toBeTruthy();
 }
});
