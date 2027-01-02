import {readFileSync} from 'node:fs';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {human} from '../src/barrier/barrier-shift';
import {halfRim,sectionGrip} from '../src/barrier/arena-holds';
import {AT_THE_EDGE,PairCarry,byTheRim} from '../src/barrier/pair-carry';
import {ProperCrew} from '../src/render/proper-crew';
import {CREW_SKINS,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),WHO=['jake','colin'] as const;
const glb=async(id:CrewSkinId)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[id])),''));
beforeAll(()=>{vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),width:0,height:0,style:{}})});});
afterAll(()=>vi.unstubAllGlobals());
/** Two of them carry a section off at every angle, so they set off sideways and go on backwards: no boot is left standing behind and takes the hips down with it. Jake's came down by as much as 46 cm. */
it.each([[30],[60]])('at %s pictures a second',async fps=>{const DT=1/fps,worst={jake:0,colin:0};for(const width of [1,.68,1.5])for(const yaw of [0,1.2,2.5,-1.2])for(const dx of [0,2]){
const scene=new T.Scene(),plain=WHO.map(()=>human('#fff','#fff',true)),crew=new ProperCrew(WHO.map((w,i)=>[w,plain[i]] as const),undefined,glb);plain.forEach(p=>scene.add(p.root));await crew.ready;
 const c=new PairCarry({x:0,z:0,yaw:0,y:.9,reach:AT_THE_EDGE,opens:false} as any,{x:dx,z:5,yaw,y:0,reach:AT_THE_EDGE,opens:true} as any,width,[{x:-.5,z:1.5},{x:.5,z:1.5}],[],byTheRim(width,.3)),half=halfRim(width);plain.forEach((p,i)=>{const a=c.place(i);p.root.position.set(a.x,0,a.z);});
 const tall:number[]=[];
 for(let n=0;n<3000&&!c.done&&!c.leaf;n++){if(n>40)c.step(DT,true);plain.forEach((p,i)=>{const a=c.place(i),y=p.root.position.y;p.root.position.set(a.x,y+T.MathUtils.clamp((a.y??0)-y,-.4*DT,.4*DT),a.z);
   const g=sectionGrip(V(c.x,c.y,c.z),c.yaw,c.end,c.side(i),i?-.045:.045,half),off=Math.atan2(Math.sin(g.face-p.root.rotation.y),Math.cos(g.face-p.root.rotation.y));p.root.rotation.y+=T.MathUtils.clamp(off,-4.1*DT,4.1*DT);crew.take(p,c.gripped?g.hands:null,c.gripped?g.low:0,c.gripped?g.lean:0);});
  crew.update(DT);WHO.forEach((w,i)=>{const s=crew.skin(w)! as any;s.root.updateMatrixWorld(true);const h=(s.root.getObjectByName('thighL').getWorldPosition(V()).y+s.root.getObjectByName('thighR').getWorldPosition(V()).y)/2-plain[i].root.position.y;if(n===38)tall[i]=h;
   if(n>45)worst[w]=Math.max(worst[w],100*(tall[i]-h-s.sink));});}crew.dispose();}
 if(process.env.SHOW)console.log('LEFT',fps,JSON.stringify(worst));expect(worst.jake).toBeLessThan(15);expect(worst.colin).toBeLessThan(11);
},120000);
