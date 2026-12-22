/** Authoring/QA only: render transparent thumbnails from actual procedural game art. */
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBlueprintInspectionModel } from '../truss/scene';
export function renderBlueprintThumbnails(ids:readonly string[]):Record<string,string>{
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setSize(320,320,false);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 const scene=new T.Scene(),pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pm.fromScene(room,.04);scene.environment=env.texture;room.dispose();pm.dispose();
 const hemi=new T.HemisphereLight(0xf2f8ff,0x77889a,2.3);scene.add(hemi);const sun=new T.DirectionalLight(0xffedca,3);sun.position.set(3,6,4);scene.add(sun);const fill=new T.DirectionalLight(0x91c9ff,1.35);fill.position.set(-4,4,-3);scene.add(fill);
 const cam=new T.OrthographicCamera(-1,1,1,-1,.01,100),result:Record<string,string>={};
 for(const id of ids){const root=buildBlueprintInspectionModel(id);scene.add(root);const b=new T.Box3().setFromObject(root);
   const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());root.position.sub(center);const s=Math.max(size.x,size.y,size.z);const d=Math.max(.12,s)*2.4;
   cam.position.set(d*.8,d*.65,d);cam.lookAt(0,0,0);cam.updateMatrixWorld();
   // Project all 8 world corners to camera axes; preserve shape proportions.
   const inv=cam.matrixWorldInverse;const box=new T.Box3();
   for(const x of [-size.x/2,size.x/2])for(const y of [-size.y/2,size.y/2])for(const z of [-size.z/2,size.z/2])box.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(inv));
   const dims=box.getSize(new T.Vector3()),half=Math.max(dims.x,dims.y)*.58;cam.left=-half;cam.right=half;cam.top=half;cam.bottom=-half;cam.updateProjectionMatrix();
   renderer.render(scene,cam);result[id]=renderer.domElement.toDataURL('image/png');root.removeFromParent();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 }
 env.dispose();renderer.dispose();renderer.forceContextLoss();return result;
}
