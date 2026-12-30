import AxeBuilder from '@axe-core/playwright';
import {expect,test} from '@playwright/test';
import {boot,openLocker,workshopJob} from './helpers';
import {WORKSHOP_GROUPS,groupJobs} from '../../src/ui/workshop-menu';
test.use({serviceWorkers:'block'});
test('Home, Jobs, Crew and all menu destinations stay ordered and fit phone screens',async({page},info)=>{
 await boot(page);
 await expect(page.locator('.menu-brand .studio-mark')).toHaveAttribute('src',/cockney-entertainment-gold\.png/);
 await expect.poll(()=>page.locator('.studio-mark').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(256);
 await expect(page.locator('.menu-nav .nav-item')).toHaveCount(5);
 await expect(page.locator('[data-action="open-next"]')).toBeVisible();
 await expect(page.locator('#screen-home .workshop-job-card')).toHaveCount(3);
 await page.screenshot({path:info.outputPath('home-organised.png'),fullPage:true});
 await page.locator('[data-action="nav-workshop"]').first().click();await expect(page.locator('#screen-workshop [data-action=workshop-group]')).toHaveCount(WORKSHOP_GROUPS.length);await expect(page.locator('#screen-workshop .mode-card')).toHaveCount(8);
 await page.screenshot({path:info.outputPath('workshop.png'),fullPage:true});
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
 for(const group of WORKSHOP_GROUPS){
  await page.locator('#screen-workshop [data-group="'+group.id+'"]').click();
  for(const job of groupJobs(group))await expect(page.locator('#screen-workshop [data-action="'+job.action+'"]')).toBeVisible();
  // Every picture on a job card loads; a missing one would leave a blank square.
  await page.locator('#screen-workshop .workshop-job-card').last().scrollIntoViewIfNeeded();
  await page.locator('#screen-workshop .workshop-job-art img').evaluateAll(images=>images.forEach(img=>{(img as HTMLImageElement).loading='eager';}));
  await expect.poll(()=>page.locator('#screen-workshop .workshop-job-art img').evaluateAll(images=>images.filter(img=>!(img as HTMLImageElement).complete||!(img as HTMLImageElement).naturalWidth).map(img=>(img as HTMLImageElement).src))).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.locator('#screen-workshop [data-action=workshop-overview]').click();
 }
 await page.locator('[data-action=nav-career]').click();await expect(page.locator('#screen-career')).toBeVisible();
 await page.locator('[data-action=nav-crew]').click();
 // Only Jim is known at the start; the rest are outlines that say where to meet them.
 const wall=page.locator('#screen-crew .crew-card');await expect(wall).toHaveCount(12);await expect(page.locator('#screen-crew .crew-card.is-unmet')).toHaveCount(11);
 await wall.first().click();const big=page.getByRole('dialog');await expect(big).toContainText('Let’s shift it!');await big.locator('.secondary-button').click();
 await page.locator('[data-person=terry]').click();await expect(big).toContainText('Cable Crew');await expect(big).not.toContainText('Terry');await big.locator('.secondary-button').click();
 await page.evaluate(()=>localStorage.setItem('loadout.crew-met.v1','["terry"]'));await page.locator('[data-action=crew-wall]').click();await expect(page.locator('[data-person=terry]')).toContainText('Terry');
 await openLocker(page);await expect(page.locator('#screen-crew .training-chip')).toHaveCount(16);
 await page.locator('[data-action=nav-settings]').click();await expect(page.locator('#screen-settings')).toBeVisible();
 await page.locator('[data-action=nav-home]').click();await expect(page.locator('#screen-home')).toBeVisible();
});
test('real LED and showroom routes return to the correct department',async({page})=>{
 test.setTimeout(180000);await boot(page);
 await (await workshopJob(page,'open-led-ground-stack')).click();await expect(page.locator('.lt-shift')).toBeVisible({timeout:60000});
 // normal close control, then navigation retains the LED department
 await page.locator('.lt-shift [data-lt=exit]').first().click();
 await expect(page.locator('#screen-workshop [data-action=open-led-ground-stack]')).toBeVisible();
 await (await workshopJob(page,'open-kit-showroom')).click();
 await expect(page.locator('[aria-label="Kit Showroom"]')).toBeVisible({timeout:60000});
});

test('Exhibition Crew opens its existing indoor build and returns to site department',async({page})=>{
 test.setTimeout(120000);await boot(page);await (await workshopJob(page,'open-exhibition-crew')).click();const job=page.locator('[data-testid=venue-takeover]');await expect(job).toHaveAttribute('data-family','expo',{timeout:60000});await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});await job.getByRole('button',{name:'Back to Home'}).click();await expect(page.locator('#screen-workshop [data-action=open-exhibition-crew]')).toBeVisible();
});

test('How to opens from the load, a job card and the ? inside the job, and closes back to where it was',async({page})=>{
 test.setTimeout(120000);await boot(page);const guide=page.locator('.job-guide');
 await page.locator('[data-action=open-next]').click();await page.locator('#modal-root [data-action=job-guide]').click();await expect(guide).toContainText('Pick a kit box');await expect(guide.locator('h2').first()).toBeInViewport();
 await page.keyboard.press('Escape');await expect(guide).toHaveCount(0);await expect(page.locator('#modal-root [data-action=job-guide]')).toBeFocused();await page.locator('#modal-root .modal-x').click();
 await page.locator('[data-action=nav-workshop]').click();await page.locator('#screen-workshop [data-group=production]').click();await page.locator('[data-guide=open-led-technician]').click();
 await expect(guide.locator('video')).toHaveAttribute('src',/led-technician\.mp4/);await guide.getByRole('button',{name:'Got it'}).click();await expect(guide).toHaveCount(0);await expect(page.locator('#screen-workshop')).toBeVisible();
 await page.locator('#screen-workshop [data-action=open-led-technician]').click();const job=page.locator('.lt-shift');await expect(job).toBeVisible({timeout:60000});
 await job.getByRole('button',{name:'How to do this job'}).click();await expect(guide).toBeVisible();await page.setViewportSize({width:844,height:390});await expect(guide.locator('h2').first()).toBeInViewport();await expect(guide.locator('.modal-x')).toBeInViewport();await page.keyboard.press('Escape');await expect(guide).toHaveCount(0);await expect(job).toBeVisible();
});
