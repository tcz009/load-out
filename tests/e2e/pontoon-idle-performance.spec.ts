import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';

test('Pontoon normal motion does not continuously draw while idle, but draws after a move',async({page})=>{
 test.setTimeout(90000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(()=>{
  const sample={frames:new Set<number>(),collect:false};(window as any).__pontoonIdleSample=sample;
  let stamp=0;const native=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>native(t=>{stamp=t;cb(t);});
  for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype].filter(Boolean)){
   for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const p=proto as any,original=p[method];if(typeof original!=='function')continue;
    p[method]=function(...args:unknown[]){if(sample.collect&&this.canvas instanceof HTMLCanvasElement&&this.canvas.closest('.pontoon-view'))sample.frames.add(stamp);return original.apply(this,args);};
   }
  }
 });
 await boot(page);await openWorkshopJob(page,'open-pontoon-crew');
 const job=page.getByTestId('pontoon-job'),view=job.locator('.pontoon-view');
 await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});
 await expect(view).toHaveAttribute('data-vehicle','glb',{timeout:30000});
 await expect(view).toHaveAttribute('data-rendered-phase','unload');
 await page.waitForTimeout(1500);
 await page.evaluate(()=>{const s=(window as any).__pontoonIdleSample;s.frames.clear();s.collect=true;});
 await page.waitForTimeout(1800);
 const idle=await page.evaluate(()=>{const s=(window as any).__pontoonIdleSample;s.collect=false;return s.frames.size;});
 // Allow an incidental resize/model redraw, not repeated water-only rendering.
 expect(idle).toBeLessThanOrEqual(2);
 await page.evaluate(()=>{const s=(window as any).__pontoonIdleSample;s.frames.clear();s.collect=true;});
 await job.locator('[data-pontoon-action="unload"]').click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__pontoonIdleSample.frames.size)).toBeGreaterThan(0);
 await job.locator('[data-pontoon-action="exit"]').click();
 await expect(job).not.toBeVisible();
});
