import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
/** Every job the menu had before the new look (30 December), by the same action name. A job may move to another group,
 *  but it must still be on a card the player can tap, and the tap must open it. */
const JOBS=[
 ['open-advanced-production','open-advanced-rigging','open-advanced-site','open-barrier-shift','open-cable-crew','open-car-park','open-chair-clear-up'],
 ['open-changeover','open-chippy-crew','open-dispatch-picker','open-drone-crew','open-empties','open-exhibition-contracts','open-exhibition-crew'],
 ['open-field-to-festival','open-fizzy-pop-run','open-flooring-crew','open-followspot','open-forklift-frenzy','open-kit-showroom','open-lamp-focus'],
 ['open-led-flown','open-led-ground-stack','open-led-technician','open-lighting-rig','open-nye-crew','open-nye-riverside','open-own-event'],
 ['open-patch-crew','open-plant-drop','open-plant-yard','open-pontoon-crew','open-power-crew','open-red-can-round','open-rig-prep'],
 ['open-roof-lamps','open-rubbish-round','open-scenic-shift','open-seating-crew','open-show-control','open-signal-round','open-site-access'],
 ['open-sort-cage-round','open-soundcheck','open-stadium-changeover','open-stadium-exterior','open-stadium-pyro','open-telehandler','open-toilet-compound'],
 ['open-tour-day','open-truss-hoists','open-truss-master','open-vehicle-showroom','open-venue-takeover','open-water-round','open-yellow-folding']];
for(const [part,jobs] of JOBS.entries())test('every old way into a job still opens it, part '+(part+1),async({page})=>{
 test.setTimeout(jobs.length*60000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const job of jobs)await test.step(job,async()=>{
  await boot(page);errors.length=0; // Safari reports files the last job was still fetching when this page was left.
  await openWorkshopJob(page,job);
  await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('.has-overlay,#modal-root:not([hidden])')||!document.querySelector('#menu-layer')?.getClientRects().length)),{message:job+' opens',timeout:50000}).toBe(true);
  expect(errors,job).toEqual([]);
 });
});
test('the Living Festival has its own card and says what to do when no event is open',async({page})=>{
 test.setTimeout(120000);await boot(page);await openWorkshopJob(page,'open-living-festival');
 await expect(page.getByTestId('creative-event')).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(page.getByText('Build your event and open the gates.')).toBeVisible({timeout:10000});
});
