import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {COMPONENTS} from '../src/truss/components';
import {buildBlueprintInspectionModel} from '../src/truss/scene';
import {ribbon} from '../src/hoists/truss-rig-art';
/** A shape built by hand can come out inside out: its light looks right in the numbers, but only the inside of
 * its far wall is drawn. So every triangle has to face the way its own normals say, and a ball has no holes. */
const V=()=>new T.Vector3();
function look(g:T.BufferGeometry){
 const ix=g.index,p=g.attributes.position,n=g.attributes.normal,a=V(),b=V(),c=V(),N=V(),w=V();let faces=0,inward=0,empty=0;
 for(let i=0;i<(ix?.count??p.count);i+=3){const [q,r,s]=[0,1,2].map(k=>ix?ix.getX(i+k):i+k);a.fromBufferAttribute(p,q);b.fromBufferAttribute(p,r).sub(a);c.fromBufferAttribute(p,s).sub(a);w.crossVectors(b,c);if(w.length()<1e-10){empty++;continue;}faces++;N.fromBufferAttribute(n,q).add(b.fromBufferAttribute(n,r)).add(c.fromBufferAttribute(n,s));if(w.dot(N)<=0)inward++;}
 return {faces,inward,empty};
}
describe('Shapes built by hand',()=>{
 it('every Blueprint part is right side out',()=>{
  const wrong:string[]=[];let faces=0;for(const c of COMPONENTS)buildBlueprintInspectionModel(c.id).traverse(o=>{if(!(o instanceof T.Mesh))return;const r=look(o.geometry);faces+=r.faces;if(r.inward||r.empty)wrong.push(c.id+': '+r.inward+' of '+r.faces+' inwards, '+r.empty+' with no size');});
  expect(faces).toBeGreaterThan(50000);expect(wrong).toEqual([]);
 });
 it('the rim of the banquet table faces outwards, light and all',()=>{
  let rim=0,wrong=0;buildBlueprintInspectionModel('room-banquet-table').traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position,n=o.geometry.attributes.normal;for(let i=0;i<p.count;i++)if(p.getY(i)>.739&&p.getY(i)<.766&&Math.abs(n.getY(i))<.01&&Math.hypot(p.getX(i),p.getZ(i))>.89){rim++;if(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)<=0)wrong++;}});expect(rim).toBeGreaterThan(300);expect(wrong).toBe(0);
 });
 it('the strap in Truss is right side out, whichever way it runs',()=>{
  for(const way of [[[0,0],[1,0],[1.2,.3]],[[1,0],[0,0],[-.2,-.3]],[[0,0],[0,1],[.3,1.2]]])expect(look(ribbon(way.map(([x,y])=>({x,y,z:0})))).inward).toBe(0);
 });
});
