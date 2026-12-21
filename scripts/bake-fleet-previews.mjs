// Bake tiny static Crew thumbnails from the same five GLBs used in career.
// Run from your checkout with Node and Chrome: node scripts/bake-fleet-previews.mjs
import { chromium } from 'playwright';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const out = root+'/public/assets/fleet-previews';
const ids = ['transit','luton','rigid7_5','rigid18','artic44'];
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--use-angle=swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:352,height:216}});
 await page.route('https://fleet-preview.invalid/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/') return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><body></body>'});
  const src=path.startsWith('/three/') ? root+'/node_modules'+path : root+'/public'+path;
  const body=await readFile(src);
  return route.fulfill({body,contentType:path.endsWith('.js')?'text/javascript':'model/gltf-binary'});
 });
 await page.goto('https://fleet-preview.invalid/');
 await mkdir(out,{recursive:true});
 for(const id of ids){
  const {data,w,h}=await page.evaluate(async id=>{
   const T=await import('/three/build/three.module.js');
   const {GLTFLoader}=await import('/three/examples/jsm/loaders/GLTFLoader.js');
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   const w=352,h=216;renderer.setSize(w,h);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
   const scene=new T.Scene();
   const model=(await new GLTFLoader().loadAsync('/assets/models/vehicles/'+id+'.glb')).scene;scene.add(model);
   scene.add(new T.HemisphereLight(0xecf5ff,0xb2b7ca,2.8));
   const key=new T.DirectionalLight(0xffefda,3.05);key.position.set(6,10,9);scene.add(key);
   const fill=new T.DirectionalLight(0x8bb4ff,1.5);fill.position.set(-3,4,-7);scene.add(fill);
   const box=new T.Box3().setFromObject(model,true);const mid=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
   const cam=new T.OrthographicCamera(-1,1,1,-1,.1,160);
   cam.position.copy(mid).add(new T.Vector3(11.8,6.2,9));cam.lookAt(mid);cam.updateMatrixWorld();
   let maxX=0,maxY=0;
   for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]){
    const p=new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);
    maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));
   }
   const k=Math.max(maxX/(w/h),maxY)*1.06;cam.left=-k*w/h;cam.right=k*w/h;cam.top=k;cam.bottom=-k;cam.updateProjectionMatrix();
   const shadow=document.createElement('canvas');shadow.width=shadow.height=64;const c=shadow.getContext('2d');const grad=c.createRadialGradient(32,32,2,32,32,32);grad.addColorStop(0,'rgba(16,31,63,.29)');grad.addColorStop(.6,'rgba(16,31,63,.15)');grad.addColorStop(1,'rgba(16,31,63,0)');c.fillStyle=grad;c.fillRect(0,0,64,64);
   const mesh=new T.Mesh(new T.PlaneGeometry(size.x*1.6,size.z*1.12),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}));mesh.position.set(mid.x,box.min.y-.01,mid.z);mesh.rotation.x=-Math.PI/2;scene.add(mesh);
   renderer.render(scene,cam);const data=renderer.domElement.toDataURL('image/webp',.87).split(',')[1];renderer.dispose();return {data,w,h};
  },id);
  await writeFile(out+'/'+id+'.webp',Buffer.from(data,'base64'));
  console.log(id,w,h,Buffer.from(data,'base64').length);
 }
} finally { await browser.close(); }
