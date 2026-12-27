import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {HERAS_BEGINNER,beginnerHerasInventory,herasInventoryContact,herasFootSolid,herasGripTargets,herasWristError,herasSeating,herasSocketSpread,herasPanelCarryRoute,herasTurnYaw,herasCarryGait} from '../src/barrier/heras-crew-art';
import {buildEquipmentModel,herasInventoryPostOffset} from '../src/render/equipment-models';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {attachSoloKit,soloGripAt} from '../src/barrier/solo-carry';

const d=HERAS_BEGINNER;
function dispose(root:T.Object3D){root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});}
describe('beginner Heras native individual inventory artwork and game contacts',()=>{
 it('uses existing canonical IDs and native material/mesh with owned standalone panel lacking the loading preview faux feet',()=>{
  const panel=beginnerHerasInventory('heras'),foot=beginnerHerasInventory('foot');
  const p=herasInventoryContact(panel)!,f=herasInventoryContact(foot)!;
  expect(p).toMatchObject({assetId:'heras_fence',source:'native-equipment-model'});
  expect(f).toMatchObject({assetId:'fence_foot',source:'native-equipment-model'});
  const a=new T.Box3().setFromObject(panel).getSize(new T.Vector3()),b=new T.Box3().setFromObject(foot).getSize(new T.Vector3());
  expect(a.x).toBeCloseTo(d.panelWidth,5);expect(a.y).toBeCloseTo(d.panelHeight,5);expect(a.z).toBeLessThan(.10);
  expect(b.x).toBeCloseTo(d.footWidth,5);expect(b.y).toBeCloseTo(d.footHeight,5);expect(b.z).toBeCloseTo(d.footDepth,5);
  expect(new T.Box3().setFromObject(panel).min.y).toBeCloseTo(0,5);expect(new T.Box3().setFromObject(foot).min.y).toBeCloseTo(0,5);
  expect(new T.Box3().setFromObject(buildEquipmentModel('heras_fence')).getSize(new T.Vector3()).z).toBeGreaterThan(.5);
  expect(p.posts[1][0]).toBeCloseTo(herasInventoryPostOffset(d.panelWidth),5);expect(f.sockets).toHaveLength(4);
  expect(f.sockets[2][2]).toBeCloseTo(-herasSocketSpread,5);expect(f.sockets[3][2]).toBeCloseTo(herasSocketSpread,5);
  const mesh=panel.children[0].children[0] as T.Mesh,prototype=buildEquipmentModel('heras_fence').children[0] as T.Mesh;
  expect(mesh.geometry.attributes.color.count).toBeGreaterThan(100);expect(mesh.material).not.toBe(prototype.material);
  dispose(panel);dispose(foot);
 });
 it('has actual open socket bores in the separate native foot, not painted discs',()=>{
  const foot=beginnerHerasInventory('foot'),spec=herasInventoryContact(foot)!;foot.updateMatrixWorld(true);
  for(const p of spec.sockets){
   const ray=new T.Raycaster(new T.Vector3(p[0],.5,p[2]),new T.Vector3(0,-1,0));const hit=ray.intersectObject(foot,true)[0];
   expect(hit).toBeDefined();expect(hit.point.y).toBeLessThan(p[1]-.045);
  }
  const surface=new T.Raycaster(new T.Vector3(.23,.5,0),new T.Vector3(0,-1,0)).intersectObject(foot,true)[0];
  expect(surface.point.y).toBeGreaterThan(.10);dispose(foot);
 });
 it('all four upright tips fit distinct actual sockets in the three authored independent feet, and moved/removed blocks fail',()=>{
  const feet=[d.jointSpacing,0,-d.jointSpacing].map((z,i)=>{const f=beginnerHerasInventory('foot');f.position.set(d.runX,0,z);f.rotation.y=i%2?Math.PI:0;return f;});
  const panels=[d.jointSpacing/2,-d.jointSpacing/2].map((z,i)=>{const p=beginnerHerasInventory('heras');p.position.set(d.runX,d.panelSeatY,z);p.rotation.y=i?Math.PI*1.5:Math.PI/2;return p;});
  const s=herasSeating(panels,feet);expect(s.posts).toBe(4);expect(s.seated).toBe(4);expect(s.distinctSockets).toBe(4);expect(s.maxError).toBeLessThan(.001);expect(s.minDepth).toBeGreaterThan(.025);
  expect(s.used.filter(id=>id.startsWith('1:'))).toHaveLength(2);
  expect(herasSeating(panels,[feet[0],feet[2]]).seated).toBeLessThan(4);
  feet[1].position.x+=.1;expect(herasSeating(panels,feet).seated).toBeLessThan(4);
  [...feet,...panels].forEach(dispose);
 });
 it('actual custom wrist targets remain on the native kit and uncrossed, including opposite-face carry',()=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0];
  for(const kind of ['foot','heras'] as const){
   const piece=beginnerHerasInventory(kind),spec=herasInventoryContact(piece)!;
   for(const facing of [0,.3,Math.PI,-Math.PI/2])for(const yaw of [facing-.35,facing+Math.PI+.35]){
    const reach=kind==='foot'?.46:.4,h=spec.gripHeight+.14,targets=herasGripTargets(spec,yaw,facing,reach,h);
    expect(targets[0].x).toBeLessThan(0);expect(targets[1].x).toBeGreaterThan(0);
    a.root.position.set(2,0,-4);a.root.rotation.y=facing;a.pose(.2,true,.05,1,h,{hands:targets});
    expect(attachSoloKit(piece,a.hands,yaw,spec.gripHeight)).toBeLessThan(.00001);
    expect(herasWristError(piece,a.hands)).toBeLessThan(.00001);
    expect(piece.position.y).toBeCloseTo(.14,5);
   }
   dispose(piece);
  }
  crew.dispose();
 });
 it('clears the rack front before a real interpolated turn and uses the west approach, including the same reverse route',()=>{
  const rack=new T.Vector3(-3.4,0,2.8),pickup={root:new T.Vector3(-3.4,0,3.19),facing:Math.PI,routeLength:0},drop={root:new T.Vector3(1,0,1.55),facing:Math.PI/2,routeLength:0};
  const solids=[{id:'remaining-panel',x:-3.4,z:2.5,halfX:1.5,halfZ:.08},{id:'left-rack',x:-4.97,z:3.34,halfX:.055,halfZ:1.25},{id:'right-rack',x:-1.83,z:3.34,halfX:.055,halfZ:1.25}];
  const route=herasPanelCarryRoute(pickup,drop,0,Math.PI*1.5,false,rack,-.9,solids)!;
  expect(route.map(s=>s.label)).toEqual(['clear-remaining-rack-stock','turn-in-clear-space','open-lane','align-outside-fence','seat-approach']);
  expect(route[0].target.z).toBeGreaterThan(2.5+d.panelWidth/2+.4);expect(route[1].target).toEqual(route[0].target);
  expect(herasTurnYaw(0,Math.PI*1.5,0)).toBe(0);expect(herasTurnYaw(0,Math.PI*1.5,.5)).toBeCloseTo(-Math.PI/4);expect(herasTurnYaw(0,Math.PI*1.5,1)).toBeCloseTo(-Math.PI/2);
  expect(route[3].target.x).toBeCloseTo(.2);expect(route[4].target).toEqual(drop.root);
  const reverse=herasPanelCarryRoute(drop,pickup,Math.PI*1.5,0,true,rack,-.9,solids)!;
  expect(reverse.map(s=>s.label)).toEqual(['clear-installed-line','return-open-lane','rack-front-clear','turn-in-clear-space','return-to-rack']);expect(reverse[2].target).toEqual(reverse[3].target);expect(reverse.at(-1)!.target).toEqual(pickup.root);
  expect(herasCarryGait(new T.Vector3(0,0,1),Math.PI)?.z).toBeCloseTo(-.16);
 });
 it('the actual low block footprint is a floor obstacle with a reachable one-man grip outside it',()=>{
  const foot=beginnerHerasInventory('foot'),solid=herasFootSolid(foot,'real-foot')!;
  expect(solid.halfX).toBeCloseTo(d.footWidth/2);expect(solid.halfZ).toBeCloseTo(d.footDepth/2);
  const grip=soloGripAt(new T.Vector3(),0,[solid],new T.Vector3(0,0,1),.46);
  expect(grip).not.toBeNull();expect(grip!.root.z).toBeGreaterThan(.42);dispose(foot);
 });
});
