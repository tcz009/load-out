import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A single material may be shared by meshes with different vertex channels.
// Never invent missing attributes (e.g. vertex colours or UVs) and don't expand
// indexed models into one duplicate vertex per triangle corner.
function signature(geometry:T.BufferGeometry):string|undefined {
  if (Object.keys(geometry.morphAttributes).length) return;
  const attrs=Object.entries(geometry.attributes).sort(([a],[b])=>a.localeCompare(b));
  if (!attrs.some(([name])=>name==='position') || attrs.some(([,a])=>a instanceof T.Float16BufferAttribute)) return;
  return attrs.map(([name,a])=>`${name}:${a.array.constructor.name}:${a.itemSize}:${a.normalized}:${'gpuType' in a?a.gpuType:'float'}`).join('|');
}

function asIndexed(g:T.BufferGeometry){
  if(g.index)return;
  const count=g.getAttribute('position').count;
  const idx=count>65535?new Uint32Array(count):new Uint16Array(count);
  for(let i=0;i<count;i++)idx[i]=i;
  g.setIndex(new T.BufferAttribute(idx,1));
}

/** Takes ownership of the transformed clones and retains originals if a merge is unsupported. */
export function combineFieldGeometries(geometries:T.BufferGeometry[], preserveDrawOrder=false):T.BufferGeometry[]{
  const batches:{key:string|undefined;items:T.BufferGeometry[]}[]=[];
  const byKey=new Map<string,T.BufferGeometry[]>();
  for(const g of geometries){
    const key=signature(g);
    if(!key){batches.push({key:undefined,items:[g]});continue;}
    if(preserveDrawOrder){
      const last=batches.at(-1);if(last?.key===key){last.items.push(g);continue;}
      batches.push({key,items:[g]});
    }else{
      const list=byKey.get(key);if(list){list.push(g);continue;}
      const items=[g];byKey.set(key,items);batches.push({key,items});
    }
  }
  const output:T.BufferGeometry[]=[];
  for(const {items} of batches){
    if(items.length===1){output.push(items[0]);continue;}
    for(const g of items)asIndexed(g);
    const merged=mergeGeometries(items,false);
    if(merged){output.push(merged);for(const g of items)g.dispose();}else output.push(...items);
  }
  return output;
}

/** One conservative sphere covers every material batch of a template. */
export function fieldTemplateSphere(geometries:readonly T.BufferGeometry[]):T.Sphere {
  const sphere=new T.Sphere().makeEmpty();
  for(const g of geometries){if(!g.boundingSphere)g.computeBoundingSphere();if(g.boundingSphere)sphere.union(g.boundingSphere);}
  return sphere;
}
