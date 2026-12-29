import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('London Eye new shifts split manifests, recover actual pod cue, return spare and retain saves',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-nye-crew');
 const root=page.getByTestId('nye-job'),view=root.locator('.nye-view'),selector=root.getByLabel('Big Wheelie shift'),a=(name:string,id?:number)=>root.locator('[data-nye-action="'+name+'"]'+(id===undefined?'':'[data-id="'+id+'"]'));
 await expect(selector).toBeEnabled({timeout:60000});await selector.selectOption('split-loads');
 const finish=async(phase:string)=>{for(let i=0;i<12&&(await root.getAttribute('data-phase'))===phase&&await a('crew').isVisible();i++)await a('crew').click();};
 const dispatch=async()=>{for(let i=0;i<4;i++)await a('advance').click();await expect(root).toHaveAttribute('data-phase','complete');};
 await a('select').first().click();await a('place',0).click();await expect(root.locator('[data-nye=message]')).toContainText('Wrong destination');await a('place',2).click();
 await finish('unload');await finish('pods');await a('advance').click();await a('advance').click();await finish('strike');await finish('pack');await dispatch();
 await selector.selectOption('midnight-recovery');await finish('unload');await finish('pods');await a('advance').click();
 await expect(root).toHaveAttribute('data-fault','16');await expect(view).toHaveAttribute('data-failed-pod','16');await a('diagnose').click();
 await page.screenshot({path:info.outputPath('nye-cue-fault.png')});
 await a('repair',7).click();await expect(root.locator('[data-nye=message]')).toContainText('Wrong spare');
 await a('repair',15).click();await expect(root).toHaveAttribute('data-fault','');await expect(view).toHaveAttribute('data-failed-pod','');
 await page.screenshot({path:info.outputPath('nye-restored-show.png')});
 await a('advance').click();await finish('strike');await finish('pack');await expect(root).toHaveAttribute('data-spare','used');await a('return-spare').click();await dispatch();await expect(root).toHaveAttribute('data-spare','returned');
 await selector.selectOption('classic');await expect(root).toHaveAttribute('data-phase','unload');await selector.selectOption('split-loads');await expect(root).toHaveAttribute('data-phase','complete');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
});
test('Pontoon variants use actual alternate plan and return tagged batches',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-pontoon-crew');
 const root=page.getByTestId('pontoon-job'),view=root.locator('.pontoon-view'),selector=root.getByLabel('Pontoon shift'),a=(name:string,id?:number)=>root.locator('[data-pontoon-action="'+name+'"]'+(id===undefined?'':'[data-id="'+id+'"]'));
 await expect(selector).toBeEnabled({timeout:60000});
 for(const variant of ['single-quay','night-turnaround'] as const){
  await selector.selectOption(variant);const night=variant==='night-turnaround',n=night?4:3,order=night?[1,3,5,0,2,4]:[0,1,2,3,4,5];
  await a('unload',1).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Wrong delivery');for(let i=0;i<n;i++)await a('unload',i).click();
  await expect(view).toHaveAttribute('data-layout',variant);await a('place',night?0:3).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Not connected');
  await page.screenshot({path:info.outputPath(variant+'-plan.png')});
  for(const id of order)await a('place',id).click();
  for(const id of [6,7,8,...(night?[10,9]:[9,10])])await a('place',id).click();
  await a('start').click();await expect(view).toHaveAttribute('data-rendered-phase','show');await page.screenshot({path:info.outputPath(variant+'-show.png')});
  await a('strike').click();for(const id of [...(night?[9,10,8,7,6]:[10,9,8,7,6]),...order.slice().reverse()])await a('pack',id).click();
  await a('send',0).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Wrong return');for(let i=n-1;i>=0;i--)await a('send',i).click();await expect(root).toHaveAttribute('data-phase','complete');
 }
 await selector.selectOption('classic');await expect(root).toHaveAttribute('data-phase','unload');await selector.selectOption('single-quay');await expect(root).toHaveAttribute('data-phase','complete');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
});
