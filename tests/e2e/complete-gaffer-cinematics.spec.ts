import {errors,expect,test} from '@playwright/test';
import {boot,openWorkshopJob,solveByHints} from './helpers';
test.use({serviceWorkers:'block'});
const root='[data-testid="gaffer-cinematic"]';
test('Forklift briefing is one compact original clip, drives without obstruction, and replays at fresh entry',async({page},info)=>{
 test.setTimeout(180000);
 const old:string[]=[];page.on('request',r=>{if(r.url().includes('/characters/cinematics/')||r.url().includes('/jim-reactions/'))old.push(r.url());});
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();await openWorkshopJob(page,'open-forklift-frenzy');
 for(let i=0;i<2;i++){
  await page.locator('.ff-level[data-index="0"]').click();
  const clip=page.locator(root+'[data-state=playing]');await expect(clip).toBeVisible({timeout:20000});
  await expect(clip).toHaveAttribute('data-clip','jim_original_brief');
  await expect(clip).toHaveAttribute('data-medium','video');
  expect(await clip.evaluate(e=>{const b=e.getBoundingClientRect(),v=e.querySelector('video')!;return {insideRadio:e.parentElement?.id==='gaffer-subtitle',compact:b.height<=64,portrait:v.getBoundingClientRect().width<=54,decoded:v.videoWidth===720,notModal:e.getAttribute('aria-modal')===null,oldPanel:!!e.querySelector('.gc-panel')};})).toEqual({insideRadio:true,compact:true,portrait:true,decoded:true,notModal:true,oldPanel:false});
  await expect(page.locator('.ff-canvas')).toBeVisible();
  await page.screenshot({path:info.outputPath('forklift-original-'+i+'.png')});
  const before=await page.evaluate(()=>(window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w');await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.fork.x),{timeout:10000}).not.toBe(before);await page.keyboard.up('w');
  // The genuine clip may finish between the visibility probe and a pointer
  // click, especially while screenshots and driving run on the CI renderer.
  // Attempt the real Skip control while available, but never let Playwright
  // retry an expired clip for the remainder of the 180-second test timeout.
  if(await clip.isVisible()){
   try{await clip.locator('[data-testid=gaffer-cinematic-skip]').click({timeout:2000});}
   catch(error){
    // Natural expiry is the only acceptable alternative. If the compact
    // clip still exists, preserve the click failure (e.g. an obstructed Skip).
    if(!(error instanceof errors.TimeoutError)||await page.locator(root).count()!==0)throw error;
   }
  }
  await expect(page.locator(root)).toHaveCount(0,{timeout:15000});
  await page.locator('[data-ff=hub]').click();
 }
 expect(old).toEqual([]);
});
test('Strap & Send uses one small approval in the existing comms slot without hiding the truck',async({page},info)=>{
 test.setTimeout(180000);
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();
 await page.evaluate(()=>(window as any).__loadout.debugSetProgress(1));await page.locator('[data-action=nav-home]').click();await page.locator('[data-action=open-next]').click();await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 expect(await page.evaluate(()=>(window as any).__loadout.scene.gafferRig.root.parent.visible)).toBe(true);
 await solveByHints(page);
 // Observe the real painted compact video before it expires even on a slow CI
 // renderer. The snapshot is taken in the page on the 'playing' transition.
 await page.evaluate(()=>{(window as any).__sendClipProof=null;const observer=new MutationObserver(()=>{
  const el=document.querySelector('[data-testid=gaffer-cinematic][data-state=playing]');if(!el)return;
  const video=el.querySelector('video')!;const canvas=document.getElementById('game-canvas')!;const b=canvas.getBoundingClientRect();
  (window as any).__sendClipProof={parent:el.parentElement?.id,videoWidth:video.getBoundingClientRect().width,modal:el.getAttribute('aria-modal'),clip:el.getAttribute('data-clip'),canvasVisible:b.width>0&&b.height>0,duplicate:!!document.querySelector('.gc-panel,.jim-reaction,.result-modal')};observer.disconnect();
 });observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});});
 await page.locator('[data-action=send]').click();
 await expect.poll(()=>page.evaluate(()=>(window as any).__sendClipProof),{timeout:20000}).toMatchObject({parent:'gaffer-slot',videoWidth:54,modal:null,clip:'jim_original_send',canvasVisible:true,duplicate:false});
 if(await page.locator(root).isVisible())await page.screenshot({path:info.outputPath('send-compact.png')});
 await expect(page.locator(root)).toHaveCount(0,{timeout:15000});await expect(page.locator('.result-modal')).toBeVisible({timeout:15000});
});
