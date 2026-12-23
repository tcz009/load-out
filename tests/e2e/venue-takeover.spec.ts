import {openWorkshopJob} from './helpers';
import {expect,test} from '@playwright/test';
import {boot} from './helpers';
import {seedVenue} from '../../src/venues/venue-plan';
test.use({serviceWorkers:'block'});
test('seeded stadium: drive real delivery vehicles, choose kit, finish show, resume and switch to indoor stands',async({page},info)=>{
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await openWorkshopJob(page,'open-venue-takeover');let root=page.locator('[data-testid=venue-takeover]');await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});
 const p=seedVenue(20261222,'stadium');await expect(root).toHaveAttribute('data-seed',String(p.seed));await page.screenshot({path:info.outputPath('stadium-empty.png')});
 // Each action is the same real button handler after asserting visibility
 // and enablement, without Playwright waiting for a moving 3D target's
 // animation-frame stability on a software renderer.
 const press=async(selector:string)=>{const b=root.locator(selector);await expect(b).toBeVisible({timeout:30000});await expect(b).toBeEnabled({timeout:30000});await b.evaluate(el=>(el as HTMLButtonElement).click());};
 const place=async(t:typeof p.tasks[number])=>{
  if(!t.kitId){await expect(root).toHaveAttribute('data-busy','false',{timeout:30000});await press('[data-vt=confirm]');return;}
  await expect(root.locator('[data-vt=pick][data-id="'+t.kitId+'"]')).toBeVisible({timeout:30000});
  await press('[data-vt=pick][data-id="'+t.kitId+'"]');
  if(t.drive){await expect(root.locator('.vt-drive')).toBeVisible();await expect(root.locator('[data-testid=vt-target]')).toBeHidden();
   for(let i=0;i<3;i++){await press('[data-vt=drive][data-dir=up]');await expect(root.locator('[data-vt=drive][data-dir=up]')).toBeEnabled({timeout:10000});}
   await expect(root).toHaveAttribute('data-near','true');if(t.id==='heavy-delivery')await page.screenshot({path:info.outputPath('stadium-forklift.png')});}
  const target=root.locator('[data-testid=vt-target]');await expect(target).toBeVisible({timeout:10000});
  if(t.id==='access'&&await root.getAttribute('data-family')==='expo'){
   // Observe the last placement and its immediate DOM state in one task,
   // before the animation tick could clear the cooldown and replace buttons.
   const after=await target.evaluate(el=>{(el as HTMLButtonElement).click();const stage=el.closest<HTMLElement>('[data-testid=venue-takeover]')!;return {busy:stage.dataset.busy,phase:stage.dataset.phase,confirm:!!stage.querySelector('[data-vt=confirm]')};});
   expect(after).toEqual({busy:'true',phase:'Show',confirm:false});
  }else await press('[data-testid=vt-target]');
 };
 await place(p.tasks[0]);const wrong=root.locator('[data-vt=pick]:not([data-id="'+p.tasks[1].kitId+'"])').first();await wrong.click();await expect(root).toHaveAttribute('data-step','1');await expect(root.locator('[data-testid=vt-comms]')).toContainText('Wrong kit');
 for(let i=1;i<8;i++){await place(p.tasks[i]);await expect(root).toHaveAttribute('data-step',String(i+1),{timeout:30000});if(i===1)await expect(root.locator('[data-testid=vt-comms]')).not.toContainText('Wrong kit');}
 await page.reload();await openWorkshopJob(page,'open-venue-takeover');root=page.locator('[data-testid=venue-takeover]');await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});await expect(root).toHaveAttribute('data-step','8');
 for(let i=8;i<p.tasks.length;i++){await place(p.tasks[i]);await expect(root).toHaveAttribute('data-step',String(i+1),{timeout:30000});}
 await expect(root).toHaveAttribute('data-finished','true');await page.screenshot({path:info.outputPath('stadium-night-show.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.locator('.vt-manifest summary').click();await root.locator('[data-vt-family]').selectOption('expo');await root.locator('[data-vt-seed-input]').fill('42');await root.locator('[data-vt=load]').click();root=page.locator('[data-testid=venue-takeover]');await expect(root).toHaveAttribute('data-family','expo',{timeout:120000});await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});await expect(root).toHaveAttribute('data-step','0');
 await page.screenshot({path:info.outputPath('expo-hall.png')});
 const expo=seedVenue(42,'expo');for(let i=0;i<10;i++){await place(expo.tasks[i]);await expect(root).toHaveAttribute('data-step',String(i+1),{timeout:30000});}await page.screenshot({path:info.outputPath('expo-first-stand.png')});for(let i=10;i<expo.tasks.length;i++){await place(expo.tasks[i]);await expect(root).toHaveAttribute('data-step',String(i+1),{timeout:30000});}await expect(root).toHaveAttribute('data-finished','true');await expect(root.locator('[data-testid=vt-task]')).toHaveText('Exhibition is open');await page.screenshot({path:info.outputPath('expo-finale.png')});await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
