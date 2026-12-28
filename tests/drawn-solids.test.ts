import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {drawnSolids} from '../src/render/drawn-solids';
import {stepAside} from '../src/render/step-aside';
import {pedestrianClear,pedestrianRoute,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
const box=(g:T.Object3D,size:[number,number,number],at:[number,number,number],yaw=0)=>{const m=new T.Mesh(new T.BoxGeometry(...size),new T.MeshBasicMaterial());m.position.set(...at);m.rotation.y=yaw;g.add(m);return m;};
describe('solids read from what is drawn',()=>{
 it('makes steps, legs and walls solid, and leaves floors and roofs open',()=>{
  const g=new T.Group();g.position.set(10,0,-20);box(g,[2.8,.95,3.6],[0,.47,5]);box(g,[8,.05,8],[0,0,0]);box(g,[8,.2,8],[0,3,0]);for(const x of [-3,3])box(g,[.18,7,.18],[x,3.5,0]);
  const s=drawnSolids(g,{id:'stage'});expect(s.length).toBe(3);
  expect(pedestrianClear({x:10,z:-15},s)).toBe(false);expect(pedestrianClear({x:13,z:-20},s)).toBe(false);expect(pedestrianClear({x:10,z:-20},s)).toBe(true);
  const path=pedestrianRoute({x:7,z:-15},{x:13,z:-15},s)!;expect(path.length).toBeGreaterThan(2);path.forEach((q,i)=>{if(i)expect(pedestrianSegmentClear(path[i-1]!,q,s)).toBe(true);});
 });
 it('turns a box with the thing it belongs to',()=>{
  const g=new T.Group();box(g,[4,1.2,.1],[0,.6,0],Math.PI/4);const s=drawnSolids(g,{id:'wall'});
  expect(pedestrianClear({x:1.2,z:-1.2},s)).toBe(false);expect(pedestrianClear({x:1.2,z:1.2},s)).toBe(true);
 });
 it('keeps the space open under one shape with a roof and legs',()=>{
  const parts=new T.Group();const shape=new T.Shape([new T.Vector2(-3,0),new T.Vector2(-3,3),new T.Vector2(3,3),new T.Vector2(3,0),new T.Vector2(2.8,0),new T.Vector2(2.8,2.8),new T.Vector2(-2.8,2.8),new T.Vector2(-2.8,0)]);
  parts.add(new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.4,bevelEnabled:false}),new T.MeshBasicMaterial()));const s=drawnSolids(parts,{id:'arch'});
  expect(pedestrianClear({x:0,z:.2},s)).toBe(true);expect(pedestrianClear({x:-2.9,z:.2},s)).toBe(false);expect(pedestrianClear({x:2.9,z:.2},s)).toBe(false);
 });
 it('leaves out what it is told to, and anything drawn only as a mark',()=>{
  const g=new T.Group(),door=box(g,[1,2,.1],[0,1,0]),mark=box(g,[1,2,.1],[4,1,0]);mark.userData.guide=true;expect(drawnSolids(g,{id:'a',skip:o=>o===door})).toEqual([]);
 });
});
describe('making room for people',()=>{
 it('passes a person standing in the way in one smooth curve, never closer than the room asked for',()=>{
  const other={x:0,z:0};let last=stepAside({x:.05,z:-1,yaw:0},[other]);
  for(let z=-1;z<=1;z+=.02){const p=stepAside({x:.05,z,yaw:0},[other]);expect(Math.hypot(p.x,p.z)).toBeGreaterThan(.459);expect(Math.abs(p.x-last.x)).toBeLessThan(.16);expect(p.x).toBeGreaterThan(0);last=p;}
 });
 it('leaves everybody else where they were',()=>{expect(stepAside({x:3,z:1,yaw:1},[{x:0,z:0}])).toEqual({x:3,z:1});});
});
