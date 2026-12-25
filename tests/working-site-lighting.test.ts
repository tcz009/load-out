import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {buildWorkingSiteLighting,initialLighting,stepLighting} from '../src/barrier/working-site-lighting';
describe('night-time working site lighting',()=>{
 it('raises the mast before the lamps turn on, holds power during strike and turns off before lowering',()=>{
  let s=stepLighting(initialLighting(),true,1);expect(s.mode).toBe('raising');expect(s.powered).toBe(false);expect(s.mast).toBeGreaterThan(0);
  s=stepLighting(s,true,1.6);expect(s).toEqual({mast:1,powered:true,mode:'lit'});
  s=stepLighting(s,true,10);expect(s.powered).toBe(true);
  s=stepLighting(s,false,.1);expect(s.mode).toBe('lowering');expect(s.powered).toBe(false);
  s=stepLighting(s,false,3);expect(s).toEqual(initialLighting());
 });
 it('animates all four real Three.js light sources only after full mast extension',()=>{
  const scene=new T.Scene(),rig=buildWorkingSiteLighting(scene);const lights=scene.children.filter((o):o is T.SpotLight=>o instanceof T.SpotLight);
  expect(lights).toHaveLength(4);expect(lights.every(l=>l.intensity===0)).toBe(true);
  rig.update(true,1);const raising=lights[0].position.y;expect(lights.every(l=>l.intensity===0)).toBe(true);
  rig.update(true,2);expect(lights[0].position.y).toBeGreaterThan(raising);expect(lights.every(l=>l.intensity>0)).toBe(true);
  rig.update(false,.1);expect(lights.every(l=>l.intensity===0)).toBe(true);
 });
});
