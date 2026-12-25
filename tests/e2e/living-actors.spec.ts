import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {operation} from './creative-show-helpers';
test.use({serviceWorkers:'block'});
test('live park uses articulated role-specific mesh actors and keeps inspection controls',async({page},info)=>{
 test.setTimeout(210000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(a:string)=>root.locator('[data-ce="'+a+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 for(let i=0;i<3;i++){await action('guide').click();await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});}
 await field('search').fill('cleaning-litter-bin');await root.locator('[data-ce-action=pick][data-id=cleaning-litter-bin]').click();await field('x').fill('-3');await field('x').press('Tab');await field('z').fill('10');await field('z').press('Tab');await action('confirm-target').click();
 await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});
 await action('go').click();await operation(root,'open').click();
 const panel=root.locator('.ce-living'),lf=(a:string)=>panel.locator('[data-lf='+a+']');
 await lf('manager-start').click();await expect(lf('stats')).toContainText('8 crew · 12 guests');
 await panel.getByRole('button',{name:'Pause'}).click();
 const actors=await page.evaluate(()=>{const job=(window as any).__loadout.venueJob,scene=job.living.scene.group;return scene.children.filter((o:any)=>o.name.startsWith('living-actor-')).map((o:any)=>({name:o.name,instances:o.count,vertices:o.geometry.attributes.position.count}));});
 expect(actors.length).toBeGreaterThanOrEqual(15);expect(actors.every((o:{instances:number;vertices:number})=>[20,40].includes(o.instances)&&o.vertices>30)).toBe(true);
 for(const [id,label] of [['person-0','gaffer'],['person-3','security'],['person-6','cleaner'],['person-9','visitor']]){
  await lf('person').selectOption(id);await lf('focus').click();await page.waitForTimeout(900);
  const distance=await page.evaluate(()=>{const job=(window as any).__loadout.venueJob;return job.camera.position.distanceTo(job.controls.target);});
  expect(distance).toBeLessThan(3.2);expect(distance).toBeGreaterThanOrEqual(3);
  // Screenshot the actual canvas, not a re-created render.
  await root.locator('canvas[aria-label="3D event layout editor"]').screenshot({path:info.outputPath('actor-'+label+'.png')});
 }
 await panel.getByRole('button',{name:'1×'}).click();
 await expect.poll(async()=>Number(await panel.getAttribute('data-ticks')),{timeout:15000}).toBeGreaterThan(0);
 expect(errors).toEqual([]);
});
