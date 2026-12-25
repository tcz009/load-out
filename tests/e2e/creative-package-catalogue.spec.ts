import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('practice kit catalogue shows the actual whole starter packages',async({page},info)=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),palette=root.locator('[data-ce=palette]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(palette.locator('[data-ce-action=pick]').first()).toHaveAttribute('data-id','set-lounge');
 for(const id of ['set-lounge','set-pit','set-power','set-headline','set-scaffold-platform']){
  const card=palette.locator('[data-id="'+id+'"]');const img=card.locator('img');
  await expect(img).toHaveAttribute('src',new RegExp('/creative-packages/'+id+'\\.webp'));
  await card.scrollIntoViewIfNeeded();await expect.poll(()=>img.evaluate((i:HTMLImageElement)=>i.complete&&i.naturalWidth===384)).toBe(true);
 }
 await palette.locator('[data-id=set-lounge]').scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('whole-package-catalogue.png')});
});
