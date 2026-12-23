import { expect,test } from '@playwright/test';
import { boot, openWorkshopJob, solveByHints } from './helpers';

test.use({serviceWorkers:'block'});
test('Forklift briefing and garage re-entry stay playable without any Gaffer popup',async({page},info)=>{
 test.setTimeout(120000);
 const oldMedia:string[]=[];
 page.on('request',r=>{if(r.url().includes('/characters/cinematics/')||r.url().includes('/jim-reactions/'))oldMedia.push(r.url());});
 await boot(page);await page.locator('[data-action="nav-settings"]').click();await page.locator('[data-action="set-quality"][data-quality="low"]').click();
 await openWorkshopJob(page,'open-forklift-frenzy');
 for(let i=0;i<2;i++){
  await page.locator('.ff-level[data-index="0"]').click();
  await expect(page.locator('.ff-root')).toHaveAttribute('data-mode','play');
  await page.waitForTimeout(850);
  await expect(page.locator('[data-testid="gaffer-cinematic"],.jim-reaction,.gc-panel,.ff-gaffer-mark')).toHaveCount(0);
  await expect(page.locator('#ff-caption')).toHaveCount(1);
  const before=await page.evaluate(()=>(window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w');
  await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.fork.x),{timeout:10000}).not.toBe(before);
  await page.keyboard.up('w');
  await page.screenshot({path:info.outputPath('forklift-'+i+'.png')});
  await page.locator('[data-ff=hub]').click();
 }
 expect(oldMedia).toEqual([]);
});
test('Strap & Send retains the in-world Jim, plays normal result flow and never opens a video panel',async({page},info)=>{
 test.setTimeout(180000);
 const oldMedia:string[]=[];
 page.on('request',r=>{if(r.url().includes('/characters/cinematics/')||r.url().includes('/jim-reactions/'))oldMedia.push(r.url());});
 await boot(page);await page.locator('[data-action="nav-settings"]').click();await page.locator('[data-action="set-quality"][data-quality="low"]').click();
 await page.evaluate(()=>(window as any).__loadout.debugSetProgress(1));
 await page.locator('[data-action="nav-home"]').click();await page.locator('[data-action="open-next"]').click();await page.locator('[data-action="confirm-start"]').click();
 await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 expect(await page.evaluate(()=>(window as any).__loadout.scene.gafferRig.root.parent.visible)).toBe(true);
 await page.evaluate(()=>{(window as any).__popupSeen=false;new MutationObserver(()=>{if(document.querySelector('.gc-layer,.jim-reaction,.gc-panel'))(window as any).__popupSeen=true;}).observe(document.body,{subtree:true,childList:true});});
 await solveByHints(page);await page.locator('[data-action="send"]').click();
 await page.screenshot({path:info.outputPath('send-no-popup.png')});
 await expect(page.locator('.result-modal')).toBeVisible({timeout:15000});
 expect(await page.evaluate(()=>(window as any).__popupSeen)).toBe(false);
 await expect(page.locator('.gc-layer,.jim-reaction,.gc-panel')).toHaveCount(0);
 expect(oldMedia).toEqual([]);
});
