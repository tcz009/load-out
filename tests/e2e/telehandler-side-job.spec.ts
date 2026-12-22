import {openWorkshopJob,workshopJob} from './helpers';

import { test, expect, type Page } from '@playwright/test';
async function tap(page:Page,key:string,n:number){for(let i=0;i<n;i++)await page.keyboard.press(key);}
test('Over the barrier: loads real T9, blocks a low reach, lands the pallet, retracts, and returns Home',async ({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  const mount=await workshopJob(page,'open-telehandler');
  await mount.click();
  const job=page.getByRole('dialog',{name:/Telehandler side job/});
  await expect(job).toHaveAttribute('data-ready','true',{timeout:15000});
  await expect(job).toHaveAttribute('data-phase','collect');
  await expect(job.locator('canvas')).toBeVisible();
  await job.getByRole('button',{name:'Pick up pallet'}).click();
  await expect(job.getByText(/Line the low forks/)).toBeVisible();
  await tap(page,'w',17);
  await job.getByRole('button',{name:'Pick up pallet'}).click();
  await expect(job).toHaveAttribute('data-phase','carry');
  await tap(page,'w',23);
  await tap(page,'e',2);
  await expect(job.getByText(/Raise the pallet to clear/)).toBeVisible();
  await tap(page,'r',12);
  await tap(page,'e',24);
  await tap(page,'f',8);
  await job.getByRole('button',{name:'Set down pallet'}).click();
  await expect(job).toHaveAttribute('data-phase','retract');
  await tap(page,'q',10);
  await tap(page,'r',6);
  await tap(page,'q',24);
  await expect(job).toHaveAttribute('data-phase','complete');
  await expect(job.locator('[data-tel-feedback]')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(page.viewportSize()?.width===390) await page.screenshot({path:'/tmp/loadout-telehandler-sidejob/Phone Result.jpg',type:'jpeg',quality:89});
  await job.getByRole('button',{name:'Back to Home'}).click();
  await expect(job).toHaveCount(0);
  await expect(mount).toBeFocused();
  expect(errors).toEqual([]);
});
test('phone touch buttons and fork camera respond; restart clears state',async({page})=>{
  await page.goto('/');
  await openWorkshopJob(page,'open-telehandler');
  const job=page.locator('.tele-job');
  await expect(job).toHaveAttribute('data-ready','true',{timeout:15000});
  const pose=await job.getAttribute('data-pose');
  await job.getByRole('button',{name:'Forward'}).tap();
  await expect(job).not.toHaveAttribute('data-pose',pose!);
  await job.getByRole('button',{name:'Fork view'}).tap();
  await expect(job.getByRole('button',{name:'Yard view'})).toBeVisible();
  await job.getByRole('button',{name:'Restart'}).tap();
  await expect(job).toHaveAttribute('data-pose',pose!);
});

