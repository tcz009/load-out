import {expect,test} from '@playwright/test';
test.use({serviceWorkers:'block'});
test('recover once from transient WebGL startup loss without clearing game save',async({page})=>{
 test.setTimeout(60000);
 await page.addInitScript(()=>{
  sessionStorage.setItem('test-gl-loads',String(Number(sessionStorage.getItem('test-gl-loads')||0)+1));
  if(!sessionStorage.getItem('test-gl-failed')){
   sessionStorage.setItem('test-gl-failed','yes');
   localStorage.setItem('test-preserve-save','yes');
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
    if(/^webgl/i.test(type))throw new Error('WebGL transient context lost');
    return Reflect.apply(original,this,[type,...args]);
   } as typeof original;
  }
 });
 await page.goto('/');
 await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:45000});
 await expect(page.locator('#screen-home')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('test-preserve-save'))).toBe('yes');
 expect(await page.evaluate(()=>sessionStorage.getItem('loadout.gl-start-retry.v1'))).toBeNull();
 expect(await page.evaluate(()=>Number(sessionStorage.getItem('test-gl-loads')))).toBeGreaterThanOrEqual(2);
});
