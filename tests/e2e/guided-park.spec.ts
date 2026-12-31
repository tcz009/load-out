import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {operation} from './creative-show-helpers';
test.use({serviceWorkers:'block'});
test('newcomer builds instantly with visible next step and optional festival goals',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),a=(id:string)=>root.locator('[data-ce-action="'+id+'"]'),guide=a('guide'),caption=root.locator('[data-ce=guide-text]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(a('instant')).toHaveAttribute('aria-pressed','true');
 await expect(root.locator('[data-ce-action=go]')).toHaveText('Check build');
 await page.screenshot({path:info.outputPath('clean-builder-start.png')});
 for(const [idx,issue] of ['Add a stage.','Add front-of-stage protection.','Add a power supply.'].entries()){
  await expect(caption).toHaveText(issue);await expect(guide).toHaveText('Suggest next kit');await guide.click();
  await expect(guide).toBeHidden();await expect(a('place')).toBeHidden();await expect(a('confirm-target')).toBeEnabled();await a('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});
  await expect(root).toHaveAttribute('data-pending','0');await expect(root).toHaveAttribute('data-items',String(idx+1));
  if(idx===0)await page.screenshot({path:info.outputPath('one-step-complete.png')});
 }
 await expect(root.locator('.ce-checklist [data-done=true]')).toHaveCount(3);
 await expect(guide).toHaveText('Start show');
 const place=async(id:string,x:number,z:number)=>{await root.locator('[data-ce=search]').fill(id);await root.locator('[data-ce-action=pick][data-id="'+id+'"]').click();await root.locator('[data-ce=x]').fill(String(x));await root.locator('[data-ce=x]').press('Tab');await root.locator('[data-ce=z]').fill(String(z));await root.locator('[data-ce=z]').press('Tab');await a('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('festival-burger-van',10,10);await place('medical-tent',-16,-8);
 await expect(root.locator('.ce-milestones summary')).toContainText('2/3');
 await guide.click();await operation(root,'open').click();await expect(root.locator('[data-lf=manager-start]')).toBeVisible();
 await page.screenshot({path:info.outputPath('designer-show-reveal.png')});
});
test('existing misplaced power is moved rather than ordered twice',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),a=(id:string)=>root.locator('[data-ce-action="'+id+'"]'),guide=a('guide');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 const place=async(id:string,x:number,z:number)=>{await root.locator('[data-ce-action=pick][data-id="'+id+'"]').click();for(const [axis,value] of [['x',x],['z',z]] as const){const el=root.locator('[data-ce='+axis+']');await el.fill(String(value));await el.press('Tab');}await a('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('set-lounge',0,-12);
 await root.locator('[data-ce-action=pick][data-id=set-power]').click();
 // An explicit overlapping location is rejected; the clear-spot action makes a legal preview.
 for(const [axis,value] of [['x',0],['z',-12]] as const){const el=root.locator('[data-ce='+axis+']');await el.fill(String(value));await el.press('Tab');}
 await expect(a('confirm-target')).toBeDisabled();await expect(guide).toHaveText('Find clear spot');await guide.click();await expect(a('confirm-target')).toBeEnabled();
 // Choose an out-of-range, non-overlapping location manually.
 const x=root.locator('[data-ce=x]'),z=root.locator('[data-ce=z]');await x.fill('0');await x.press('Tab');await z.fill('23');await z.press('Tab');await a('confirm-target').click();
 await expect(root).toHaveAttribute('data-items','2');await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});
 await guide.click();await a('confirm-target').click();await expect(root).toHaveAttribute('data-items','3');await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});
 await expect(root.locator('[data-ce=guide-text]')).toContainText('Move the power supply close enough');await guide.click();await expect(a('confirm-target')).toHaveText('Confirm move');await a('confirm-target').click();
 await expect(root).toHaveAttribute('data-items','3');await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});await expect(guide).toHaveText('Start show');await page.screenshot({path:info.outputPath('full-layout-after-move.png')});
});
