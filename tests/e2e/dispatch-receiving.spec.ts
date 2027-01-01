import {openWorkshopJob} from './helpers';
import {expect,test} from '@playwright/test';
import {boot,solveByHints} from './helpers';
import {DISPATCH_JOBS} from '../../src/game/levels/dispatch-jobs';
test('touring truck → real receiving → exact Blueprint stock survives reload',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 const job=DISPATCH_JOBS.find(x=>x.id==='tour-control')!,checks=18;
 await openWorkshopJob(page,'open-dispatch-picker');await page.locator('[data-action=open-dispatch][data-dispatch=tour-control]').click();
 await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=> (window as any).__loadout.getDebugState().screen==='game',undefined,{timeout:60000});
 await page.locator('#game-canvas').focus();await solveByHints(page);await page.screenshot({path:info.outputPath('touring-truck.png')});
 await page.locator('#send-btn').click();await expect(page.locator('[data-action=receive-dispatch]')).toBeVisible({timeout:60000});await page.locator('[data-action=receive-dispatch]').click();
 let root=page.locator('.delivery-shift');await expect(root).toBeVisible();await expect(root).toHaveAttribute('data-checked','0');
 await root.locator('[data-dr=receive]').click();await expect(root).toHaveAttribute('data-checked','1');
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90_000});await page.locator('[data-action=resume-delivery]').click();root=page.locator('.delivery-shift');await expect(root).toHaveAttribute('data-checked','1',{timeout:60000});
 for(let i=1;i<checks;i++){if(i===2){await expect(root.locator('[data-dr=receive]')).toBeVisible();await page.screenshot({path:info.outputPath('venue-receiving.png')});}await root.locator('[data-dr=receive]').click();await expect(root).toHaveAttribute('data-checked',String(i+1));}
 await expect(root).toHaveAttribute('data-ready','true');const stock=JSON.parse((await root.getAttribute('data-stock'))!);expect(Object.values(stock).reduce((a:any,b:any)=>a+b,0)).toBe(17);expect(stock['foh-lighting-desk']).toBe(1);expect(stock['control-power-amplifier']).toBe(1);expect(stock['touring_rack']).toBeUndefined();
 await root.locator('[data-dr=studio]').click();await expect(page.locator('.tm-root')).toBeVisible({timeout:60000});
 await expect(page.locator('[data-testid=truss-tab-box]')).toHaveCount(0);
 await expect(page.locator('[data-testid=truss-tab-control]')).toBeEnabled();
 await page.locator('[data-testid=truss-tab-control]').click();await expect(page.locator('[data-testid=truss-part-control-power-amplifier]')).toContainText('×1');
 expect(await page.locator('[data-testid=truss-part-control-power-amplifier] .tm-part-name').evaluate(e=>e.getBoundingClientRect().width)).toBeGreaterThan(37);
 await page.screenshot({path:info.outputPath('delivered-stock-blueprint.png')});
 const placed=await page.evaluate(()=>{const studio=(window as any).__loadout.truss;return [studio.debugStudioAdd('control-power-amplifier',[15,0,10],0),studio.debugStudioAdd('control-power-amplifier',[17,0,10],0),studio.debugStudioAdd('foh-sound-desk',[15,0,13],0)];});
 expect(placed).toEqual([true,false,true]);
 await expect(page.locator('[data-testid=truss-part-control-power-amplifier]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('delivered-blueprint-placed.png')});

 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
