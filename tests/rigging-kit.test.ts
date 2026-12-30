import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {RIGGING_KIT} from '../src/truss/rigging-hand-tools';
import {getComponent} from '../src/truss/components';
import {DESK,LEAD,inHand,leadCurve,onDesk} from '../src/hoists/pickle';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
type Gltf={nodes:{name:string;mesh?:number}[];meshes:{primitives:{indices:number;attributes:{POSITION:number}}[]}[];accessors:{count:number;bufferView:number;byteOffset?:number;componentType:number}[];bufferViews:{byteOffset?:number;byteStride?:number}[];materials:object[];images?:object[];textures?:object[]};
const file=(id:string)=>readFileSync(new URL(`../public/assets/blueprint-kit/models/${id}.glb`,import.meta.url));
const read=(id:string)=>{const b=file(id);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()) as Gltf;};
/** The parts the game or a later job takes hold of by name. */
const PARTS:Record<string,string[]>={'rig-pickle-control':['pickle','button-up','button-down','lead'],'rig-rope-pulley':['pulley','wheel','rope'],'rig-kit-bag':['bag','rope'],'rig-tag-line':['line','hook','gate'],'rig-beam-padding':['pad','ties']};
describe('the rigger’s own kit',()=>{
 it('is on the rigging shelf, each with its model and picture',()=>{
  expect(RIGGING_KIT.map(k=>k.id).sort()).toEqual(Object.keys(PARTS).sort());
  for(const k of RIGGING_KIT){expect(getComponent(k.id)?.paletteGroup).toBe('rigging');expect(KIT_COMPONENT_MODELS[k.id]).toBe(k.id);expect(KIT_MODEL_URLS[k.id]).toContain(k.id+'.glb');expect(KIT_COMPONENT_THUMBNAILS[k.id]).toContain(k.id+'.webp');}
 });
 it('has every named part, no pictures and no more triangles than other hand kit',()=>{
  for(const [id,parts] of Object.entries(PARTS)){const g=read(id),names=g.nodes.map(n=>n.name);for(const p of parts)expect(names,id).toContain(p);expect(g.images??[],id).toHaveLength(0);const tris=g.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+g.accessors[p.indices].count/3,0);expect(tris,id).toBeLessThan(7000);expect(file(id).length,id).toBeLessThan(196608);}
 });
 it('has its faces the right way out: a job draws only the outsides',()=>{
  for(const [id,part] of [['rig-pickle-control','pickle'],['rig-beam-padding','pad'],['rig-beam-padding','ties']]){
   const b=file(id),g=read(id),bin=28+b.readUInt32LE(12),node=g.nodes.find(n=>n.name===part)!;let volume=0;
   for(const p of g.meshes[node.mesh!].primitives){const start=(n:number)=>bin+(g.bufferViews[g.accessors[n].bufferView].byteOffset??0)+(g.accessors[n].byteOffset??0),ia=g.accessors[p.indices],step=g.bufferViews[g.accessors[p.attributes.POSITION].bufferView].byteStride??12;
    const index=(k:number)=>ia.componentType===5125?b.readUInt32LE(start(p.indices)+k*4):b.readUInt16LE(start(p.indices)+k*2),at=(k:number)=>[0,4,8].map(o=>b.readFloatLE(start(p.attributes.POSITION)+index(k)*step+o));
    for(let k=0;k<ia.count;k+=3){const [u,v,w]=[at(k),at(k+1),at(k+2)];volume+=(u[0]*(v[1]*w[2]-v[2]*w[1])-u[1]*(v[0]*w[2]-v[2]*w[0])+u[2]*(v[0]*w[1]-v[1]*w[0]))/6;}}
   expect(volume,id+' '+part).toBeGreaterThan(0);
  }
 });
 it('the pickle’s lead goes through neither the control nor the case, in the hand or lying down',()=>{
  const c={x:1,z:4.1},a=onDesk(c),b=inHand(c),bad:string[]=[];
  for(const e of [0,1])for(let u=0;u<=.97;u+=.01){const v=leadCurve(e?b:a,c).getPointAt(u),x=v.x-c.x,z=v.z-c.z;if(v.y<DESK.case+LEAD)bad.push(`case ${e} ${u.toFixed(2)} ${v.y.toFixed(3)}`);if(x<DESK.x+LEAD-.002&&z<DESK.z+LEAD-.002&&v.y<DESK.y+LEAD-.002)bad.push(`control ${e} ${u.toFixed(2)} ${[x,v.y,z].map(n=>n.toFixed(3))}`);}
  expect(bad).toEqual([]);
 });
});
