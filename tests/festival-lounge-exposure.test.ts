import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {FestivalVisuals} from '../src/festival/festival-visuals';
import {showCue} from '../src/render/show-presentation';
/** Exercise the real cue/tick code without a WebGL renderer or any art changes. */
function state(reduced=false){
 const o=Object.create(FestivalVisuals.prototype);
 Object.assign(o,{animating:false,live:false,reduced,showAge:0,fairRides:[],crowd:new T.Group(),screens:[],bulbs:[],stagePeople:[],haze:[],pools:[],glows:[],beams:[],lights:Array.from({length:7},()=>new T.PointLight()),day:new T.Color('#a3c3dd'),night:new T.Color('#040b1c'),twilight:new T.Color(),fogDay:new T.Fog(0xa3c3dd,105,190),fogNight:new T.Fog(0x040b1c,130,280)});
 return o as {tick:FestivalVisuals['tick'];lights:T.PointLight[]};
}
describe('Local lounge exposure',()=>{
 it('keeps the existing cue timing and all six other point lights unchanged',()=>{
  const f=state(),scene=new T.Scene(),vals=()=>f.lights.map(l=>l.intensity);
  f.tick(scene,.5,0,false);expect(vals()).toEqual([0,0,0,0,0,0,0]);
  f.tick(scene,.5,.5,true);const {power}=showCue(.5);
  expect(vals()).toEqual([17,17,17,17,100,88,18].map(i=>i*power));
  f.tick(scene,3,3.5,true);expect(vals()).toEqual([17,17,17,17,100,88,18]);
  f.tick(scene,.1,4,false);expect(vals()).toEqual([0,0,0,0,0,0,0]);
 });
 it('uses the same bounded local fill during reduced motion',()=>{
  const f=state(true),scene=new T.Scene();f.tick(scene,0,0,true);
  expect(f.lights.map(l=>l.intensity)).toEqual([17,17,17,17,100,88,18]);
 });
});
