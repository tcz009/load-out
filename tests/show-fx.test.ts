import {afterEach,describe,expect,it} from 'vitest';
import * as T from 'three';
import {BREATH_HZ,COLOUR_SECONDS,FX_LEVELS,LOOK_SECONDS,SHELL_GAP,beamLift,colourStep,fxQuality,fxRandom,lowerQuality,paperHeight,paperLandTime,setFxQuality,spaceShells} from '../src/fx/fx-core';
import {ShowFx,type FxShow} from '../src/fx/show-fx';
import {FIELD_SHOW} from '../src/fx/field-show';
import {WORKING_SITE_SHOW} from '../src/fx/working-site-show';
import {DRONE_SHOW} from '../src/fx/drone-show';

const SHOWS:[string,FxShow][]=[['Field to Festival',FIELD_SHOW],['Main Stage working site',WORKING_SITE_SHOW],['Drone Show Crew',DRONE_SHOW]];
const layer=(fx:ShowFx,name:string)=>fx.group.getObjectByName(name) as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>|undefined;
const values=(fx:ShowFx,mesh:string,attribute:string)=>Array.from(layer(fx,mesh)!.geometry.getAttribute(attribute).array);
afterEach(()=>setFxQuality('high'));

describe('show effects: shared rules',()=>{
 it('repeats from the same seed',()=>{const a=fxRandom(7),b=fxRandom(7),c=fxRandom(8),run=(r:()=>number)=>Array.from({length:20},r);const first=run(a);expect(run(b)).toEqual(first);expect(run(c)).not.toEqual(first);});
 it('lands every piece of paper on the floor, never early and never under it',()=>{
  for(const vy of [-2,0,6,22])for(const fall of [.95,1.7])for(const floor of [0,1.9]){
   const t=paperLandTime(2.4,vy,fall,floor);expect(paperHeight(2.4,vy,fall,t)).toBeCloseTo(floor,3);
   if(vy>=0)for(let k=1;k<40;k++)expect(paperHeight(2.4,vy,fall,t*k/40)).toBeGreaterThan(floor);
  }
 });
 it('lifts the beams once per look and joins up at the loop',()=>{
  expect(beamLift(0)).toBe(0);expect(beamLift(11)).toBe(1);expect(beamLift(LOOK_SECONDS-.001)).toBeCloseTo(0,5);expect(beamLift(LOOK_SECONDS+3)).toBeCloseTo(beamLift(3),9);
  expect(colourStep(COLOUR_SECONDS*2+1)).toEqual({step:2,mix:0});expect(colourStep(COLOUR_SECONDS-.0001).mix).toBeCloseTo(1,4);
 });
 it('spaces aerial shells well inside three a second',()=>{
  const spaced=spaceShells([{at:4},{at:1},{at:1},{at:1.1}]);expect(spaced.map(s=>s.at)).toEqual([1,1+SHELL_GAP,1+SHELL_GAP*2,4]);expect(1/SHELL_GAP).toBeLessThan(3);
 });
 it('follows the quality setting and steps down for a struggling phone',()=>{setFxQuality('medium');expect(fxQuality()).toBe('medium');expect(lowerQuality('high',1)).toBe('medium');expect(lowerQuality('medium',2)).toBe('low');expect(lowerQuality('low',0)).toBe('low');});
});

