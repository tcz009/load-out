import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {human} from '../src/barrier/barrier-shift';
import {halfRim,leafGrip,sectionGrip} from '../src/barrier/arena-holds';
import {AT_THE_EDGE,PLATE,PairCarry,byTheRim} from '../src/barrier/pair-carry';
import {ProperCrew} from '../src/render/proper-crew';
import {CREW_SKINS,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
/** The pair go up on to a section's base plate to push its leaf upright: each boot is on the plate or on the ground, not through the edge of the one and not in the air over the other. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),WHO=['jake','colin'] as const,DT=1/60;
const glb=async(id:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[id])),''));
beforeAll(()=>{vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})});});
afterAll(()=>vi.unstubAllGlobals());
/** Every point of one boot, skin and all. */
function boot(root:T.Object3D,side:string){const out:T.Vector3[]=[];root.traverse(s=>{if(!(s instanceof T.SkinnedMesh)||/_Far/.test(s.name+(s.parent?.name??'')))return;const {skinIndex,skinWeight}=s.geometry.attributes,own=s.skeleton.bones.map(b=>b.name==='foot'+side||b.name==='toe'+side);
 for(let i=0;i<skinIndex.count;i++){let w=0;for(let k=0;k<4;k++)if(own[skinIndex.getComponent(i,k)])w+=skinWeight.getComponent(i,k);if(w>.5)out.push(s.localToWorld(s.getVertexPosition(i,V())));}});return out;}
it.each([1,.68,1.5])('a section %s m wide',async width=>{
 const scene=new T.Scene(),plain=WHO.map(()=>human('#fff','#fff',true)),crew=new ProperCrew(WHO.map((w,i)=>[w,plain[i]] as const),undefined,glb);plain.forEach(p=>scene.add(p.root));await crew.ready;
 const c=new PairCarry({x:0,z:0,yaw:0,y:.9,reach:AT_THE_EDGE,opens:false} as any,{x:0,z:5,yaw:0,y:0,reach:AT_THE_EDGE,opens:true} as any,width,[{x:-.5,z:1.5},{x:.5,z:1.5}],[],byTheRim(width,.3)),half=halfRim(width);plain.forEach((p,i)=>{const a=c.place(i);p.root.position.set(a.x,0,a.z);});
 const worst={jake:{through:0,over:0},colin:{through:0,over:0}};let on=0,after=0;
 for(let n=0;n<4000&&after<30;n++){if(c.done)after++;else c.step(DT,true);plain.forEach((p,i)=>{const a=c.place(i),y=p.root.position.y;p.root.position.set(a.x,y+T.MathUtils.clamp((a.y??0)-y,-.4*DT,.4*DT),a.z);
   const at=V(c.x,c.y,c.z),deeper=i?-.045:.045,g=c.leaf?leafGrip(at,c.yaw,c.open,c.turned,c.side(i),deeper,half):sectionGrip(at,c.yaw,c.end,c.side(i),deeper,half),off=Math.atan2(Math.sin(g.face-p.root.rotation.y),Math.cos(g.face-p.root.rotation.y));p.root.rotation.y+=T.MathUtils.clamp(off,-4.1*DT,4.1*DT);
   crew.take(p,c.gripped?g.hands:null,g.low*(c.gripped?1:.999),c.gripped?g.lean:0);crew.stands(p,c.floor);});
  crew.update(DT);if(!c.leaf)continue;on++;
  WHO.forEach(w=>{const s=crew.skin(w)! as any;s.root.updateMatrixWorld(true);for(const k of ['L','R']){const pts=boot(s.root,k),low=Math.min(...pts.map(p=>p.y)),floor=Math.max(...pts.filter(p=>p.y<low+.04).map(p=>PLATE.under(c,width,p.x,p.z)));
   for(const p of pts)worst[w].through=Math.max(worst[w].through,PLATE.under(c,width,p.x,p.z)-p.y);if(s.feet[k].down)worst[w].over=Math.max(worst[w].over,low-floor);}});}
 if(process.env.SHOW)console.log('PLATE',width,on,JSON.stringify(worst));
 expect(on).toBeGreaterThan(30);for(const w of WHO){expect.soft(worst[w].through,w+' through it').toBeLessThan(.006);expect.soft(worst[w].over,w+' in the air').toBeLessThan(.012);}crew.dispose();
},120000);
