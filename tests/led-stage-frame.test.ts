import * as T from 'three';
import { expect,test } from 'vitest';
import { buildLedStageFrame } from '../src/led/led-stage-frame';
import { BOX_TRUSS_CHORD_OFFSET as s, BOX_TRUSS_CORNER_PORT_DEPTH as d } from '../src/truss/box-truss-art-profile';
test('all four chord ends of each LED corner align with its straight section',()=>{
  const frame=buildLedStageFrame();
  const part=(name:string)=>frame.getObjectByName(name)!;
  const joints=(obj:T.Object3D,axis:'x'|'z',at:number)=>{
    const points:T.Vector3[]=[];
    for(const a of [-s,s])for(const b of [-s,s])
      points.push(obj.localToWorld(axis==='x'?new T.Vector3(at,a,b):new T.Vector3(a,b,at)));
    return points;
  };
  const match=(a:T.Vector3[],b:T.Vector3[])=>{
    for(const p of a)expect(Math.min(...b.map(q=>p.distanceTo(q)))).toBeLessThan(1e-8);
  };
  for(const side of ['left','right'] as const){
    const corner=part(side+'-corner'),tower=part(side+'-tower'),beam=part(side+'-beam');
    expect(corner.scale.toArray()).toEqual([1,1,1]);
    expect(tower.scale.y).toBe(1);expect(tower.scale.z).toBe(1);
    expect(beam.scale.y).toBe(1);expect(beam.scale.z).toBe(1);
    match(joints(corner,'z',d),joints(tower,'x',3));
    match(joints(corner,'x',d),joints(beam,'x',side==='left'?0:2.5));
  }
  match(joints(part('left-beam'),'x',2.5),joints(part('right-beam'),'x',0));
});
