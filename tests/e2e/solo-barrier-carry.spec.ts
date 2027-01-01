import {expect,test} from '@playwright/test';
import {clipTheFence,walkTheLine,openWorkshopJob} from './helpers';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
test('Met and Heras solo hands carry the middle, feet alone, and get-out returns in the same way',async({page},info)=>{
 // Both CI attempts were still completing different Heras reverse pieces
 // when the six-minute *total* budget expired (8 and 9 pieces remaining).
 // Allow headroom for the whole normal-motion setup and get-out on software
 // WebGL; each carry still has its existing strict 45-second deadline.
 test.setTimeout(1000000);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(({key,ids})=>localStorage.setItem(key,JSON.stringify(ids)),{key:BARRIER_PROGRESS_KEY,ids:['met','met-2','heras','heras-2']});
 await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),s=hub.locator('.bc-shift');
 const capture=async(kind:string,label:string)=>{await page.waitForFunction(({kind})=>{const el=document.querySelector<HTMLElement>('.bc-shift');return el?.dataset.soloKit===kind&&el.dataset.soloGripActive==='true'&&el.dataset.crewAction==='Carry piece'&&Number(el.dataset.crewTravel)>15&&Number(el.dataset.crewTravel)<92;},{kind},{timeout:45000});await expect(s).toHaveAttribute('data-crew-count','1');await expect(s).toHaveAttribute('data-crew-in-frame','1');expect(Number(await s.getAttribute('data-solo-grip-max-error'))).toBeLessThan(.06);expect(Number(await s.getAttribute('data-solo-min-body-clearance'))).toBeGreaterThan(.30);await page.screenshot({path:info.outputPath(label+'.png')});};
 const check=async()=>{expect(Number(await s.getAttribute('data-solo-grip-samples'))).toBeGreaterThan(0);expect(Number(await s.getAttribute('data-solo-grip-max-error'))).toBeLessThan(.06);expect(Number(await s.getAttribute('data-solo-min-body-clearance'))).toBeGreaterThan(.30);expect(Number(await s.getAttribute('data-pedestrian-violations'))).toBe(0);};
 for(const family of ['met','heras']){
  // Full normal-motion first-level setup includes actual Heras panels after the feet.
  await hub.locator('[data-job="'+family+'"]').click();await expect(s).toHaveAttribute('data-crew-count','1',{timeout:60000});await s.locator('[data-bc=camera]').click();
  const count=family==='met'?4:5;
  for(let i=0;i<count;i++){await s.locator('[data-bc=pick]').click();await s.locator('[data-bc=fit]').click();
   if(i===0||family==='heras'&&i===3){const kind=family==='met'?'met':i===0?'foot':'heras';await capture(kind,kind+'-solo-build');}
   await expect(s).toHaveAttribute('data-placed',String(i+1),{timeout:45000});await check();
  }
  if(family==='heras'){await page.emulateMedia({reducedMotion:'reduce'});await clipTheFence(s,1);}
  await expect(s).toHaveAttribute('data-phase','open');await s.locator('[data-bc=exit]').click();
  // Stadium drawing and all strike actions remain normal UI; reduced motion
  // only during the bulk get-in, then restore normal before real get-out.
  await page.emulateMedia({reducedMotion:'reduce'});await hub.locator('[data-job="'+family+'-3"]').click();const total=family==='met'?7:11;
  await expect(s).toHaveAttribute('data-crew-count','1');
  for(let i=0;i<total;i++){await s.locator('[data-bc=pick]').click();await s.locator('[data-bay=build]').click();if(await s.getAttribute('data-plan-orientation')==='cross'&&await s.locator('[data-challenge=turn]').count())await s.locator('[data-challenge=turn]').click();await s.locator('[data-bc=fit]').click();await expect(s).toHaveAttribute('data-placed',String(i+1),{timeout:45000});await check();}
  if(family==='heras')await clipTheFence(s,4);await walkTheLine(s);await s.locator('[data-bc=pick]').click();if(family==='heras'){await s.locator('[data-bc=pick]').click();await expect(s).toHaveAttribute('data-clips','0',{timeout:60000});}await page.emulateMedia({reducedMotion:'no-preference'});await s.locator('[data-bc=camera]').click();
  for(let i=total-1;i>=0;i--){const kind=family==='met'?'met':i>=6?'heras':'foot';await s.locator('[data-bc=pick]').click();if(i===total-1||family==='heras'&&i===5)await capture(kind,kind+'-solo-return');await expect(s).toHaveAttribute('data-placed',String(i),{timeout:45000});await check();}
  await expect(s).toHaveAttribute('data-phase','complete');await s.locator('[data-bc=exit]').click();
 }
});
