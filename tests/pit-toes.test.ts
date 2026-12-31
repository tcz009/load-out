import {readFileSync} from 'node:fs';
import {beforeAll,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {kitModel} from '../src/truss/kit-models';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PitSectionCrew,type PitSlot} from '../src/barrier/pit-section-crew';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** Trainers and pit barriers, in the real job: nine sections out and home again. The feet land somewhere else every time, so one
 * carry proves nothing. They used to stand with their toes in the foot plate for over a second at every barrier. */
const E=Math.PI/2,DT=1/30,WHO=['terry','jake'] as const,models:CrewTemplate[]=[],audio={playYard:async()=>{}} as never;
/** Seconds one person may brush one barrier and how deep, in metres; and seconds for both, all nine, out and home. */
const BRUSH=.2,DEEP=.045,ALL=2.8;
const SLOTS:PitSlot[]=[...[-1.5,-.5,.5,1.5].map(x=>({x,z:-1.4,yaw:0})),...[.3,1.3,2.3].map(z=>({x:2.65,z,yaw:-E})),...[.3,1.3].map(z=>({x:-2.65,z,yaw:E}))];
beforeAll(async()=>{
 kitModel('review-met-barrier');const kit=(globalThis as unknown as {__loadoutKitModels:Map<string,T.Group>}).__loadoutKitModels;
 for(const id of ['pit-dolly-empty','stage-hardware-tin','truss-spigot-pin']){const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.3,.3,.3).translate(0,.15,0)));kit.set(id,g);}
 const pen=new Proxy({},{get:(_,k)=>/Gradient$/.test(String(k))?()=>({addColorStop(){}}):/ImageData$/.test(String(k))?(w=1,h=1)=>({data:new Uint8ClampedArray(4*w*h)}):()=>undefined,set:()=>true});vi.stubGlobal('document',{createElement:()=>({width:64,height:64,getContext:()=>pen})});
 for(const who of WHO)models.push(readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS[who],import.meta.url))),'')));
});
/** The points of a person's skin that belong to a foot. */
function soles(skin:CrewSkin){const out:{mesh:T.SkinnedMesh;at:number[]}[]=[];skin.root.traverse(o=>{
 if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight'),names=o.skeleton.bones.map(b=>b.name),at:number[]=[];
 for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(/^(foot|toe)/.test(names[si.getComponent(i,k)]))w+=sw.getComponent(i,k);if(w>=.5)at.push(i);}if(at.length)out.push({mesh:o,at});});return out;}
type Part={own:boolean;world:T.Box3;box:T.Box3;inside:T.Matrix4;scale:T.Vector3};
/** Everything of a barrier that is near the floor. */
function low(g:T.Object3D,own:boolean){const out:Part[]=[];g.updateMatrixWorld(true);g.traverse(o=>{if(!(o instanceof T.Mesh)||!o.visible)return;const world=new T.Box3().setFromObject(o);if(world.min.y>=.25)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();out.push({own,world,box:o.geometry.boundingBox!,inside:o.matrixWorld.clone().invert(),scale:o.getWorldScale(new T.Vector3())});});return out;}
it('nobody stands with a trainer in the metal, theirs or next door, at any of the nine',()=>{
 const crew=makeMojoCrew('crew',2),people=new PedestrianActors(),up:number[]=[],pit:PitSectionCrew=new PitSectionCrew({scene:new T.Scene(),audio,actors:crew.actors,move:(a,to,s,b)=>people.move(a.root,to,s,b),solids:()=>[...pit.solids(),{id:'stage',x:0,z:-3.93,halfX:2.6,halfZ:1.275},...up.map(i=>({id:'up-'+i,x:SLOTS[i].x,z:SLOTS[i].z,halfX:.5,halfZ:.09,yaw:SLOTS[i].yaw}))],beat:s=>{stage=s;},still:()=>false},SLOTS);
 let stage='',looks=0,frame=0;crew.actors.forEach((a,i)=>people.move(a.root,pit.rest(i),pit.solids(),0,true));
 const skins=crew.actors.map((a,i)=>new CrewSkin(a,models[i])),feet=skins.map(soles),touch=new Map<string,{s:number;deep:number}>(),p=new T.Vector3(),q=new T.Vector3();expect(feet.every(f=>f.length)).toBe(true);
 const look=(i:number,what:string)=>{const g=pit.sections[i];if(g.position.y>.25)return;looks++;const parts=[g,...up.filter(n=>n!==i).map(n=>pit.sections[n])].filter(o=>Math.hypot(o.position.x-g.position.x,o.position.z-g.position.z)<2).flatMap(o=>low(o,o===g));
  skins.forEach((skin,w)=>{skin.root.updateMatrixWorld(true);let deep=0;for(const {mesh,at} of feet[w])for(const k of at){mesh.localToWorld(mesh.getVertexPosition(k,p));for(const {own,world,box,inside,scale} of parts){/* the plate next door is there to be stood on */if(!own&&p.y<.072||!world.containsPoint(p))continue;q.copy(p).applyMatrix4(inside);if(box.containsPoint(q))deep=Math.max(deep,Math.min(...(['x','y','z'] as const).map(a=>Math.min(q[a]-box.min[a],box.max[a]-q[a])*scale[a])));}}
   if(deep>.001){const key=WHO[w]+', '+what,t=touch.get(key)??{s:0,deep:0};t.s+=2*DT;t.deep=Math.max(t.deep,deep);touch.set(key,t);}});};
 const move=(i:number,back:boolean)=>{if(back)up.pop();const run=back?pit.strike(i,true):pit.build(i);let t=0;while(!pit.advance(run,DT)){if((t+=DT)>40)throw Error('stuck: '+stage);skins.forEach(s=>s.update(DT));if(++frame%2===0&&/Carry/.test(stage))look(i,(back?'home ':'out ')+(i+1));}if(!back)up.push(i);};
 SLOTS.forEach((_,i)=>move(i,false));[...SLOTS.keys()].reverse().forEach(i=>move(i,true));
 const all=[...touch.values()].reduce((n,t)=>n+t.s,0),bad=[...touch].filter(([,t])=>t.s>BRUSH||t.deep>DEEP).map(([k,t])=>`${k}: ${t.s.toFixed(2)} s, ${(t.deep*1000).toFixed(0)} mm`);if(process.env.TOES)console.info(all.toFixed(1)+' s in all',[...touch].map(([k,t])=>`${k} ${t.s.toFixed(2)} s ${(t.deep*1000).toFixed(0)} mm`).join('; '));
 expect(looks).toBeGreaterThan(500);expect(bad).toEqual([]);expect(all,'seconds in all').toBeLessThan(ALL);skins.forEach(s=>s.dispose());crew.dispose();
},120000);
