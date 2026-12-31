import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {HOP,hop,hopAt} from '../src/barrier/barrier-hop';
import {BOLT_STAND,TOP_RAIL,boltGrip,leafHold,railGrip,sectionEdge,sectionFaces,sectionPlaces,sectionRail,wrists} from '../src/barrier/section-carry';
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
 it.each([1,-1])('from the stage side one works the ratchet and steadies the top rail, the other holds the rail, joint to side %s',end=>{
  const pin=V(0,.62,-.05),handle=V(.02*end,.62,-.05-BOLT_STAND.out),rail=V(-BOLT_STAND.x*end,TOP_RAIL,0),top=[V(-end,TOP_RAIL,0),V(end,TOP_RAIL,0)] as const;
  const d=misses((a,i)=>{stand(a,i?V(.88*end,.065,.44):V(-BOLT_STAND.x*end,BOLT_STAND.plate,BOLT_STAND.z),i?Math.PI:0);if(i)a.pose(0,false,0,1,1,{hands:wrists(a,[V(.74*end,1.16,.03),V(.96*end,1.16,.03)]),rail:railGrip(a,[V(.74*end,TOP_RAIL,0),V(.96*end,TOP_RAIL,0)])});else a.pose(0,false,.15,1,.7,{lean:.35,hands:wrists(a,[handle,rail]),rail:boltGrip(a,handle,pin,rail)});},
   // Facing the crowd, a joint at higher x is off his left hand.
   (i,side)=>i?[V(0,TOP_RAIL,0),V(end,TOP_RAIL,0)]:side===(end>0?'R':'L')?top:[pin,handle]);
  // Either hand may take the handle: what matters is that both are on something real.
  const swap=misses((a,i)=>{stand(a,i?V(.88*end,.065,.44):V(-BOLT_STAND.x*end,BOLT_STAND.plate,BOLT_STAND.z),i?Math.PI:0);a.pose(0,false,.15,1,.7,{lean:.35,hands:wrists(a,[handle,rail]),rail:boltGrip(a,handle,pin,rail)});},(i,side)=>side===(end>0?'L':'R')?top:[pin,handle]);
  expect(Math.max(...d.slice(2))).toBeLessThan(.05);expect(Math.min(Math.max(...d.slice(0,2)),Math.max(...swap.slice(0,2)))).toBeLessThan(.05);
  // Below the rail is mesh: not a joint of either hand goes through it from the stage side.
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,models[0]);stand(a,V(-BOLT_STAND.x*end,BOLT_STAND.plate,BOLT_STAND.z),0);
  for(let n=0;n<60;n++){a.pose(0,false,.15,1,.7,{lean:.35,hands:wrists(a,[handle,rail]),rail:boltGrip(a,handle,pin,rail)});skin.update(1/30);}a.root.updateWorldMatrix(true,true);
  skin.root.traverse(o=>{const m=/^(thumb|index|middle|ring|pinky)3([LR])$/.exec(o.name);if(!m)return;const tip=o.localToWorld(V(0,.022,0));if(tip.y<TOP_RAIL-.06)expect(tip.z,o.name+' through the mesh at '+tip.y.toFixed(2)).toBeLessThan(.005);});
  skin.dispose();crew.dispose();
 });
});
describe('over the barrier on two hands',()=>{
 it.each([['out of the pit',true],['into the pit',false]] as const)('%s: hands stay on the rail, boots and body clear it, and nothing jumps',(_,out)=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],s=new CrewSkin(a,models[0]),n=Math.round(HOP.time*60),prev:Record<string,T.Vector3>={},names=['hips','head','footL','footR'];let low=9,held=9,fast=0,through=0,worst=0;const o=V(0,0,0),seen:number[]=[];
  for(let k=-30;k<=n+20;k++){const u=Math.min(1,Math.max(0,k/n));hop(a,s,o,0,0,out,-1,u);s.update(1/60);a.root.updateWorldMatrix(true,true);if(k<0)continue;
   const rail=(q:'L'|'R')=>{const p=s.fist(q,V(0,0,0));return Math.hypot(p.y-TOP_RAIL,p.z);},key=hopAt(out,u),w=(b:string)=>s.root.getObjectByName(b)!.getWorldPosition(V(0,0,0));
   if(key.hold>.99&&key.free>.99){worst=Math.max(worst,rail('L'),rail('R'));held=0;}else if(key.hold>.99)worst=Math.max(worst,Math.min(rail('L'),rail('R')));
   for(const b of names){const p=w(b);if(prev[b])fast=Math.max(fast,p.distanceTo(prev[b])*60);prev[b]=p;
    // Anything within a boot's length of the panel is above its top rail.
    if(b!=='head'&&Math.abs(p.z)<.09){low=Math.min(low,p.y);if(p.y<TOP_RAIL)through++;}}
   seen.push(w('hips').z);}
  expect(held).toBe(0);expect(worst,'a hand off the rail').toBeLessThan(.07);expect(through,'frames through the panel, lowest '+low.toFixed(2)).toBe(0);expect(low).toBeLessThan(9);
  expect(fast,'fastest part, m/s').toBeLessThan(7);
  expect(Math.sign(seen[0])).toBe(out?-1:1);expect(Math.sign(seen.at(-1)!)).toBe(out?1:-1);expect(s.over).toBeNull();s.dispose();crew.dispose();
 });
});
