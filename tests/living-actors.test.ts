import {expect,test} from 'vitest';
import * as T from 'three';
import {actorAppearance,actorGeometries,actorLimbPose} from '../src/living-festival/actor-geometry';
import {LivingScene} from '../src/living-festival/scene';
import {cleaningBroomPose} from '../src/living-festival/cleaning-animation';
import type {LivingState,Person} from '../src/living-festival/simulation';
const person=(role:string,kind:Person['kind']='crew'):Person=>({id:'person-0',name:'Alex',role,kind,x:3,z:4,heading:0,task:'Checking litter round',target:'',visits:0,cell:{x:3,z:4},path:[],dwell:1,progress:0,blockedTicks:0});
test('tailored original parts are meter-scale with valid vertices, distinct crew and visitor clothing',()=>{
 const parts=actorGeometries();
 for(const g of Object.values(parts)){expect(g).toBeTruthy();g.computeBoundingBox();expect(g.boundingBox!.min.toArray().every(Number.isFinite)).toBe(true);expect(g.boundingBox!.max.toArray().every(Number.isFinite)).toBe(true);}
 expect(parts.head.boundingBox!.max.y).toBeLessThan(1.7);
 expect(parts.hardhat.boundingBox!.max.y).toBeGreaterThan(parts.head.boundingBox!.max.y);
 expect(parts.torso.boundingBox!.min.y).toBeGreaterThan(.8);
 expect(actorAppearance(person('Safety officer'),0)).toMatchObject({helmet:true,hiVis:true,radio:true});
 expect(actorAppearance(person('Cleaning lead'),1)).toMatchObject({hiVis:true,helmet:false});
 expect(actorAppearance(person('Security lead'),2)).toMatchObject({hiVis:false,radio:true});
 expect(actorAppearance(person('Visitor','guest'),4)).toMatchObject({helmet:false,hiVis:false,radio:false,bag:true});
 for(const g of Object.values(parts))g.dispose();
});
test('alternating articulated walk has a planted foot and a moving knee; broom grip is exact',()=>{
 const left=actorLimbPose(-1,Math.PI*.25,true),right=actorLimbPose(1,Math.PI*.25,true);
 expect(left.foot[1]).toBe(0);expect(right.foot[1]).toBeGreaterThan(.04);
 expect(left.ankle[2]).toBeLessThan(right.ankle[2]);expect(right.knee[2]).not.toBe(left.knee[2]);
 const stopped=actorLimbPose(1,1,false);expect(stopped.foot[1]).toBe(0);expect(stopped.ankle[2]).toBe(0);
 const broom=cleaningBroomPose(person('Cleaning lead'),undefined,.26);
 expect(actorLimbPose(1,0,false,broom).hand).toEqual(broom.mainHand);
 expect(actorLimbPose(-1,0,false,broom).hand).toEqual(broom.otherHand);
});
test('instance counts do not scale draw calls with people; hidden characters hide all parts and broom',()=>{
 const a=person('Cleaning lead'),b={...person('Visitor','guest'),id:'person-1'};
 const scene=new LivingScene({people:[a,b]} as LivingState),matrix=new T.Matrix4(),scale=new T.Vector3(),meshes=scene.group.children.filter(o=>o.name.startsWith('living-actor-')) as T.InstancedMesh[];
 expect(meshes.length).toBe(Object.keys(actorGeometries()).length);
 expect(meshes.every(m=>m.isInstancedMesh&&[2,4].includes(m.count))).toBe(true);
 const hands=scene.group.getObjectByName('living-actor-wrist') as T.InstancedMesh;
 hands.getMatrixAt(1,matrix);expect(new T.Vector3().setFromMatrixPosition(matrix).y).toBeCloseTo(cleaningBroomPose(a,undefined,0).mainHand[1]);
 a.departed=true;scene.update(1);
 for(const m of [...meshes,scene.group.getObjectByName('cleaning-broom-handle') as T.InstancedMesh]){m.getMatrixAt(0,matrix);scale.setFromMatrixScale(matrix);expect(scale.length()).toBe(0);}
 scene.dispose();
});
