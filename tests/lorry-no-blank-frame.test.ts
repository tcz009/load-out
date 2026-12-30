import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {SceneController} from '../src/render/scene-controller';

/** A canvas as a browser keeps it: setting its size wipes the picture, even to the size it already had. */
function rig(){
 const log={blank:false,draws:0,wipes:0},wipe=()=>{log.blank=true;log.wipes++;};let w=1,h=1,ratio=1;
 const renderer={shadowMap:{enabled:true},getSize:(v:T.Vector2)=>v.set(w,h),getPixelRatio:()=>ratio,
  setPixelRatio:(r:number)=>{ratio=r;wipe();},setSize:(x:number,y:number)=>{w=x;h=y;wipe();},setDrawingBufferSize:(x:number,y:number,r:number)=>{w=x;h=y;ratio=r;wipe();},
  render:()=>{log.blank=false;log.draws++;}};
 const s=Object.assign(Object.create(SceneController.prototype),{renderer,camera:new T.PerspectiveCamera(),scene:new T.Scene(),sunLight:new T.DirectionalLight(),quality:'high',width:1,height:1,dpr:1,applyViewFraming(){},recomputeFitDistance(){},updateCamera(){}}) as SceneController;
 return {s,log};
}
describe('the lorry game never shows an empty frame',()=>{
 it('when the dock changes height after the frame is drawn',()=>{
  const {s,log}=rig();s.resize(540,700,2);s.render();expect(log.blank).toBe(false);
  s.resize(540,734,2);expect(log.blank).toBe(false);
 });
 it('when the layout is asked for again and nothing changed',()=>{
  const {s,log}=rig();s.resize(540,700,2);s.render();const {wipes,draws}=log;
  s.resize(540,700,2);s.setQuality('high',2);expect(log.blank).toBe(false);expect(log.wipes).toBe(wipes);expect(log.draws).toBe(draws);
 });
 it('when Auto quality eases down, and when it comes back',()=>{
  const {s,log}=rig();s.resize(540,700,3);s.render();
  for(const q of ['medium','low','medium','high'] as const){s.setQuality(q,3);expect(log.blank,q).toBe(false);}
 });
 it('and draws nothing before the first real frame',()=>{
  const {s,log}=rig();s.resize(540,700,2);s.setQuality('low',2);expect(log.draws).toBe(0);
 });
});
