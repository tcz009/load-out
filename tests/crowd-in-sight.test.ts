import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {audienceMesh,seenWhole} from '../src/render/event-scenery';
describe('a crowd that fills up as the show opens',()=>{
 it('is measured with everybody in it, however early the first picture is drawn',()=>{
  const people=Array.from({length:40},(_,i)=>({position:new T.Vector3(i,0,0),yaw:0,seated:false})),crowd=seenWhole(audienceMesh(people,7));
  const sight=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().makeOrthographic(36,42,4,-1,-5,5));
  for(const m of crowd.group.children as T.InstancedMesh[]){expect(m.count).toBe(0);/* drawn while it is still empty */sight.intersectsObject(m);}
  crowd.reveal(1);
  for(const m of crowd.group.children as T.InstancedMesh[])expect(sight.intersectsObject(m)).toBe(true);
 });
});
