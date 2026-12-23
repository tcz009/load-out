import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob,solveByHints} from './helpers';
test.use({serviceWorkers:'block'});
const root='[data-testid="gaffer-cinematic"]';
test('Forklift briefing is one full-frame original clip, no timer cost, and replays at a fresh entry',async({page},info)=>{
 test.setTimeout(180000);
 const old:string[]=[];page.on('request',r=>{if(r.url().includes('/characters/cinematics/')||r.url().includes('/jim-reactions/'))old.push(r.url());});
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();await openWorkshopJob(page,'open-forklift-frenzy');
 for(let i=0;i<2;i++){
  await page.locator('.ff-level[data-index="0"]').click();
  const clip=page.locator(root+'[data-state=playing]');await expect(clip).toBeVisible({timeout:20000});
  await expect(clip).toHaveAttribute('data-clip','jim_original_brief');
  await expect(clip).toHaveAttribute('data-medium','video');
  expect(await clip.evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,vw:innerWidth,vh:innerHeight,video:e.querySelector('video')!.videoWidth,oldPanel:!!e.querySelector('.gc-panel')}))).toEqual({width:390,height:844,vw:390,vh:844,video:720,oldPanel:false});
  await page.screenshot({path:info.outputPath('forklift-original-'+i+'.png')});
  await clip.locator('[data-testid=gaffer-cinematic-skip]').click();
  await expect(page.locator(root)).toHaveCount(0);
  const before=await page.evaluate(()=>(window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w');await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.fork.x),{timeout:10000}).not.toBe(before);await page.keyboard.up('w');
  await page.locator('[data-ff=hub]').click();
 }
 expect(old).toEqual([]);
});
test('Strap & Send uses a single original full-frame approval and then returns to the existing truck result',async({page},info)=>{
 test.setTimeout(180000);
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();
 await page.evaluate(()=>(window as any).__loadout.debugSetProgress(1));await page.locator('[data-action=nav-home]').click();await page.locator('[data-action=open-next]').click();await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 expect(await page.evaluate(()=>(window as any).__loadout.scene.gafferRig.root.parent.visible)).toBe(true);
 await solveByHints(page);await page.locator('[data-action=send]').click();
 const clip=page.locator(root+'[data-state=playing]');await expect(clip).toBeVisible({timeout:20000});await expect(clip).toHaveAttribute('data-clip','jim_original_send');await expect(clip).toHaveCount(1);
 await expect(page.locator('.gc-panel,.jim-reaction,.result-modal')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('send-fullframe.png')});
 await expect(page.locator(root)).toHaveCount(0,{timeout:15000});await expect(page.locator('.result-modal')).toBeVisible({timeout:15000});
});
