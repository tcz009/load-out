import {expect,test} from '@playwright/test';
/** Nobody's face changes under the shared look. Everybody is stood in front of the camera twice, once in the light their
 * face was passed in, written out here on purpose, and once as a job draws them, and the middle of the face is measured.
 *
 *   npx playwright test -c tests/look-sheet faces */
const LIMIT=2;/* out of 255, for each of red, green and blue */
test('faces measure the same under the look',async({page})=>{
 test.setTimeout(60000);await page.goto('/');
 const all=await page.evaluate(async()=>{
  const I=(u:string)=>import(/* @vite-ignore */u) as Promise<any>,[S,B,C,J,L]=await Promise.all(['/src/render/crew-skin.ts','/src/barrier/mojo-crew-actor.ts','/src/render/crew-cast.ts','/src/render/jim-v3.ts','/src/render/site-look.ts'].map(I)),T=await I(performance.getEntriesByType('resource').map(r=>r.name).find(n=>/deps\/three\.js/.test(n))!);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(240,240);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;const gl=renderer.getContext(),out:Record<string,Record<string,number[]>>={};
  for(const who of [...Object.keys(S.CREW_SKINS),'jim']){
   const scene=new T.Scene(),floor=new T.Mesh(new T.PlaneGeometry(20,20).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x6f8a52}));floor.receiveShadow=true;scene.add(floor);let root:any;
   if(who==='jim'){const j=new J.JimV3(await J.loadJimV3(),{hiVis:'#ff7a1a',hat:'#ffffff'},false,0);root=j.root;}
   else{const a=B.makeMojoCrew('crew',1).actors[0],cast=new C.CrewCast({getCrewPlaybackState:()=>({token:0}),readCrewClip:async()=>null});root=a.root;scene.add(root);cast.add(who,a,await S.loadCrewSkin(who),5);}
   scene.add(root);scene.updateMatrixWorld(true);let head:any=null;root.traverse((o:any)=>{if(!head&&o.isBone&&o.name==='head')head=o;});const at=new T.Vector3().setFromMatrixPosition(head.matrixWorld),camera=new T.PerspectiveCamera(20,1,.05,120);camera.position.set(at.x+.35,at.y+.1,at.z+1.3);camera.lookAt(at.x,at.y+.06,at.z);camera.updateMatrixWorld();
   const measure=()=>{const n=30,p=new Uint8Array(n*n*4);gl.readPixels(95,125,n,n,gl.RGBA,gl.UNSIGNED_BYTE,p);return [0,1,2].map(c=>{let s=0;for(let i=c;i<p.length;i+=4)s+=p[i];return s/n/n;});},got:Record<string,number[]>={};
   for(const where of ['outdoors','hall','stadium']){
    const look=new L.SiteLook(scene,renderer,{where,when:'day'});look.step(camera,{x:0,z:0});look.render(camera);got[where]=measure();const {dir}=look,mid=look.sun.target.position.clone(),far=look.sun.position.distanceTo(mid);look.dispose();
    // The same place without the look: the light everybody was approved in, from the same side.
    const sun=new T.DirectionalLight(0xfff1d8,2.5),fill=new T.HemisphereLight(0xe8f1ff,0x6b6258,2.1);sun.castShadow=true;sun.target.position.copy(mid);sun.position.copy(mid).addScaledVector(dir,far);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:far*2+6});sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=1.8;sun.shadow.normalBias=.022;scene.add(sun,sun.target,fill);
    scene.environment=scene.background=null;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.render(scene,camera);got[where+' as approved']=measure();scene.remove(sun,sun.target,fill);sun.shadow.dispose();
   }
   out[who]=got;
  }
  return out;
 });
 for(const [who,got] of Object.entries(all))console.log(who,JSON.stringify(Object.fromEntries(Object.entries(got).map(([k,v])=>[k,v.map(Math.round)]))));
 for(const [who,got] of Object.entries(all))for(const where of ['outdoors','hall','stadium']){expect(Math.max(...got[where]),who+' is in the picture').toBeGreaterThan(20);got[where].forEach((v,i)=>expect(Math.abs(v-got[where+' as approved'][i]),who+' '+where).toBeLessThanOrEqual(LIMIT));}
});
