import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {SITE_CAMERA,barrierYard} from '../src/barrier/barrier-yard';
import {compactBarrierVenue} from '../src/barrier/barrier-venues';
import {BARRIER_FAMILIES} from '../src/barrier/barrier-progression';
import {woodland} from '../src/render/event-scenery';

const JOBS=BARRIER_FAMILIES.flatMap(family=>([1,2,3] as const).map(level=>({family,level,yard:barrierYard(family,level,compactBarrierVenue(family,level))})));
describe('hands-on barrier shifts on the shared event yard',()=>{
 beforeAll(()=>{const pen=new Proxy({},{get:(_,k)=>k==='createRadialGradient'?()=>({addColorStop(){}}):()=>undefined,set:()=>true});vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>pen})});});
 afterAll(()=>vi.unstubAllGlobals());
 it('gives all fifteen shifts textured ground, wear, trees and props',()=>{
  expect(JOBS).toHaveLength(15);expect(new Set(JOBS.map(j=>j.yard.name)).size).toBe(15);
  for(const {yard} of JOBS){expect(yard.ground[0].kind).toBe('grass');expect(yard.ground.length).toBeGreaterThan(2);expect(yard.props.length).toBeGreaterThan(1);}
 });
 it('keeps standing props off the work area, lane and gate',()=>{
  for(const {family,level,yard} of JOBS)for(const [id,x,,z] of yard.props){
   if(id==='trunk'&&(family==='met'||family==='heras'))continue; // stands on a pallet the crew already walk round
   expect(Math.abs(x)>4.6||z< -4.4,`${family}-${level} ${id}`).toBe(true);expect(Math.abs(x+.5),`${family}-${level} ${id} in the lane`).toBeGreaterThan(2.6);
  }
 });
 it('never lets a tree stand between the site camera and the work',()=>{
  const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),near=new T.Vector3();
  for(const {family,level,yard} of JOBS){
   const t=yard.trees,trunks=woodland(t.w,t.l,t.seed,[t.gap!.x-t.x,0,t.gap!.z],t.front==='open').group.children[0] as T.InstancedMesh;expect(trunks.count).toBeGreaterThan(20);
   for(const {offset} of Object.values(SITE_CAMERA))for(const away of [14,19,24,30])for(const x of [-5.2,0,4.9])for(const z of [-5,0,5]){
    const target=new T.Vector3(x,.8,z),eye=new T.Vector3(...offset).setLength(away).add(new T.Vector3(-.4,.8,-.5)),line=new T.Line3(eye,target);
    for(let i=0;i<trunks.count;i++){trunks.getMatrixAt(i,m);m.decompose(p,q,s);const crown=p.clone().setY(s.y*1.25);line.closestPointToPoint(crown,true,near);expect(near.distanceTo(crown),`${family}-${level} tree ${i} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(3);}
   }
  }
 });
});
