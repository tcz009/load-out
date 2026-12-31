import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {ADDRESSES} from '../../src/ui/addresses';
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
/** The page still answers, and the ? of a job that has a guide can be seen and tapped. A page stuck in a loop never answers. */
const alive=async(page:Page,job:string)=>expect.poll(()=>Promise.race([page.evaluate(()=>new Promise<string>(ok=>requestAnimationFrame(()=>{const b=document.querySelector<HTMLElement>('.job-guide-button');if(!b)return ok('fine');if(!b.checkVisibility())return ok('its ? is hidden');const r=b.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);ok(top===b?'fine':'its ? is under '+(top?.className||top?.tagName));}))),new Promise<string>(ok=>setTimeout(()=>ok('the page is stuck'),20000))]),{message:job+' answers and shows its ?',timeout:60000}).toBe('fine');
const SIZES=[['',null],[' sideways',{width:844,height:390}]] as const;
for(const [how,size] of SIZES)for(const [part,jobs] of JOBS.entries())test('every old way into a job still opens it'+how+', part '+(part+1),async({page})=>{
 test.setTimeout(jobs.length*60000);if(size)await page.setViewportSize(size);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const job of jobs)await test.step(job,async()=>{
  await boot(page);errors.length=0; // Safari reports files the last job was still fetching when this page was left.
  await openWorkshopJob(page,job);
  await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('.has-overlay,#modal-root:not([hidden])')||!document.querySelector('#menu-layer')?.getClientRects().length)),{message:job+' opens',timeout:50000}).toBe(true);
  await alive(page,job);expect(errors,job).toEqual([]);
 });
});
/** Every direct address the game knows, whichever way the phone is held. All of them are tried, and every dead one is named. */
for(const [how,size] of SIZES)test('every direct address opens its job'+how,async({page})=>{
 const all=Object.entries(ADDRESSES),dead:string[]=[];test.setTimeout(60000+all.length*75000);if(size)await page.setViewportSize(size);
 for(const [name,action] of all)await test.step(name,async()=>{
  try{
   await boot(page);await page.evaluate(h=>{location.hash=h;},name);
   // The show needs a bar that has been hung first. A new player is told so.
   if(action==='open-first-stage')await expect(page.getByText('Hang your bar in the hall first.')).toBeVisible({timeout:20000});
   else await expect.poll(()=>page.evaluate(()=>document.querySelector('#app')!.classList.contains('has-overlay')?(window as any).__loadout.overlayReturnAction:'nothing opened'),{timeout:50000}).toBe(action==='open-first-rig'?'open-truss-hoists':action);
   await alive(page,name);
  }catch(e){dead.push(name+': '+String(e).replace(/\u001b\[[0-9;]*m/g,'').split('\n').filter(l=>/Error|Received/.test(l)).join(' ').slice(0,200));}
 });
 console.log('ADDRESSES tried: '+all.map(([n])=>n).join(', '));expect(dead,'addresses that do not open their job').toEqual([]);
});
test('the Living Festival has its own card and says what to do when no event is open',async({page})=>{
 test.setTimeout(120000);await boot(page);await openWorkshopJob(page,'open-living-festival');
 await expect(page.getByTestId('creative-event')).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(page.getByText('Build your event and open the gates.')).toBeVisible({timeout:10000});
});

/** No page reload here: the player backs out while a job is still fetching its models and sound, and opens another at once. */
for(const [name,route] of [['Stadium Pyro',['open-stadium-changeover','open-stadium-pyro','open-telehandler','open-stadium-pyro','open-toilet-compound']],
 ['Truss and Hoists',['open-changeover','open-truss-hoists','open-lamp-focus','open-truss-hoists','open-telehandler']]] as const)
test('leaving a job while it is still loading and opening another, '+name,async({page})=>{
 test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await page.locator('[data-action="nav-workshop"]').first().click();
 for(const [i,job] of route.entries())await test.step(i+' '+job,async()=>{
  await openWorkshopJob(page,job);await expect(page.locator('#app')).toHaveClass(/has-overlay/,{timeout:50000});
  if(i===route.length-1)return;
  await page.locator('#app > [role=dialog] button:is([data-pt=exit],[data-rv=exit],[data-stadium=exit],[data-tel-action=exit],[data-nye-action=exit]):visible').first().click();
  await expect(page.locator('#app')).not.toHaveClass(/has-overlay/,{timeout:20000});await expect(page.locator('#screen-workshop')).toBeVisible();
 });
 // The last one has to come up properly: a real picture on its own canvas, and nothing said about a missing file.
 await expect(page.locator('#app > [role=dialog] canvas').first()).toBeVisible({timeout:60000});await page.waitForTimeout(5000);
 expect(errors).toEqual([]);
});
