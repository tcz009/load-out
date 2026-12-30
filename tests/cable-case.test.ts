import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {TRUNK} from '../src/cable/cable-plan';
import {getComponent} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
type Gltf={nodes:{name:string;mesh?:number;translation?:number[]}[];meshes:{primitives:{indices:number;attributes:{POSITION:number}}[]}[];accessors:{count:number;bufferView:number;byteOffset?:number;componentType:number;min:number[];max:number[]}[];bufferViews:{byteOffset?:number;byteStride?:number}[];images?:object[]};
const ID='cable-flight-case',b=readFileSync(new URL(`../public/assets/blueprint-kit/models/${ID}.glb`,import.meta.url)),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as Gltf,bin=28+b.readUInt32LE(12);
const node=(name:string)=>g.nodes.find(n=>n.name===name)!,parts=(name:string)=>g.meshes[node(name).mesh!].primitives;
/** Every triangle of a part, in its own space. */
function triangles(name:string){const out:number[][][]=[];for(const p of parts(name)){const start=(n:number)=>bin+(g.bufferViews[g.accessors[n].bufferView].byteOffset??0)+(g.accessors[n].byteOffset??0),ia=g.accessors[p.indices],step=g.bufferViews[g.accessors[p.attributes.POSITION].bufferView].byteStride??12;const at=(k:number)=>{const i=ia.componentType===5125?b.readUInt32LE(start(p.indices)+k*4):b.readUInt16LE(start(p.indices)+k*2);return [0,4,8].map(o=>b.readFloatLE(start(p.attributes.POSITION)+i*step+o));};for(let k=0;k<ia.count;k+=3)out.push([at(k),at(k+1),at(k+2)]);}return out;}
/** Which triangles a straight line along Z goes through, and which way each one faces. */
const along=(name:string,x:number,y:number)=>triangles(name).flatMap(([p,q,r])=>{const d=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);if(Math.abs(d)<1e-12)return [];const u=((x-p[0])*(r[1]-p[1])-(y-p[1])*(r[0]-p[0]))/d,v=((q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]))/d;return u<0||v<0||u+v>1?[]:[{z:p[2]+u*(q[2]-p[2])+v*(r[2]-p[2]),out:Math.sign(d)}];}).sort((m,n)=>m.z-n.z);
const box=(name:string)=>{const v=triangles(name).flat();return [0,1,2].map(i=>[Math.min(...v.map(p=>p[i])),Math.max(...v.map(p=>p[i]))]);};
describe('the cable flight case',()=>{
 it('is on the cable shelf with its model and picture',()=>{expect(getComponent(ID)?.paletteGroup).toBe('signal');expect(KIT_COMPONENT_MODELS[ID]).toBe(ID);expect(KIT_MODEL_URLS[ID]).toContain(ID+'.glb');expect(KIT_COMPONENT_THUMBNAILS[ID]).toContain(ID+'.webp');});
 it('has every part the job turns, no pictures, and stays light',()=>{
  for(const n of ['box','lid','cable',...[1,2,3,4].flatMap(i=>['castor-'+i,'wheel-'+i])])expect(node(n),n).toBeTruthy();expect(g.images??[]).toHaveLength(0);
  const tris=(list:string[])=>list.reduce((n,p)=>n+triangles(p).length,0);expect(tris(['box','lid','castor-1','castor-2','castor-3','castor-4','wheel-1','wheel-2','wheel-3','wheel-4'])).toBeLessThan(13500);expect(b.length).toBeLessThan(524288);
 });
 it('is the size the job steers round, with the lid hinged on its top edge and the wheels on the ground',()=>{
  const [x,y,z]=box('box');for(const [v,h] of [[x,TRUNK.hx],[z,TRUNK.hz]] as const){expect(Math.abs(v[0]+h)).toBeLessThan(.016);expect(Math.abs(v[1]-h)).toBeLessThan(.016);}expect(y[1]).toBeCloseTo(TRUNK.top,2);expect(y[0]).toBeGreaterThan(TRUNK.base-.02);
  const l=node('lid').translation!;expect(l[0]).toBeCloseTo(-TRUNK.hx,3);expect(l[1]).toBeCloseTo(TRUNK.top,3);const t=box('lid');expect(t[1][0]).toBeGreaterThan(-.001);expect(TRUNK.top+t[1][1]).toBeLessThanOrEqual(TRUNK.h+.005);
  // Where the hands push is on the end of the lid, not in the air over it.
  expect(t[1][1]).toBeGreaterThan(.04);expect(t[2][0]).toBeLessThan(-TRUNK.hz);
  for(const i of [1,2,3,4])expect(box('wheel-'+i)[1][0]+node('wheel-'+i).translation![1]).toBeCloseTo(0,2);
 });
 it('has a slot right through each end under the lid, and solid panels beside it that face outwards',()=>{
  expect(along('box',0.001,TRUNK.top-.08)).toEqual([]);
  for(const x of [-.12,.12]){const hit=along('box',x,TRUNK.top-.1);expect(hit.length).toBeGreaterThanOrEqual(4);expect(hit[0].out).toBe(-1);expect(hit[hit.length-1].out).toBe(1);}
 });
});
