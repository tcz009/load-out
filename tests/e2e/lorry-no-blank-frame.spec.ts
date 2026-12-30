import {expect,test} from '@playwright/test';
import {applyPlacementHint,debugState,startFirstLevel} from './helpers';

/** Setting a canvas's size wipes it. If nothing draws after that in the same frame, the player sees empty sky. */
test('no frame of the lorry game is shown wiped, through a whole load, a quality step each way and a turn of the phone',async({page})=>{
 test.setTimeout(240_000);
 await page.addInitScript(()=>{
  const w=window as unknown as {__blank:{on:boolean;frames:number;shown:number}},log=w.__blank={on:false,frames:0,shown:0};let wiped=false,canvas:HTMLCanvasElement|null=null;
  for(const side of ['width','height'] as const){const p=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,side)!;
   Object.defineProperty(HTMLCanvasElement.prototype,side,{...p,set(this:HTMLCanvasElement,v:number){p.set!.call(this,v);canvas??=document.querySelector('#canvas-wrap canvas');if(this===canvas)wiped=true;}});}
  const draw=WebGL2RenderingContext.prototype.drawElements;WebGL2RenderingContext.prototype.drawElements=function(...a){if(this.canvas===canvas)wiped=false;return draw.apply(this,a);};
  // A message sent from a frame arrives once that frame is finished.
  const after=new MessageChannel();after.port1.onmessage=()=>{if(log.on){log.frames++;if(wiped)log.shown++;}};
  const tick=()=>{after.port2.postMessage(0);requestAnimationFrame(tick);};requestAnimationFrame(tick);
 });
 const shape=page.viewportSize()!;await startFirstLevel(page);await page.evaluate(()=>{(window as any).__blank.on=true;});
 // One real step of Auto quality, taken where the game takes it: at the end of a drawn frame.
 const step=(by:number)=>page.evaluate(async by=>{const q=(window as any).__loadout.adaptiveQuality,was=q.sample.bind(q),from=q.level;await new Promise<void>(done=>{q.sample=()=>{q.sample=was;q.levelIndexValue+=by;setTimeout(done,150);return {};};});return [from,q.level,(window as any).__loadout.scene.currentQuality];},by);
 const seen=async(what:string)=>{const b=await page.evaluate(()=>{const b=(window as any).__blank,was={frames:b.frames,shown:b.shown};b.frames=b.shown=0;return was;});console.log(what,JSON.stringify(b));expect.soft(b.shown,`${what}: ${b.shown} of ${b.frames} frames were shown empty`).toBe(0);return b.frames as number;};
 let frames=0;
 for(let i=0;i<40&&!(await debugState(page)).play.send.ok;i++){await applyPlacementHint(page);await page.waitForTimeout(80);await page.keyboard.press('Enter');await page.waitForTimeout(80);}
 expect((await debugState(page)).play.send.ok).toBe(true);await page.waitForTimeout(500);frames+=await seen('loading');
 const down=await step(-1);expect(down[1]).not.toBe(down[0]);expect(down[2]).toBe(down[1]);frames+=await seen('Auto quality down');
 const up=await step(1);expect(up[1]).toBe(down[0]);expect(up[2]).toBe(up[1]);frames+=await seen('Auto quality up');
 await page.setViewportSize({width:shape.height,height:shape.width});await page.waitForTimeout(600);frames+=await seen('phone turned sideways');
 await page.setViewportSize(shape);await page.waitForTimeout(600);frames+=await seen('phone turned back');
 expect(frames).toBeGreaterThan(20);
});
