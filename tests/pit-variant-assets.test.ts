import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {PIT_VARIANT_KIT,PIT_VARIANT_GEOMETRY,PIT_VARIANT_BY_ID,PIT_DOLLY_VISUAL,pitBend} from '../src/barrier/pit-variant-kit';
type Accessor={count:number;min?:number[];max?:number[]};
type Primitive={attributes:{POSITION:number};indices?:number;material:number};
type Gltf={accessors:Accessor[];meshes:{primitives:Primitive[]}[];materials:{name?:string;alphaMode?:string;pbrMetallicRoughness?:{baseColorTexture?:{index:number}}}[];nodes:{extras?:{foldedCount?:number;connectors?:unknown;visualOnly?:boolean;floorplateVisual?:boolean;hingeCount?:number;staticAnglePreset?:number;narrowLeafVisual?:boolean}}[]};
function glb(id:string){const b=readFileSync(new URL('../public/assets/blueprint-kit/models/'+id+'.glb',import.meta.url));expect(b.toString('ascii',0,4)).toBe('glTF');expect(b.readUInt32LE(4)).toBe(2);expect(b.readUInt32LE(8)).toBe(b.length);const n=b.readUInt32LE(12);return {b,json:JSON.parse(b.toString('utf8',20,20+n).trim()) as Gltf};}
describe('Original pit/queue art',()=>{
 it('has 29 unique authored model and transparent thumbnail pairs',()=>expect(new Set(PIT_VARIANT_KIT.map(p=>p.id)).size).toBe(29));
 for(const item of PIT_VARIANT_KIT)it(item.id+' has matching geometry, mobile-sized primitives and RGBA art',()=>{
  const {b,json}=glb(item.id),stats=PIT_VARIANT_GEOMETRY[item.id];
  const primitives=json.meshes.flatMap(m=>m.primitives);
  expect(b.length).toBe(stats.bytes);expect(b.length).toBeLessThan(512*1024);
  expect(primitives.length).toBe(stats.drawCalls);expect(primitives.length).toBeLessThanOrEqual(8);
  expect(primitives.reduce((n,p)=>n+json.accessors[p.indices??p.attributes.POSITION].count/3,0)).toBe(stats.triangles);expect(stats.triangles).toBeLessThan(5000);
  const positions=primitives.map(p=>json.accessors[p.attributes.POSITION]);
  const min=[0,1,2].map(i=>Math.min(...positions.map(p=>p.min![i]))),max=[0,1,2].map(i=>Math.max(...positions.map(p=>p.max![i])));
  expect(min[1]).toBeCloseTo(0,5);
  for(let i=0;i<3;i++)expect(max[i]-min[i]).toBeCloseTo(item.dims[i],3);
  for(const [i,num] of [min[0],max[0],min[2],max[2]].entries())expect(num).toBeCloseTo(item.bounds[i],3);
  if(item.id.startsWith('pit-')&&item.id!=='pit-dolly-empty'){
   expect(json.materials.some(m=>m.alphaMode==='MASK'&&m.pbrMetallicRoughness?.baseColorTexture)).toBe(true);
   expect(json.materials.some(m=>m.name==='Embossed checker plate'&&m.pbrMetallicRoughness?.baseColorTexture)).toBe(item.variant!=='footplate-free-flex');
  }
  if(item.variant==='vario'||item.variant==='footplate-free-flex')expect(json.nodes.some(n=>n.extras?.hingeCount===(item.variant==='vario'?1:2)&&n.extras?.floorplateVisual===(item.variant==='vario')&&n.extras?.staticAnglePreset===item.angleDeg)).toBe(true);
  if(item.variant==='snake-runner')expect(json.nodes.some(n=>n.extras?.narrowLeafVisual===true)).toBe(true);
  if(item.finish==='black')expect(json.materials.some(m=>m.name==='Black perforated aluminium')).toBe(true);
  if(item.connectors)expect(json.nodes.some(n=>JSON.stringify(n.extras?.connectors)===JSON.stringify(item.connectors))).toBe(true);
  if(item.variant==='dolly')expect(json.nodes.some(n=>n.extras?.foldedCount===item.contents)).toBe(true);
  const png=readFileSync(new URL('../public/assets/blueprint-kit/images/'+item.id+'.png',import.meta.url));expect(png.toString('hex',0,8)).toBe('89504e470d0a1a0a');expect(png.readUInt32BE(16)).toBe(360);expect(png.readUInt32BE(20)).toBe(320);expect(png[25]).toBe(6);
 });
 it('fixed corners have one flat upright, the bend shared between the ends, and their own colour on the braces',()=>{
  const mark:Record<string,[number,number,number]>={'pit-angle-45':[31,111,214],'pit-reverse-angle':[31,157,77],'pit-angle-22p5':[244,246,247],'pit-reverse-22p5':[236,95,164]},linear=(v:number)=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
  for(const [id,rgb] of Object.entries(mark)){
   const {json}=glb(id),of=(name:string)=>{const i=json.materials.findIndex(m=>m.name===name);expect(i,id+' '+name).toBeGreaterThanOrEqual(0);return i;};
   const colour=(json.materials[of('Corner colour mark')].pbrMetallicRoughness as {baseColorFactor?:number[]}).baseColorFactor!;rgb.forEach((v,i)=>expect(colour[i],id).toBeCloseTo(linear(v),2));
   // The mesh of the upright lies in one plane, square to the line between the two joins.
   const face=json.meshes.flatMap(m=>m.primitives).find(p=>p.material===of('Through-perforated aluminium'))!,a=json.accessors[face.attributes.POSITION];
   expect(a.max![2]-a.min![2],id+' upright is flat').toBeLessThan(.01);expect(a.max![0]-a.min![0]).toBeGreaterThan(.75);
   // Blue and white turn towards the crowd (+Z), green and pink away from it.
   const turn=Math.sin(PIT_VARIANT_BY_ID[id as 'pit-angle-45'].connectors![1].headingDeg*Math.PI/180);expect(turn>0,id).toBe(id==='pit-angle-45'||id==='pit-angle-22p5');
  }
 });
 it('preserves exact fictional connector math, terminal ends and nine folded stack count',()=>{
  expect(PIT_VARIANT_BY_ID['pit-straight-1m'].connectors?.map(p=>p.x)).toEqual([-.5,.5]);
  expect(PIT_VARIANT_BY_ID['pit-cable-gate'].connectors?.map(p=>p.x)).toEqual([-.5,.5]);
  expect(PIT_VARIANT_BY_ID['pit-mega-exit'].connectors?.map(p=>p.x)).toEqual([-2.185,2.185]);
  expect(PIT_VARIANT_BY_ID['pit-gate-2m'].connectors?.map(p=>p.x)).toEqual([-1,1]);
  expect(pitBend(5.625).connectors[1].headingDeg).toBe(2.8125);
  expect(PIT_VARIANT_BY_ID['pit-end-left'].connectors).toHaveLength(1);expect(PIT_VARIANT_BY_ID['pit-end-right'].connectors).toHaveLength(1);
  expect(PIT_VARIANT_BY_ID['pit-dolly-loaded'].contents).toBe(9);expect(PIT_DOLLY_VISUAL.capacity).toBe(9);
 });
});
