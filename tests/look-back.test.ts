import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {expect,it,vi} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CREW_SKINS,CrewSkin,readCrewTemplate} from '../src/render/crew-skin';
import {handsOf} from '../src/hoists/truss-cast';
import {ScissorMotion} from '../src/scissor/scissor-motion';
import {ScissorRig} from '../src/scissor/scissor-rig';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const glb=(p:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+p,import.meta.url))),'');
vi.mock('../src/plant/native-plant',async load=>({...await load<object>(),loadPlantArt:async(p:string)=>(await glb(p)).scene}));
/** Rule 75 for somebody standing: the forklift seat has its own test. */
it('whoever drives the scissor lift looks back in reverse, keeps both hands on the levers, and looks ahead again going forwards',async()=>{
 const crew=makeMojoCrew('crew',1),a=crew.actors[0],rig=await ScissorRig.create(a),skin=new CrewSkin(a,readCrewTemplate(await glb(CREW_SKINS.rigger)));rig.skin=skin;const scene=new T.Scene();scene.add(rig.root);
 const m=new ScissorMotion(0,0,.7),DT=1/60,head=skin.root.getObjectByName('head')!;let gap=0,bend=0,was:number|null=null,fastest=0;
 /** Degrees between where the head points and the way the lift faces. */
 const run=(s:number,throttle:number)=>{let off=0;for(let t=0;t<s;t+=DT){const i={throttle,steer:0,lift:0};m.step(DT,i,[]);rig.sync(DT,m.pose,i,null,t,false);skin.update(DT);scene.updateMatrixWorld(true);const f=new T.Vector3(0,0,1).transformDirection(head.matrixWorld);off=Math.atan2(Math.sin(Math.atan2(f.x,f.z)-m.pose.heading),Math.cos(Math.atan2(f.x,f.z)-m.pose.heading));if(was!==null)fastest=Math.max(fastest,Math.abs(off-was)/DT);was=off;const h=handsOf(skin);if(t>1){gap=Math.max(gap,...h.gap);bend=Math.max(bend,...h.bend);}}return off*180/Math.PI;};
 expect(Math.abs(run(2,1)),'ahead').toBeLessThan(25);const back=run(2.5,-1);if(process.env.SHOW)process.stderr.write(`> back ${back.toFixed(0)} gap ${gap.toFixed(3)} bend ${(bend*180/Math.PI).toFixed(0)} fastest ${(fastest*180/Math.PI).toFixed(0)}\n`);
 expect(Math.abs(back),'over the shoulder').toBeGreaterThan(75);expect(gap,'hands on the levers').toBeLessThan(.02);expect(bend,'wrists').toBeLessThan(.838);expect(fastest,'head turns like a person').toBeLessThan(4.19);
 expect(Math.abs(run(2.5,1)),'ahead again').toBeLessThan(25);skin.dispose();crew.dispose();
});
it('whoever pulls something on wheels backwards looks over their shoulder, but not for a nudge, and not with empty hands',async()=>{
 const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,readCrewTemplate(await glb(CREW_SKINS.rigger))),scene=new T.Scene();scene.add(a.root);const DT=1/60,head=skin.root.getObjectByName('head')!;let was:number|null=null,fastest=0;
 const run=(s:number,speed:number)=>{let most=0,off=0;for(let t=0;t<s;t+=DT){a.root.position.z+=speed*DT;a.pose(0,Math.abs(speed)>0,0,0);skin.update(DT);scene.updateMatrixWorld(true);const f=new T.Vector3(0,0,1).transformDirection(head.matrixWorld);off=Math.atan2(f.x,f.z)*180/Math.PI;if(was!==null)fastest=Math.max(fastest,Math.abs(off-was)/DT);was=off;most=Math.min(most,off);}return {most,off};};
 run(1,0);expect(run(2,-.8).most,'empty hands').toBeGreaterThan(-35);run(1,0);skin.wheels=true;expect(run(.2,-.8).most,'a nudge').toBeGreaterThan(-35);run(1.5,0);fastest=0;
 const back=run(2,-.8);if(process.env.SHOW)process.stderr.write(`> pulling ${back.off.toFixed(0)} fastest ${fastest.toFixed(0)}\n`);expect(back.off).toBeLessThan(-55);expect(fastest).toBeLessThan(240);expect(Math.abs(run(2,.8).off),'ahead again').toBeLessThan(25);skin.dispose();crew.dispose();
});
