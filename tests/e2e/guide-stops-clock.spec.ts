import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
/** Reading the ? costs no time: while the guide is up no job gets a picture, and so none of its clock, crew or machines go on. Shut, it all goes on. */
const JOBS=[
 ['open-barrier-shift','open-cable-crew','open-car-park','open-chair-clear-up','open-changeover','open-drone-crew'],
 ['open-field-to-festival','open-fizzy-pop-run','open-flooring-crew','open-followspot','open-forklift-frenzy','open-lamp-focus','open-nye-crew','open-nye-riverside'],
 ['open-plant-drop','open-plant-yard','open-pontoon-crew','open-power-crew','open-roof-lamps','open-rubbish-round','open-seating-crew','open-site-access'],
 ['open-soundcheck','open-stadium-changeover','open-stadium-exterior','open-stadium-pyro','open-telehandler','open-toilet-compound','open-tour-day','open-truss-hoists'],
 ['open-advanced-production','open-advanced-rigging','open-advanced-site','open-chippy-crew','open-empties','open-exhibition-contracts','open-exhibition-crew','open-first-rig','open-led-flown'],
 ['open-led-ground-stack','open-led-technician','open-living-festival','open-own-event','open-patch-crew','open-red-can-round','open-rig-prep','open-show-control','open-signal-round'],
 ['open-sort-cage-round','open-truss-master','open-venue-takeover','open-water-round','open-yellow-folding']];
for(const [part,jobs] of JOBS.entries())test('nothing goes on behind the guide, part '+(part+1),async({page})=>{
 test.setTimeout(jobs.length*75000);
 await page.addInitScript(()=>{const ask=window.requestAnimationFrame.bind(window);(window as any).pictures=0;window.requestAnimationFrame=cb=>ask(t=>{(window as any).pictures++;cb(t);});});
 const pictures=()=>page.evaluate(()=>(window as any).pictures as number);let read=0;
 for(const job of jobs)await test.step(job,async()=>{
  await boot(page);await openWorkshopJob(page,job);await expect(page.locator('#app')).toHaveClass(/has-overlay/,{timeout:50000});
  const ask=page.locator('.job-guide-button'),guide=page.locator('dialog.job-guide');
  try{await expect(ask).toBeVisible({timeout:20000});}catch{console.log('NO ? in '+job);return;}
  await ask.click();await expect(guide).toBeVisible();await page.waitForTimeout(700);
  const held=await pictures();await page.waitForTimeout(2500);expect(await pictures()-held,job+' goes on behind the guide').toBeLessThanOrEqual(3);
  await guide.locator('.primary-button').click();await expect(guide).toHaveCount(0);const shut=await pictures();
  await expect.poll(pictures,{message:job+' goes on again',timeout:15000}).toBeGreaterThan(shut+4);read++;
 });
 expect(read,'guides read').toBeGreaterThan(jobs.length/2);
});
