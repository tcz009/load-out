// Rebuild compact GLB artwork from the same authored game geometry.
import { Blob } from 'node:buffer';
import {writeFileSync} from 'node:fs';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {logisticsArt} from '../src/barrier/logistics-art.ts';
import {LOGISTICS_KIT} from '../src/barrier/logistics-kit.ts';
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}
 async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}
};
globalThis.Blob=Blob;
for(const item of LOGISTICS_KIT){
 const model=logisticsArt(item.id);
 const file=await new GLTFExporter().parseAsync(model,{binary:true});
 writeFileSync(new URL('../public/assets/blueprint-kit/models/'+item.id+'.glb',import.meta.url),Buffer.from(file));
}
