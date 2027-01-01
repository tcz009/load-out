import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {BAR,BankBars,PLACES,ROWS,SWELL,barLight} from '../src/nye/bank-bars';
import {ColourWave,WAVE} from '../src/render/colour-wave';
import {flashArea} from './flash-area';
import {EYE_RADIUS,WHEEL_REST,wheelPlace} from '../src/nye/nye-finale';
import {ALL_TASKS,GROUND} from '../src/nye/riverside-plan';
const lum=(c:T.Color)=>.2126*c.r+.7152*c.g+.0722*c.b;
describe('the rows of light bars',()=>{
 it('stands outside the railings, clear of every mark, with an even gap and the Wheel in the middle',()=>{
  for(const p of PLACES){const inner=Math.abs(p.z-(p.out>0?GROUND.edge:GROUND.far));expect(inner).toBeLessThan(.5);if(p.out>0)expect(p.z-BAR.depth/2).toBeGreaterThan(4.09);for(const t of ALL_TASKS)expect(Math.abs(t.z-p.z)).toBeGreaterThan(1);}
  for(const r of ROWS)expect((r.to-r.from)/(r.count-1)).toBeGreaterThan(BAR.width*1.5);expect(Math.min(...PLACES.map(p=>Math.abs(p.x)))).toBeGreaterThan(8);
 });
 it('runs along one row, through the Wheel and along the other',()=>{
  const peak=(along:number)=>{let best=0,at=0;for(let t=0;t<1/SWELL.each;t+=.001){const k=barLight(t+along*SWELL.lead/SWELL.each,along,0,false,new T.Color());if(k>best){best=k;at=t+along*SWELL.lead/SWELL.each;}}return at;};
  const order=[0,.33,.5,.67,1].map(peak);for(let i=1;i<order.length;i++)expect(order[i]).toBeGreaterThan(order[i-1]);
 });
 it('has pink and cyan side by side, and they change places with the next swell',()=>{
  const at=(turns:number,odd:number)=>{const c=new T.Color();barLight(turns,0,odd,false,c);return c;},pink=(c:T.Color)=>c.r>c.g;
  expect(pink(at(.25,0))).not.toBe(pink(at(.25,1)));expect(pink(at(.25,0))).not.toBe(pink(at(.75,0)));const white=at(3.75,0);expect(Math.min(white.r,white.g,white.b)).toBeGreaterThan(.6);
 });
 it.each([[1,false],[WAVE.speed,false],[1,true]])('never flashes at speed %s, calm %s, not even strong red',(speed,calm)=>{
  const wave=new ColourWave({speed,calm}),bars=new BankBars(wave,0),film:number[]=[],toByte=(v:number)=>Math.round(255*Math.min(1,v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)),was=PLACES.map(()=>0);let step=0,low=9,high=0;
  for(let i=0;i<60*26;i++){wave.step(1/60,1);bars.step(1/60,1);bars.uniforms.barTint.value.forEach((c,k)=>{film.push(toByte(c.r),toByte(c.g),toByte(c.b));const l=lum(c);if(i)step=Math.max(step,Math.abs(l-was[k]));was[k]=l;if(i>240&&k===0){low=Math.min(low,l);high=Math.max(high,l);}});}
  expect(flashArea(new Uint8Array(film),PLACES.length)).toEqual({light:0,red:0});expect(step).toBeLessThan(calm?.01:.05);expect(low).toBeGreaterThan(.04);if(calm)expect(high/low).toBeLessThan(3);bars.dispose();
 });
 it.each([[1,false],[WAVE.speed,false],[1,true]])('the Wheel never flashes as the swell goes through it, at speed %s, calm %s',(speed,calm)=>{
  const wave=new ColourWave({speed,calm}),bars=new BankBars(wave,0),film:number[]=[],c=new T.Color(),toByte=(v:number)=>Math.round(255*Math.min(1,v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
  for(let i=0;i<60*26;i++){wave.step(1/60,1);bars.step(1/60,1);for(let k=0;k<32;k++){wave.mix(WHEEL_REST,...wheelPlace(k/32),c);bars.wheel(EYE_RADIUS*Math.sin(k/16*Math.PI),c);film.push(toByte(c.r),toByte(c.g),toByte(c.b));}}
  expect(flashArea(new Uint8Array(film),32)).toEqual({light:0,red:0});bars.dispose();
 });
 it('keeps time with the wave across the end of its count',()=>{const w=new ColourWave({calm:false}),c=new T.Color(),d=new T.Color();for(let i=0;i<60*24+7;i++)w.step(1/60,1);expect(w.clock).toBeLessThan(4);barLight(w.clock,.4,1,false,c);barLight(w.clock+4,.4,1,false,d);expect(c.r).toBeCloseTo(d.r,6);});
});
