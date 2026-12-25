import * as T from 'three';
import {describe,it,expect} from 'vitest';
import {combineFieldGeometries,fieldTemplateSphere} from '../src/festival/field-geometry';
function corners(g:T.BufferGeometry){const a=g.getAttribute('position');return Array.from({length:g.index?.count??a.count},(_,i)=>{const j=g.index?.getX(i)??i;return [a.getX(j),a.getY(j),a.getZ(j)];});}
describe('lossless Field geometry batching',()=>{
  it('keeps indexed faces and exact corner order, including non-indexed input',()=>{
    const a=new T.BoxGeometry(1,2,3),b=new T.BoxGeometry(2,1,1).translate(6,0,0).toNonIndexed();
    const expected=[...corners(a),...corners(b)];const [merged,...rest]=combineFieldGeometries([a,b]);
    expect(rest).toHaveLength(0);expect(merged.index).not.toBeNull();expect(corners(merged)).toEqual(expected);
    expect(merged.getAttribute('position').count).toBeLessThan(expected.length);
  });
  it('does not fill or discard incompatible vertex channels and keeps alpha draw order',()=>{
    const a=new T.BoxGeometry(),b=new T.BoxGeometry();b.deleteAttribute('uv');const c=new T.BoxGeometry();
    const transparent=combineFieldGeometries([a.clone(),b.clone(),c.clone()],true);expect(transparent).toHaveLength(3);
    const merged=combineFieldGeometries([a,b,c]);expect(merged).toHaveLength(2);expect(merged[0].getAttribute('uv')).toBeTruthy();expect(merged[1].getAttribute('uv')).toBeUndefined();expect(merged[0].index!.count).toBe(72);
  });
  it('contains all transformed batches including nonuniform scale, rotations and distant pairs',()=>{
    const pieces=[new T.BoxGeometry(2,4,1).translate(-3,0,2),new T.SphereGeometry(1).translate(5,2,-3)];
    const sphere=fieldTemplateSphere(pieces);const result=new T.Sphere().makeEmpty();const matrices=[new T.Matrix4().compose(new T.Vector3(12,5,9),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.8),new T.Vector3(4,1,.5)),new T.Matrix4().makeTranslation(-20,1,4)];
    for(const m of matrices)result.union(sphere.clone().applyMatrix4(m));
    const v=new T.Vector3();for(const g of pieces)for(const m of matrices){const a=g.getAttribute('position');for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m);expect(result.center.distanceTo(v)).toBeLessThanOrEqual(result.radius+1e-5);}}
  });
});
