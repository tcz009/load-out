import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {operation} from './creative-show-helpers';
test.use({serviceWorkers:'block'});
test('installed bins and a skip unlock a real two-call cleaning crew and clear visible litter',async({page},info)=>{
 test.setTimeout(210000);
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(a:string)=>root.locator('[data-ce="'+a+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 const guide=action('guide');
 for(let i=0;i<3;i++){await guide.click();await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});}
 const place=async(id:string,x:number,z:number)=>{await field('search').fill(id);await root.locator('[data-ce-action=pick][data-id='+id+']').click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('cleaning-litter-bin',-3,10);await place('cleaning-wheelie-bin',2,10);await place('cleaning-skip',-6,16);await place('cleaning-cart',-9,16);
 await expect(root).toHaveAttribute('data-items','7');
 await page.screenshot({path:info.outputPath('cleaning-kit-installed.png')});
 await action('go').click();await operation(root,'open').click();
 const panel=root.locator('.ce-living'),lf=(a:string)=>panel.locator('[data-lf="'+a+'"]');
 await lf('manager-start').click();await expect(lf('stats')).toContainText('8 crew · 12 guests');
 const cleaning=lf('cleaning');await expect(cleaning).toContainText('2 installed bins · 1 installed skip · 1 trolley');
 await expect(cleaning).toHaveAttribute('data-remaining','8');
 // Every piece ever dropped is on the ground, in a sack or in a bin.
 const counts=async()=>{const c=await cleaning.evaluate(e=>Object.fromEntries(['remaining','carried','cleared','dropped'].map(k=>[k,Number((e as HTMLElement).dataset[k])])));expect(c.remaining+c.carried+c.cleared).toBe(c.dropped);return c;};
 await panel.getByRole('button',{name:'4×'}).click();
 await expect(lf('call').locator('option[value="clean-sweep"]')).toBeAttached({timeout:30000});
 await lf('call').selectOption('clean-sweep');await lf('assign-person').selectOption('person-6');await lf('dispatch').click();
 const done=(title:string)=>expect(lf('job-log').locator('li',{hasText:title})).toHaveAttribute('data-status','complete',{timeout:85000});
 await done('Litter sweep');const first=await counts();expect(first.cleared).toBeGreaterThan(0);expect(first.dropped).toBeGreaterThan(8);
 await page.screenshot({path:info.outputPath('cleaning-first-sweep.png')});
 await expect(lf('call').locator('option[value="clean-final"]')).toBeAttached({timeout:85000});await lf('call').selectOption('clean-final');await lf('assign-person').selectOption('person-6');await lf('dispatch').click();
 await done('Final clean before strike');const last=await counts();expect(last.cleared).toBeGreaterThan(first.cleared);expect(last.remaining).toBeLessThan(last.dropped*.6);
 await expect(lf('vip')).toContainText('VIPs at the show');
 await page.screenshot({path:info.outputPath('cleaning-final-clear.png')});
});
