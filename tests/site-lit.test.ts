import {readFileSync,readdirSync} from 'node:fs';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
vi.mock('../src/site-service/event-yard-wear',()=>({yardSkyTarget:()=>({texture:new T.Texture(),dispose(){}})}));
vi.mock('../src/render/day-look/job-look',()=>({lookReady:async()=>{},makeDayLook:()=>null}));
import {pavedColour} from '../src/render/day-look/day-look';
import {siteLit,type Lit} from '../src/render/day-look/site-lit';
const pen=():unknown=>new Proxy({},{get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'||k==='createImageData'?(..._a:unknown[])=>({data:new Uint8ClampedArray(4*256*256)}):()=>{},set:()=>true});
beforeAll(()=>{vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:pen})});});
/** A job's renderer, scene and lights, as they are before anybody lights them for it. */
function job(where:'outdoors'|'hall'|'stadium',o?:Lit){
 const drawn:{scene:unknown;tone:number;power:number}[]=[],sun=new T.DirectionalLight(0xffffff,2),fill=new T.HemisphereLight(0xffffff,0x444444,1),scene=new T.Scene(),camera=new T.PerspectiveCamera();
 const r={domElement:{dataset:{} as Record<string,string>},shadowMap:{enabled:false,type:T.BasicShadowMap as T.ShadowMapType,autoUpdate:true,needsUpdate:false},info:{autoReset:true,reset(){},render:{calls:0}},autoClear:true,toneMapping:T.LinearToneMapping as T.ToneMapping,toneMappingExposure:.7,getRenderTarget:()=>null,dispose(){},render(s:unknown){drawn.push({scene:s,tone:this.toneMapping,power:sun.intensity});}};
 sun.position.set(-9,12,4);camera.position.set(0,8,20);camera.lookAt(0,0,0);scene.add(sun,fill);siteLit(r as unknown as T.WebGLRenderer,where,o);return {r,drawn,sun,fill,scene,camera,draw:(s:T.Scene=scene)=>r.render.call(r,s,...([camera] as unknown as []))};
}
it('keeps a marked bay apart from the yard it is painted in',()=>{
 const sum=(c:T.Color)=>c.r+c.g+c.b,yard=new T.Color('#c8c8c0'),light=sum(yard),paved=pavedColour(yard,light),card=pavedColour(new T.Color('#a89c62'),light,true),stock=pavedColour(new T.Color('#8d989a'),light,true);
 expect(paved.r).toBeCloseTo(paved.b,5);for(const bay of [card,stock])expect(sum(bay)).toBeLessThan(sum(paved)*.65);expect(card.r/card.b).toBeGreaterThan(2);
});
describe('the shared light over a job that has its own',()=>{
 it('hands the renderer back as the job had it after every picture, for whatever else is drawn with it',()=>{
  const j=job('outdoors');j.draw();expect(j.drawn.length).toBeGreaterThan(0);expect(j.drawn.at(-1)!.tone).not.toBe(T.LinearToneMapping);
  expect([j.r.toneMapping,j.r.toneMappingExposure,j.r.shadowMap.type,j.r.shadowMap.enabled]).toEqual([T.LinearToneMapping,.7,T.BasicShadowMap,false]);
 });
 it('leaves a scene alone that is not the one the job named, as with the tea at the end of a tour day',()=>{
  const j=job('outdoors',{only:s=>s===j.scene}),tea=new T.Scene(),low=new T.DirectionalLight(0xff9a50,3);tea.add(low);j.draw(tea);
  expect(j.drawn).toEqual([{scene:tea,tone:T.LinearToneMapping,power:2}]);expect([low.intensity,low.color.getHex(),tea.fog,tea.environment,tea.background]).toEqual([3,0xff9a50,null,null,null]);
 });
 it('gets darker as the job goes on into the night, and comes back',()=>{
  let hour=0;const j=job('outdoors',{hour:()=>hour}),at=(h:number)=>{hour=h;j.draw();return j.sun.intensity;},day=at(0);expect(at(1)).toBeLessThan(day*.6);expect(at(0)).toBeCloseTo(day,5);
 });
 it('brings a big pale floor down to concrete and plain green down to grass, and leaves small things and dark floors alone',()=>{
  const j=job('outdoors'),add=(color:string,w:number)=>{const m=new T.Mesh(new T.BoxGeometry(w,.1,w),new T.MeshStandardMaterial({color}));j.scene.add(m);m.updateMatrixWorld();return {m,was:m.material};},shade=(m:T.Mesh)=>{const c=(m.material as T.MeshStandardMaterial).color;return c.r*.2126+c.g*.7152+c.b*.0722;};
  const grass=add('#91a57a',30),slab=add('#c7cfcb',12),box=add('#c7cfcb',2),dark=add('#444444',30);j.draw();expect(shade(slab.m)).toBeCloseTo(.25,2);expect(shade(grass.m)).toBeCloseTo(.2,2);expect([box.m.material,dark.m.material]).toEqual([box.was,dark.was]);
  j.r.domElement.dataset.quality='low';j.draw();expect([grass.m.material,slab.m.material]).toEqual([grass.was,slab.was]);
 });
 it('waits for lights that come later, and gives a phone that cannot keep up the job as it was',()=>{
  const j=job('outdoors');j.scene.remove(j.sun);j.draw();expect(j.drawn.at(-1)!.tone).toBe(T.LinearToneMapping);j.scene.add(j.sun);j.draw();expect(j.drawn.at(-1)!.tone).not.toBe(T.LinearToneMapping);
  j.r.domElement.dataset.quality='low';j.draw();expect(j.sun.castShadow).toBe(false);
 });
});
it('goes from sunset to night through blue, never through brown',()=>{
 let at=0;const j=job('outdoors',{hour:()=>at});
 for(at=.72;at<=1;at+=.04){j.draw(j.scene);const c=j.scene.background as T.Color;expect(c.b,'at '+at.toFixed(2)).toBeGreaterThan(c.r);}
});
it('is told the hour by every job outdoors that gets dark, or its night show is played in broad daylight',()=>{
 const files=(readdirSync('src',{recursive:true}) as string[]).filter(f=>f.endsWith('.ts')&&!/(^|\/)\._/.test(f)&&!f.includes('day-look')),silent:string[]=[];let seen=0;
 for(const f of files){const t=readFileSync(`src/${f}`,'utf8'),call=t.split('\n').find(l=>/siteLit\(this\.renderer,\s*(?!'hall')/.test(l));if(!call)continue;seen++;
  if(!/siteLit\([^;]*hour:/.test(call)&&/\b(night|evening|dusk|floodlit)\b/i.test(t.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'').replace(/siteLit\([^;]*;/,'')))silent.push(f);}
 expect(seen).toBeGreaterThan(20);expect(silent).toEqual([]);
});
