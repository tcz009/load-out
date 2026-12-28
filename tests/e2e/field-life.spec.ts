import {expect,test} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block'});
for(const view of [{name:'upright',width:390,height:844},{name:'sideways',width:844,height:390}])
test('the finished field has honest litter, working cleaners and VIP cars, phone '+view.name,async({page},info)=>{
 test.setTimeout(420000);await page.setViewportSize(view);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true})));
 await boot(page);const card=page.getByTestId('home-flagship');await card.focus();await card.press('Enter');
 const root=page.getByTestId('field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 const food=page.getByTestId('f2f-food-village'),vip=page.getByTestId('f2f-vip');
 await expect(food).toBeVisible({timeout:120000});await expect(vip).toBeVisible();
 const counts=async()=>{const c=await root.evaluate(e=>['litterGround','litterCarried','litterBinned','litterDropped'].map(k=>Number((e as HTMLElement).dataset[k])));expect(c[0]+c[1]+c[2]).toBe(c[3]);return c;};
 expect((await counts())[3]).toBeGreaterThan(4);
 await food.click();await page.waitForTimeout(4000);await page.screenshot({path:info.outputPath('food-village-'+view.name+'.png')});
 await vip.click();await expect(root).toHaveAttribute('data-vip-ride','saloon',{timeout:150000});
 await expect(vip).toContainText('red carpet',{timeout:150000});await page.waitForTimeout(3500);await page.screenshot({path:info.outputPath('vip-saloon-'+view.name+'.png')});
 await expect.poll(async()=>(await counts())[2],{timeout:200000}).toBeGreaterThan(0);
 expect(errors).toEqual([]);
});
