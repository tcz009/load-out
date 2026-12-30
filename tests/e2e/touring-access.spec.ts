import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob,solveByHints} from './helpers';
import {DISPATCH_JOBS} from '../../src/game/levels/dispatch-jobs';
import {deliveryBatches} from '../../src/game/dispatch-receiving';
test.use({serviceWorkers:'block'});
test('new touring assets are real showroom models, opened case contents and linked combination ladder',async({page},info)=>{
 test.setTimeout(240000);const loaded=new Set<string>();page.on('response',res=>{if(res.ok()&&res.url().includes('/assets/festival-kit/models/v3-'))loaded.add(new URL(res.url()).pathname.split('/').pop()!);});
 await boot(page);await openWorkshopJob(page,'open-kit-showroom');const root=page.locator('.ks-root'),stage=root.locator('.ks-stage');
 await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
 await expect(root.locator('[data-kind=all]')).toHaveText('All kit 520');
 const select=async(kind:string,id:string)=>{await root.locator('[data-kind="'+kind+'"]').click();await root.locator('input').fill(id);await root.locator('[data-key="'+kind+':'+id+'"]').click();await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});await expect.poll(()=>loaded.has(id+'.glb'),{timeout:60000}).toBe(true);};
 await select('blueprint','v3-light-pixelwash-19');await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
 await select('cargo','v3-light-hybrid-twin-case');await expect(root.locator('.ks-notes')).toContainText('2 × Hybrid beam/profile moving head');
 await root.getByRole('button',{name:'Open case',exact:true}).click();await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});await expect.poll(()=>loaded.has('v3-light-hybrid-twin-case-open.glb')).toBe(true);
 await page.screenshot({path:info.outputPath('twin-fixture-case.png')});
 await select('cargo','v3-engineer-mobile-case');await root.getByRole('button',{name:'Open case',exact:true}).click();await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});await expect.poll(()=>loaded.has('v3-engineer-mobile-case-open.glb')).toBe(true);
 await select('cargo','v3-combination-ladder');await expect(root.locator('.ks-notes')).toContainText('1 × Combination ladder');
 await select('blueprint','v3-heavy-mobile-crane');await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
 await page.screenshot({path:info.outputPath('heavy-crane-showroom.png')});
 await select('reference','v3-heavy-mobile-crane-travel');await expect(root.locator('.ks-detail')).toContainText('not extra stock');
 expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
});
test('touring lighting truck completes actual delivery and receives exact new fixture stock',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 const job=DISPATCH_JOBS.find(j=>j.id==='tour-premium-lighting')!;
 await openWorkshopJob(page,'open-dispatch-picker');await page.locator('[data-action=open-dispatch][data-dispatch=tour-premium-lighting]').click();
 await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=>window.__loadout?.getDebugState().screen==='game',undefined,{timeout:60000});
 await page.locator('#game-canvas').focus();await solveByHints(page);
 await page.screenshot({path:info.outputPath('new-lighting-load.png')});
 await page.locator('#send-btn').click();await expect(page.locator('[data-action=receive-dispatch]')).toBeVisible({timeout:60000});await page.locator('[data-action=receive-dispatch]').click();
 const root=page.locator('.delivery-shift');await expect(root).toHaveAttribute('data-checked','0');
 for(let i=0;i<deliveryBatches(job).length;i++){await root.locator('[data-dr=receive]').click();await expect(root).toHaveAttribute('data-checked',String(i+1));}
 await expect(root).toHaveAttribute('data-ready','true');expect(JSON.parse((await root.getAttribute('data-stock'))!)).toEqual({'v3-light-hybrid-pro':2,'v3-light-pixelwash-19':4,'v3-light-outdoor-longthrow':1,'v3-light-pixelbatten-18':3});
 await root.locator('[data-dr=studio]').click();await expect(page.locator('.tm-root')).toBeVisible({timeout:60000});await page.locator('[data-testid=truss-tab-lighting]').click();await expect(page.locator('[data-testid=truss-part-v3-light-pixelwash-19]')).toContainText('×4');
});
test('new heavy touring GLBs stay on demand in unrelated Blueprint Studio',async({page})=>{
 test.setTimeout(180000);const requests=new Set<string>();page.on('request',r=>{if(r.url().includes('/assets/festival-kit/models/v3-'))requests.add(r.url().split('/').pop()!);});
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.waitForFunction(()=>(window as any).__loadout?.truss?.getDebugState().screen==='hub',undefined,{timeout:60000});
 await page.locator('[data-testid=truss-open-studio]').click();
 await page.waitForFunction(()=>(window as any).__loadout?.truss?.getDebugState().screen==='studio',undefined,{timeout:60000});
 await expect.poll(async()=>page.evaluate(()=>Boolean((window as any).__loadout?.truss?.getDebugState().kitBench?.modelsReady)),{timeout:90000}).toBe(true);
 expect(requests.size).toBe(0);
 expect(await page.evaluate(()=>(window as any).__loadout?.truss?.debugStudioAdd('v3-light-pixelwash-19',[15,0,10],0))).toBe(true);
 await expect.poll(()=>requests.has('v3-light-pixelwash-19.glb'),{timeout:60000}).toBe(true);
 expect(requests.has('v3-heavy-mobile-crane.glb')).toBe(false);
});
