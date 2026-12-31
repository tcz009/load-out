import * as T from 'three';
import {CreativeScene} from '../src/venues/creative-scene';
import {CREATIVE_BY_ID,itemPartCount,quantityBounds,type CreativeItem} from '../src/venues/creative-plan';
import {CREATIVE_PACKAGE_IDS} from '../src/venues/creative-package-art';

/** Offline artwork generator. Reuses the real gameplay part list, placement
 *  transforms, model loader and instanced geometry. No scene exists on a player's
 *  device solely to draw the catalogue; these are small, pre-baked images. */
export async function renderCreativePackageThumbnails(width=384,height=256,only:readonly string[]=[]){
 const canvas=document.createElement('canvas');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(1);renderer.setSize(width,height,false);
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new T.Scene(),kit=new CreativeScene();
 scene.add(kit.group,new T.HemisphereLight(0xffffff,0x8ca4c9,2.0));
 const key=new T.DirectionalLight(0xfff1de,2.8);key.position.set(-8,12,14);
 const fill=new T.DirectionalLight(0xc9e3ff,1.3);fill.position.set(8,5,12);
 const rim=new T.DirectionalLight(0xd8eaff,1.6);rim.position.set(2,8,-12);
 scene.add(key,fill,rim);
 const aspect=width/height,cam=new T.OrthographicCamera(-aspect,aspect,1,-1,.01,500);
 const result:Record<string,{data:string,pieces:number}>={};
 try{
  for(const id of CREATIVE_PACKAGE_IDS){
   if(only.length&&!only.includes(id))continue;
   if(!CREATIVE_BY_ID[id])throw new Error('Unknown build package '+id);
   const item:CreativeItem={key:1,assetId:id,x:0,z:0,angle:0,height:0,quantity:quantityBounds(id).default};
   await kit.build(item);
   const bounds=kit.bounds(1);if(!bounds)throw new Error('Empty installed package '+id);
   const center=bounds.getCenter(new T.Vector3());
   // Front three-quarter view: roofed venues still show the deck, hanging AV
   // and supports; floor kits and the long pit show their depth.
   const dir= new T.Vector3(id==='set-pit'?.25:.55,id==='set-scaffold-platform'?1.05:.62,1.4).normalize();
   cam.position.copy(center).addScaledVector(dir,Math.max(30,bounds.getSize(new T.Vector3()).length()*2));
   cam.lookAt(center);cam.updateMatrixWorld(true);
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const p=new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
   }
   const halfH=Math.max((maxY-minY)/2,(maxX-minX)/2/aspect)*1.08;
   const midX=(maxX+minX)/2,midY=(maxY+minY)/2;
   cam.left=midX-halfH*aspect;cam.right=midX+halfH*aspect;cam.top=midY+halfH;cam.bottom=midY-halfH;cam.updateProjectionMatrix();
   renderer.render(scene,cam);
   result[id]={data:canvas.toDataURL('image/webp',.9),pieces:itemPartCount(item)};
   kit.remove(1);
  }
  return result;
 }finally{kit.dispose();renderer.dispose();renderer.forceContextLoss();}
}
