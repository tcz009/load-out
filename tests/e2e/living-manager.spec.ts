import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';
import {operation,finishStrike,ledgerState} from './creative-show-helpers';
import {playMedic} from './medic-thumb';
test.use({serviceWorkers:'block'});
test('manager shift dispatches five named crew, plays the medic, resumes and completes the real event',async({page},info)=>{
 test.setTimeout(300000);
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(a:string)=>root.locator('[data-ce="'+a+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();await openSetup(page);await action('instant').click();
 const place=async(id:string,x:number,z:number,query='')=>{await field('search').fill(query);await root.locator('[data-ce-action=pick][data-id='+id+']').click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('set-lounge',0,-12);await place('set-power',15,0);await place('set-pit',0,-2);await place('festival-burger-van',10,10,'burger food van');await place('crew-security-cabin',-10,10,'security gatehouse');await place('medical-tent',-16,-8,'medical welfare tent');
 await expect(root).toHaveAttribute('data-items','6');await action('go').click();await operation(root,'open').click();
 const panel=root.locator('.ce-living'),manager=panel.locator('[data-lf=manager]'),lf=(a:string)=>panel.locator('[data-lf="'+a+'"]');
 await lf('manager-start').click();await expect(lf('stats')).toContainText('6 crew · 12 guests');await panel.getByRole('button',{name:'Pause'}).click();
 await lf('assign-person').selectOption('person-3');await lf('dispatch').click();await expect(lf('manager-msg')).toContainText('Wrong department');
 await lf('assign-person').selectOption('person-1');await lf('dispatch').click();await expect(lf('manager-msg')).toContainText('dispatched');
 await lf('job-log').locator('..').locator('summary').click();await expect(lf('job-log')).toContainText('Next act ready · assigned · Maya');
 const tick=await panel.getAttribute('data-ticks');await page.reload();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(panel).toHaveAttribute('data-ticks',tick!);await expect(lf('job-log')).toContainText('Next act ready · assigned · Maya');
 await panel.getByRole('button',{name:'4×'}).click();
 for(const [job,person] of [['guest','person-3'],['sound','person-4'],['site','person-2'],['handover','person-0']]){
  await expect(lf('call').locator('option[value="'+job+'"]')).toBeAttached({timeout:25000});await lf('call').selectOption(job);await lf('assign-person').selectOption(person);await lf('dispatch').click();
  await expect(lf('manager-msg')).toContainText('dispatched');
 }
 await expect(lf('call').locator('option[value=welfare]')).toHaveCount(0);await expect(lf('medic')).toHaveAttribute('data-call','open',{timeout:25000});await lf('medic-play').click();await playMedic(page,{crew:true});await page.getByTestId('medic-job').locator('[data-md=leave]').click();await expect(page.getByTestId('medic-job')).toHaveCount(0);await expect(lf('medic')).toHaveAttribute('data-call','complete');
 await lf('person').selectOption('person-5');await lf('focus').click();await panel.getByRole('button',{name:'Pause'}).click();await manager.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('manager-radio-board.png')});
 await page.setViewportSize({width:320,height:568});expect(await manager.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);await page.setViewportSize({width:390,height:844});
 await panel.getByRole('button',{name:'4×'}).click();await expect(manager).toHaveAttribute('data-completed','6',{timeout:180000});await expect(lf('score')).toHaveText('100/100');
 await manager.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('manager-shift-complete.png')});
 const before=await ledgerState(page);await operation(root,'hold').click();await operation(root,'changeover').click();await operation(root,'close').click();await expect(panel).toBeHidden();await finishStrike(root);const after=await ledgerState(page);expect(after.rewarded).toEqual(before.rewarded);expect(after.settlements??[]).toEqual(before.settlements??[]);
});
