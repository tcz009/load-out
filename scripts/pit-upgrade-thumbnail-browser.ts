import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {pitVariantArt} from '../src/barrier/pit-variant-art';
import {type PitVariantId} from '../src/barrier/pit-variant-kit';

/** Developer-only bake from native original geometry, one WebGL context. */
export async function bakePitVariants(ids:readonly PitVariantId[]){
 const canvas=document.createElement('canvas'),width=360,height=320,renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.setClearColor(0,0);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,100);
 scene.add(new T.HemisphereLight(0xffffff,0x91a5c8,2.2));
 for(const [x,y,z,color,intensity] of [[-4,6,5,0xfff4df,2.8],[4,3,3,0xc9e6ff,1.5],[-2,4,-5,0xcad9ef,1.6]] as const){const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light);}
 const result:Record<string,{glb:string,png:string}>={};
 const asBase64=(buffer:ArrayBuffer)=>{const bytes=new Uint8Array(buffer);let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(binary);};
 try{
  for(const id of ids){
   const model=pitVariantArt(id);scene.add(model);model.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(model),center=box.getCenter(new T.Vector3());
   const dir=new T.Vector3(id==='pit-cable-gate'?.28:.82,id==='pit-cable-gate'?.25:id==='pit-folded'?1.0:.55,1.5).normalize();
   cam.position.copy(center).addScaledVector(dir,10);cam.lookAt(center);cam.updateMatrixWorld(true);
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const r=new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);minX=Math.min(minX,r.x);maxX=Math.max(maxX,r.x);minY=Math.min(minY,r.y);maxY=Math.max(maxY,r.y);}
   const aspect=width/height,half=Math.max((maxX-minX)/2/aspect,(maxY-minY)/2)*1.08,x=(maxX+minX)/2,y=(maxY+minY)/2;
   cam.left=x-half*aspect;cam.right=x+half*aspect;cam.top=y+half;cam.bottom=y-half;cam.updateProjectionMatrix();
   renderer.render(scene,cam);
   const png=canvas.toDataURL('image/png').split(',')[1];
   const exported=await new GLTFExporter().parseAsync(model,{binary:true});
   if(!(exported instanceof ArrayBuffer))throw new Error('Binary export failed for '+id);
   result[id]={png,glb:asBase64(exported)};
   scene.remove(model);
   model.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const v of Object.values(m))if(v instanceof T.Texture)v.dispose();m.dispose();}}});
  }
  return result;
 }finally{renderer.dispose();renderer.forceContextLoss();}
}
