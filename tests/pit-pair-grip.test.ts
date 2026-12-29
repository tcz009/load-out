import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {TOP_RAIL,boltGrip,leafHold,railGrip,sectionEdge,sectionFaces,sectionPlaces,sectionRail,wrists} from '../src/barrier/section-carry';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** Terry and Jake with a pit barrier: the middle of each closed fist is on the bar it holds. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),WHO=['terry','jake'] as const,models:CrewTemplate[]=[];
beforeAll(async()=>{for(const who of WHO)models.push(readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS[who],import.meta.url))),'')));});
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
/** Distance from each fist to the nearest point of the bar from a to b, once the pose has settled. */
function misses(pose:(a:Actor,i:number)=>void,bar:(i:number,side:'L'|'R')=>readonly [T.Vector3,T.Vector3]){
 const crew=makeMojoCrew('crew',2),skins=crew.actors.map((a,i)=>new CrewSkin(a,models[i])),out:number[]=[];
 for(let n=0;n<60;n++)crew.actors.forEach((a,i)=>{pose(a,i);skins[i].update(1/30);});
 skins.forEach((s,i)=>{crew.actors[i].root.updateWorldMatrix(true,true);for(const side of ['L','R'] as const){const [a,b]=bar(i,side),p=s.fist(side,V(0,0,0));out.push(new T.Line3(a,b).closestPointToPoint(p,true,V(0,0,0)).distanceTo(p));}});
 skins.forEach(s=>s.dispose());crew.dispose();return out;
}
const stand=(a:Actor,at:T.Vector3,yaw:number)=>{a.root.position.set(at.x,at.y,at.z);a.root.rotation.y=yaw;};
describe('hands on a pit barrier',()=>{
 it.each([['carried',.72],['low',.12]])('close round its sides while it is %s',(_,y)=>{
  const at=V(0,y,0),places=sectionPlaces(at,0,0),faces=sectionFaces(0,0),low=y<.3?1:0;
  const d=misses((a,i)=>{stand(a,places[i],faces[i]);a.pose(0,false,low,1,.8,{hands:wrists(a,[-1,1].map(h=>sectionEdge(i,0,h,at,0))),rail:sectionRail(a,i,0,at,0)});},i=>{const x=i?.48:-.48;return [V(x,y+.05,-.5),V(x,y+.05,.6)];});
  expect(Math.max(...d)).toBeLessThan(.05);
 });
 it.each([.35,.7,1])('close round the top rail of the leaf, %s open',open=>{
  const slot={x:0,z:0,yaw:0},h=leafHold(slot,open),top=(()=>{const crew=makeMojoCrew('crew',1),p=h.rail(crew.actors[0],0).at[0].clone();crew.dispose();return p;})();
  const d=misses((a,i)=>{stand(a,h.people[i].at,h.people[i].yaw);a.pose(0,false,0,1,.8,{hands:wrists(a,h.people[i].hands),rail:h.rail(a,i)});},()=>[V(-.5,top.y,top.z),V(.5,top.y,top.z)]);
  expect(Math.max(...d)).toBeLessThan(.05);
  if(open===1)expect(top.y).toBeCloseTo(TOP_RAIL,3);
 });
 it('one works the ratchet with a hand on the rail, the other holds the rail',()=>{
  const pin=V(-.5,.62,.05),handle=V(-.48,.62,.22),rail:readonly [T.Vector3,T.Vector3]=[V(-.5,TOP_RAIL,0),V(.6,TOP_RAIL,0)];
  const d=misses((a,i)=>{stand(a,V(i?.62:-.1,.065,.44),Math.PI);if(i)a.pose(0,false,0,1,1,{hands:wrists(a,[V(.28,1.16,.03),V(.48,1.16,.03)]),rail:railGrip(a,[V(.28,TOP_RAIL,0),V(.48,TOP_RAIL,0)])});else a.pose(0,false,.3,1,.7,{lean:.3,hands:wrists(a,[handle,V(-.12,1.16,.03)]),rail:boltGrip(a,handle,pin,V(-.12,TOP_RAIL,0))});},
   // He faces the barrier, so the bolt is off his left hand.
   (i,side)=>!i&&side===(wristSide(handle))?[pin,V(-.47,.62,.3)]:rail);
  expect(Math.max(...d)).toBeLessThan(.05);
 });
});
/** Turned to face the barrier, x runs the other way: a point at lower x is on his left. */
const wristSide=(p:T.Vector3)=>p.x<-.1?'L':'R';
