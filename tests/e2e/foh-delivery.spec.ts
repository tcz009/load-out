import {expect,test,type Page,type Locator} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';

async function nudge(page:Page,key:string,n:number){for(let i=0;i<n;i++)await page.keyboard.press(key);}
const read=async(job:Locator)=>(await job.getAttribute('data-pose'))!.split(',').map(Number);
test('Two-storey FOH: deliver sound and lighting to the upper deck, check handover and persist completion',async({page},info)=>{
  test.setTimeout(150000);await page.emulateMedia({reducedMotion:'reduce'});
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await boot(page);await openWorkshopJob(page,'open-telehandler');
  const job=page.locator('.tele-job');await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});
  await job.locator('[data-tel-scenario]').selectOption('TH005');
  await expect(job).toHaveAttribute('data-delivered','0');await expect(job.locator('[data-tel-manifest]')).toContainText('Sound desk case');
  await job.locator('[data-tel-view]').selectOption('side');
  for(let i=0;i<2;i++){
    const start=(await read(job))[0];await nudge(page,'w',Math.round((-.55-start)/.205));
    await job.getByRole('button',{name:'Pick up pallet'}).click();await expect(job).toHaveAttribute('data-phase','carry');
    await nudge(page,'w',18);await nudge(page,'r',25);await nudge(page,'e',24);await nudge(page,'f',8);
    if(i===0)await page.screenshot({path:info.outputPath('foh-first-delivery-upper-deck.png')});
    await job.getByRole('button',{name:'Set down pallet'}).click();await expect(job).toHaveAttribute('data-phase','retract');await expect(job).toHaveAttribute('data-delivered',String(i+1));
    await nudge(page,'q',26);await expect(job).toHaveAttribute('data-phase','return');
    await nudge(page,'f',20);const current=(await read(job))[0];await nudge(page,'s',Math.round((current+3.9)/.205));
    await expect(job).toHaveAttribute('data-phase',i===0?'collect':'complete');
  }
  await expect(job.locator('[data-tel-manifest]')).toContainText('✓ Sound desk case  |  ✓ Lighting desk case');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.telehandler.shifts.v1')||'{}'));
  expect(saved.TH005.completions).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  // Switch to the yard view for the result and retain the real upper-deck shot above.
  await job.locator('[data-tel-view]').selectOption('yard');await page.waitForTimeout(400);await page.screenshot({path:info.outputPath('foh-both-delivered-returned.png')});
  await page.setViewportSize({width:1150,height:800});await job.locator('[data-tel-view]').selectOption('side');await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('foh-desktop-complete.png')});
  await job.getByRole('button',{name:'Back to Home'}).click();await expect(job).toHaveCount(0);
  await openWorkshopJob(page,'open-telehandler');await expect(job.locator('[data-tel-scenario] option[value="TH005"]')).toContainText('✓');
  expect(errors).toEqual([]);
});
