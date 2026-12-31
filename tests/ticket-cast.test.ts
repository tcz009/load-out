import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
import {handsOf,place} from '../src/hoists/truss-cast';
import {TICKET_CREW,halfOf,trunkHeld} from '../src/plant/ticket-cast';
/** The people of the two driven tickets, with their real hands on the real things. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,deg=(n:number)=>n*180/Math.PI,file=(f:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+f)),'');
const who=async(id:CrewSkinId)=>readCrewTemplate(await file(CREW_SKINS[id]));
let jake:Awaited<ReturnType<typeof who>>,trunk:T.Object3D;
beforeAll(async()=>{jake=await who('jake');const m='assets/blueprint-kit/models/';trunk=(await file(m+'signal-audio-trunk.glb')).scene;trunk.scale.set(.74,.8,.8);},60000);
it('has nobody twice in one ticket',()=>{for(const l of [['terry',...TICKET_CREW.forklift],TICKET_CREW.scissor])expect(new Set(l).size).toBe(l.length);});
describe('the one who walks through',()=>{
 it('keeps both hands on the trunk, straight on and while they turn round',()=>{
  const half=halfOf(trunk),crew=makeMojoCrew('crew',1),s=new CrewSkin(crew.actors[0],jake),w=new CrewWalk(),most={gap:0,bend:0,deep:9,off:0};w.dt=DT;let x=0,z=0,yaw=0;
  for(let i=0;i<300;i++){if(i>120&&i<162)yaw+=DT*4.5;else{x+=Math.sin(yaw)*DT*1.1;z+=Math.cos(yaw)*DT*1.1;}place(w,s,{x,z,yaw},0,trunkHeld(x,z,yaw,half).holds,0,DT);s.update(DT);if(i<30)continue;s.actor.root.updateWorldMatrix(true,true);const h=handsOf(s);most.gap=Math.max(most.gap,...h.gap);most.bend=Math.max(most.bend,...h.bend.map(deg));if(i%15)continue;const c=trunkHeld(x,z,yaw,half);for(const side of ['L','R']){let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:k}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let n=0;n<j.count;n++)if(part[j.getX(n)]&&k.getX(n)>.5){o.localToWorld(o.getVertexPosition(n,q)).sub(c.mid).applyAxisAngle(V(0,1,0),-yaw);const dx=Math.abs(q.x)-half.x,dy=Math.max(-half.y+.036-q.y,q.y-half.y),dz=Math.abs(q.z)-half.z,m=Math.max(dx,dy,dz);near=Math.min(near,m<0?m:Math.hypot(Math.max(dx,0),Math.max(dy,0),Math.max(dz,0)));}});most.deep=Math.min(most.deep,near);most.off=Math.max(most.off,near);}}
  s.dispose();crew.dispose();process.stderr.write('trunk '+JSON.stringify(most)+'\n');expect(most.gap).toBeLessThan(.015);expect(most.bend).toBeLessThan(45);expect(most.deep).toBeGreaterThan(-.005);expect(most.off).toBeLessThan(.02);
 },60000);
});
