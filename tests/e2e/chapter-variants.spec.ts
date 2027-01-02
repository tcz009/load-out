import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,details} from './helpers';
import {byHand,put,saved} from './wheelie-player';
test.use({serviceWorkers:'block'});
test('Big Wheelie shifts: split trucks, a dark pod put right with the right spare, and each shift kept',async({page},info)=>{
 test.setTimeout(900000);await boot(page);await put(page,saved('split-loads','pack',2));await put(page,saved('midnight-recovery','show'));await put(page,saved('classic','pods',30));await openWorkshopJob(page,'open-nye-crew');
 const root=page.getByTestId('nye-job'),selector=root.getByLabel('Big Wheelie shift'),ready=()=>expect(root).toHaveAttribute('data-ready','true',{timeout:60000}),choose=async(v:string)=>{await root.locator('.vt-manifest > summary').click();await selector.selectOption(v);await root.locator('.vt-manifest > summary').click();await ready();await expect(root).toHaveAttribute('data-variant',v);};
 await ready();await choose('midnight-recovery');await expect(root).toHaveAttribute('data-fault','16');
 // To the desk to see what is wrong, then the spare with the right tag, by hand.
 await byHand(page,t=>t.at?.verb==='PICK UP',240000);await page.screenshot({path:info.outputPath('dark-pod.png')});await expect(root).toHaveAttribute('data-fault','16');
 await byHand(page,t=>t.data.fault==='',400000);await expect(root).toHaveAttribute('data-spare','used');await page.screenshot({path:info.outputPath('pod-restored.png')});
 // Another shift is its own job, and finishes as its own.
 await choose('split-loads');await expect(root).toHaveAttribute('data-phase','pack');for(let i=0;i<3&&await root.locator('[data-pt=crew-speed]').getAttribute('aria-label')!=='Crew speed 3 times';i++)await root.locator('[data-pt=crew-speed]').click();
 await root.locator('[data-pt=crew-whole]').click();await expect(root).toHaveAttribute('data-phase','complete',{timeout:400000});await expect(root).toHaveAttribute('data-sent','4');
 await choose('classic');await expect(root).toHaveAttribute('data-phase','pods');await choose('split-loads');await expect(root).toHaveAttribute('data-phase','complete');await choose('midnight-recovery');await expect(root).toHaveAttribute('data-spare','used');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
});
test('Pontoon variants use actual alternate plan and return tagged batches',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-pontoon-crew');
 const root=page.getByTestId('pontoon-job'),view=root.locator('.pontoon-view'),selector=root.getByLabel('Pontoon shift'),a=(name:string,id?:number)=>root.locator('[data-pontoon-action="'+name+'"]'+(id===undefined?'':'[data-id="'+id+'"]'));
 await expect(selector).toBeEnabled({timeout:60000});
 for(const variant of ['single-quay','night-turnaround'] as const){
  await details(root);await selector.selectOption(variant);const night=variant==='night-turnaround',n=night?4:3,order=night?[1,3,5,0,2,4]:[0,1,2,3,4,5];
  await a('unload',1).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Wrong load');for(let i=0;i<n;i++)await a('unload',i).click();
  await expect(view).toHaveAttribute('data-layout',variant);await a('place',night?0:3).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Not connected');
  await page.screenshot({path:info.outputPath(variant+'-plan.png')});
  for(const id of order)await a('place',id).click();
  for(const id of [6,7,8,...(night?[10,9]:[9,10])])await a('place',id).click();
  await a('start').click();await expect(view).toHaveAttribute('data-rendered-phase','show');await page.screenshot({path:info.outputPath(variant+'-show.png')});
  await a('strike').click();for(const id of [...(night?[9,10,8,7,6]:[10,9,8,7,6]),...order.slice().reverse()])await a('pack',id).click();
  await a('send',0).click();await expect(root.locator('[data-pontoon=message]')).toContainText('Wrong load');for(let i=n-1;i>=0;i--)await a('send',i).click();await expect(root).toHaveAttribute('data-phase','complete');
 }
 await selector.selectOption('classic');await expect(root).toHaveAttribute('data-phase','unload');await details(root);await selector.selectOption('single-quay');await expect(root).toHaveAttribute('data-phase','complete');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
});