describe.each(SHOWS)('show effects: %s',(_name,show)=>{
 const paper=!!show.confetti;
 it('draws in at most six instanced calls and stays small',()=>{
  const fx=new ShowFx(show),meshes=fx.group.children as T.Mesh<T.InstancedBufferGeometry>[];expect(meshes.length).toBeLessThanOrEqual(6);
  const triangles=meshes.reduce((n,m)=>n+m.geometry.index!.count/3*m.geometry.instanceCount,0);expect(triangles).toBeLessThan(12000);fx.dispose();
 });
 it.runIf(paper)('is the same show every time',()=>{const a=new ShowFx(show),b=new ShowFx(show);for(const name of ['aFrom','aSpeed','aPaper','aTurn','aColour'])expect(values(a,'fx-confetti',name)).toEqual(values(b,'fx-confetti',name));expect(values(a,'fx-streaks','aTime')).toEqual(values(b,'fx-streaks','aTime'));a.dispose();b.dispose();});
 it.runIf(paper)('thins with the quality setting without rebuilding anything',()=>{
  const fx=new ShowFx(show),sheet=layer(fx,'fx-confetti')!.geometry,count=()=>sheet.instanceCount,full=count(),buffer=sheet.getAttribute('aFrom');
  fx.setQuality('medium');const medium=count();fx.setQuality('low');const low=count();expect(low).toBeLessThan(medium);expect(medium).toBeLessThan(full);expect(low).toBe(Math.ceil(full*FX_LEVELS.low.confetti));
  expect(layer(fx,'fx-beams')!.material.uniforms.uMist.value).toBe(0);fx.setQuality('high');expect(count()).toBe(full);expect(sheet.getAttribute('aFrom')).toBe(buffer);fx.dispose();
 });
 it.runIf(paper)('gives every shot and cannon paper even on low, and each piece lands before it is needed again',()=>{
  const c=show.confetti!,fx=new ShowFx(show,false,'low'),n=layer(fx,'fx-confetti')!.geometry.instanceCount,when=values(fx,'fx-confetti','aPaper');
  const shots=new Set(Array.from({length:n},(_,i)=>c.shots.findLast(s=>when[i*4]>=s-1e-4)));expect(shots.size).toBe(c.shots.length);
  for(let i=0;i<c.pieces;i++)expect(when[i*4+1]).toBeLessThan(show.loop-1.2);fx.dispose();
 });
 it('keeps its beams, colours and brightness free of flashes',()=>{
  const fx=new ShowFx(show),step=1/60,previous:number[]=[],direction:number[]=[],turns:number[][]=[];
  for(let f=0;f<60*LOOK_SECONDS*2;f++){
   fx.update(f*step,1);const beam=layer(fx,'fx-beams')!.geometry.getAttribute('aBeam').array,tint=layer(fx,'fx-beams')!.geometry.getAttribute('aColour').array;
   for(let i=0;i<show.beams!.length;i++){
    const bright=beam[i*3+1]*(tint[i*3]*.2126+tint[i*3+1]*.7152+tint[i*3+2]*.0722),was=previous[i]??bright;expect(Math.abs(bright-was)).toBeLessThan(.05);
    const d=Math.sign(bright-was);if(d&&d!==(direction[i]??d))(turns[i]??=[]).push(f*step);if(d)direction[i]=d;previous[i]=bright;
   }
  }
  // Three flashes would be six changes of direction inside one second.
  for(const list of turns)for(let k=0;k<(list?.length??0);k++)expect(list.filter(t=>t>=list[k]&&t<list[k]+1).length).toBeLessThan(6);
  expect(BREATH_HZ).toBeLessThan(1);const bursts=spaceShells(show.shells??[]).map(s=>s.at);bursts.forEach((t,i)=>{if(i)expect(t-bursts[i-1]).toBeGreaterThanOrEqual(SHELL_GAP-1e-9);});fx.dispose();
 });
 it('reuses the same buffers every frame',()=>{
  const fx=new ShowFx(show),g=layer(fx,'fx-beams')!.geometry,arrays=['aTo','aColour','aBeam'].map(n=>g.getAttribute(n).array);for(let i=0;i<30;i++)fx.update(i/30,1);
  expect(['aTo','aColour','aBeam'].map(n=>g.getAttribute(n).array)).toEqual(arrays);expect(g.getAttribute('aTo').array).toBe(arrays[0]);expect(arrays[0].every(Number.isFinite)).toBe(true);fx.dispose();
 });
 it('holds a still, spark-free picture for reduced motion',()=>{
  const fx=new ShowFx(show,true);expect(layer(fx,'fx-streaks')).toBeUndefined();fx.update(1,1);const aim=values(fx,'fx-beams','aTo'),beam=values(fx,'fx-beams','aBeam');fx.update(9.3,1);
  expect(values(fx,'fx-beams','aTo')).toEqual(aim);expect(values(fx,'fx-beams','aBeam')).toEqual(beam);expect(layer(fx,'fx-beams')!.material.uniforms.uTime.value).toBe(0);if(paper)expect(layer(fx,'fx-confetti')!.material.uniforms.uCalm.value).toBe(1);fx.dispose();
 });
 it('hides at zero power and lets go of everything on dispose',()=>{
  const scene=new T.Scene(),fx=new ShowFx(show);scene.add(fx.group);fx.update(3,1);expect(fx.group.visible).toBe(true);fx.update(4,0);expect(fx.group.visible).toBe(false);
  const live=new Set<unknown>();fx.group.traverse(o=>{if(o instanceof T.Mesh)for(const r of [o.geometry,o.material]){live.add(r);r.addEventListener('dispose',()=>live.delete(r));}});expect(live.size).toBe(paper?12:8);
  fx.dispose();fx.dispose();expect(live.size).toBe(0);expect(scene.children).toHaveLength(0);
 });
});
it('colours a crowd material through hooks that exist in this Three.js version',()=>{
 const fx=new ShowFx(FIELD_SHOW),m=new T.MeshStandardMaterial();fx.light(m);const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 m.onBeforeCompile(shader as never,undefined as never);expect(shader.vertexShader).toContain('vFxWorld=(modelMatrix*fxWorld).xyz');expect(shader.fragmentShader).toContain('reflectedLight.directDiffuse+=fxStageTint');expect(shader.uniforms).toHaveProperty('fxTint');fx.dispose();
});
