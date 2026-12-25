/** Bake the original game geometry from one timber pallet + eight cable ramps.
 * Runtime fallback uses the exact same build function. Node-only GLTF export. */
import {mkdir,writeFile} from 'node:fs/promises';
import {buildPalletArt,PALLET_IDS} from '../src/render/pallet-models';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
class BlobReader {
 result:ArrayBuffer|string|null=null;
 onloadend?:()=>void;
 readAsArrayBuffer(blob:Blob){void blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}
 readAsDataURL(blob:Blob){void blob.arrayBuffer().then(value=>{this.result='data:'+blob.type+';base64,'+Buffer.from(value).toString('base64');this.onloadend?.();});}
}
Object.assign(globalThis,{FileReader:BlobReader});
for(const id of PALLET_IDS){
const assembly=buildPalletArt(id).clone(true);
// Same geometry, shared and indexed for a compact glTF; no UV usage by
// these untextured original vertex-coloured stock models.
const optimized=new Map<T.BufferGeometry,T.BufferGeometry>();
assembly.traverse(o=>{if(o instanceof T.Mesh){const src=o.geometry as T.BufferGeometry;
 let g=optimized.get(src);if(!g){const copy=src.clone();copy.deleteAttribute('uv');g=mergeVertices(copy,1e-5);copy.dispose();optimized.set(src,g);}o.geometry=g;
}});
assembly.updateMatrixWorld(true);
const bounds=new T.Box3().setFromObject(assembly);
assembly.position.y=-bounds.min.y;
const root=new T.Group();root.scale.setScalar(.5);root.add(assembly);root.updateMatrixWorld(true);
console.log('Native packed ramp envelope metres',new T.Box3().setFromObject(root).getSize(new T.Vector3()).toArray());
const glb=await new GLTFExporter().parseAsync(root,{binary:true});
if(!(glb instanceof ArrayBuffer))throw new Error('Expected binary glTF');
await mkdir('public/assets/festival-kit/models',{recursive:true});
await writeFile('public/assets/festival-kit/models/'+id+'.glb',Buffer.from(glb));
console.log(id,'GLB bytes',glb.byteLength);
}
