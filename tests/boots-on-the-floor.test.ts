import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {human} from '../src/barrier/barrier-shift';
import {halfRim,sectionGrip} from '../src/barrier/arena-holds';
import {AT_THE_EDGE,PairCarry,STAND,byTheRim} from '../src/barrier/pair-carry';
import {ProperCrew} from '../src/render/proper-crew';
import {CREW_SKINS,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
/** Bent down over a load, no part of a boot goes under what they stand on. Upright walking is not looked at here. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),WHO=['jake','colin'] as const,DT=1/30;
const glb=async(id:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[id])),''));
beforeAll(()=>{vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})});});
afterAll(()=>vi.unstubAllGlobals());
/** Lowest point of the real boots, skin and all. */
function boots(root:T.Object3D){let low=9;const p=V();root.updateWorldMatrix(true,true);root.traverse(s=>{if(!(s instanceof T.SkinnedMesh)||/_Far/.test(s.name))return;const {skinIndex,skinWeight}=s.geometry.attributes,boot=s.skeleton.bones.map(b=>/^(foot|toe)/.test(b.name));for(let i=0;i<skinIndex.count;i++){let w=0;for(let k=0;k<4;k++)if(boot[skinIndex.getComponent(i,k)])w+=skinWeight.getComponent(i,k);if(w>.5)low=Math.min(low,s.localToWorld(s.getVertexPosition(i,p)).y);}});return low;}
describe('boots on the floor',()=>{it.each([1,.68,1.5])('a section %s m wide goes down with nobody\'s boots in the ground',async width=>{
 const scene=new T.Scene(),plain=WHO.map(()=>human('#fff','#fff',true)),crew=new ProperCrew(WHO.map((w,i)=>[w,plain[i]] as const),undefined,glb);plain.forEach(p=>scene.add(p.root));await crew.ready;expect(crew.count).toBe(2);
 const c=new PairCarry({x:0,z:0,yaw:0,y:.9,reach:AT_THE_EDGE,opens:false} as any,{x:0,z:5,yaw:0,y:0,reach:AT_THE_EDGE,opens:true} as any,width,[{x:-.5,z:1.5},{x:.5,z:1.5}],[],byTheRim(width,.3)),half=halfRim(width);plain.forEach((p,i)=>{const a=c.place(i);p.root.position.set(a.x,0,a.z);});
 const low={jake:9,colin:9};let looked=0,/** Colin, until the load leaves the height they walk in with */walkingIn=9,down=false;
 for(let n=0;n<1500&&!c.done&&!c.leaf;n++){c.step(DT,true);plain.forEach((p,i)=>{const a=c.place(i),y=p.root.position.y;p.root.position.set(a.x,y+T.MathUtils.clamp((a.y??0)-y,-.4*DT,.4*DT),a.z);
   const g=sectionGrip(V(c.x,c.y,c.z),c.yaw,c.end,c.side(i),i?-.045:.045,half),off=Math.atan2(Math.sin(g.face-p.root.rotation.y),Math.cos(g.face-p.root.rotation.y));p.root.rotation.y+=T.MathUtils.clamp(off,-4.1*DT,4.1*DT);crew.take(p,c.gripped?g.hands:null,c.gripped?g.low:0,c.gripped?g.lean:0);});
  crew.update(DT);if(c.stage!=='Set down')continue;down||=c.y<STAND-.001;if(down)looked++;WHO.forEach((w,i)=>{const y=boots(crew.skin(w)!.root)-plain[i].root.position.y;if(w==='colin'&&!down)walkingIn=Math.min(walkingIn,y);else low[w]=Math.min(low[w],y);});}
 expect(looked).toBeGreaterThan(15);for(const w of WHO)expect.soft(low[w],w).toBeGreaterThan(-.005);
 // Colin's toe cap goes under in every upright walk, 193 mm at worst: only that walk in, before the load goes down, is held at that instead. This goes when fix/boots-walking joins.
 expect(down).toBe(true);expect.soft(walkingIn,'colin walking in').toBeGreaterThan(-.193);crew.dispose();
},120000);});
