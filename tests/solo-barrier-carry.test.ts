import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {attachSoloKit,soloBodyClearance,soloCarryOrientation,soloGripAt,soloHandCentre,SOLOCARRY,soloKit,soloYaw} from '../src/barrier/solo-carry';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CAPSTONE_FAMILIES,initialCapstone,capstoneStep,capstoneValid} from '../src/barrier/capstone-plan';
describe('solo fictional kit grip',()=>{
 it('uses the actual posed hands and kit centre for different face directions and heights',()=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],model=new T.Group();
  for(const kind of ['met','heras','foot'] as const)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   expect(soloKit(kind)).toBe(true);const p=SOLOCARRY[kind];a.root.position.set(7,0,-4);a.root.rotation.y=yaw;a.pose(1,true,p.crouch,1,p.height+p.lift);
   expect(attachSoloKit(model,a.hands,yaw,p.height)).toBeLessThan(.00001);const hands=soloHandCentre(a.hands);expect(hands.distanceTo(model.position.clone().add(new T.Vector3(0,p.height,0)))).toBeLessThan(.00001);expect(model.position.y).toBeCloseTo(p.lift);expect(model.position.distanceTo(a.root.position)).toBeLessThan(.85);
  }crew.dispose();expect(soloKit('mojo')).toBe(false);
 });
 it('keeps the panel crosswise when the destination needs the opposite face',()=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],model=new T.Group();
  const turn=soloCarryOrientation(0,Math.PI,Math.PI/2,Math.PI/2);
  for(let i=0;i<=40;i++){const t=i/40;a.root.rotation.y=soloYaw(Math.PI,Math.PI/2,t);a.pose(t,true,0,1,1.1);attachSoloKit(model,a.hands,turn.yawAt(t),.94);expect(soloBodyClearance(model,a.root)).toBeGreaterThan(.33);}
  expect(Math.abs(Math.sin(turn.endYaw-Math.PI/2))).toBeLessThan(.00001);crew.dispose();
 });
 it('chooses another reachable side instead of walking through an obstruction',()=>{
  const centre=new T.Vector3(0,0,0),from=new T.Vector3(0,0,2),s=[{id:'blocked-front',x:0,z:.65,halfX:.6,halfZ:.3}];
  const grip=soloGripAt(centre,0,s,from);expect(grip).not.toBeNull();expect(grip!.root.z).toBeLessThan(0);expect(grip!.root.length()).toBeCloseTo(.4);
 });
 it('sets only requested capstone families solo and accepts existing save shape',()=>{
  expect(CAPSTONE_FAMILIES.map(f=>[f.id,f.crew])).toEqual([['shield',2],['heras',1],['chapter',1],['met',1],['ped',1]]);
  const s={...initialCapstone(),installed:[4,0,0,0,0],step:'crew' as const};expect(capstoneValid(s)).toBe(true);expect(capstoneStep(s,{type:'crew',count:1}).issue).toBeUndefined();expect(capstoneStep(s,{type:'crew',count:2}).issue).toBeTruthy();
 });
});
