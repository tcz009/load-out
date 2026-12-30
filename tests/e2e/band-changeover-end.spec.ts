import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {nearlyDone} from './band-changeover-saves';
import {SAVE_KEY} from '../../src/changeover/changeover-state';
const SLOW=!!process.env.CI;
for(const [w,h] of [[390,844],[844,390]] as const)test('Band Changeover ends with the DJ bringing the act on, '+w+' by '+h,async({page},info)=>{
 test.setTimeout(SLOW?420000:120000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:w,height:h});
 const shot=async(name:string)=>info.attach(name+'-'+w+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});
 await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,JSON.stringify(nearlyDone(1))] as const);await boot(page);await openWorkshopJob(page,'open-changeover');const s=page.locator('.changeover');await expect(s).toHaveAttribute('data-rendered','true',{timeout:90000});
 await expect(s).toHaveAttribute('data-people','4',{timeout:60000});await shot('band-people');
 await s.locator('[data-pt=crew-whole]').click();const late={timeout:SLOW?120000:40000};await expect(s).toHaveAttribute('data-phase','result',late);
 const skip=s.locator('.end-skip');await expect(skip).toBeVisible();const box=(await skip.boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(w);expect(box.y+box.height).toBeLessThanOrEqual(h);
 await expect(s).toHaveAttribute('data-ending','coming',late);await expect(s.locator('.sl-stars')).toBeHidden();await shot('band-coming');
 await expect(s).toHaveAttribute('data-ending','talking',late);await shot('band-talking');
 await expect(s).toHaveAttribute('data-ending','thumbs up',late);await shot('band-thumb');
 await expect(s.locator('.sl-stars')).toBeVisible(late);await expect(skip).toBeHidden();await shot('band-end-card');expect(errors).toEqual([]);
});
test('Band Changeover: the ending can be skipped straight to the card',async({page})=>{
 test.setTimeout(SLOW?300000:90000);await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,JSON.stringify(nearlyDone(1))] as const);await boot(page);await openWorkshopJob(page,'open-changeover');const s=page.locator('.changeover');await expect(s).toHaveAttribute('data-rendered','true',{timeout:90000});
 await s.locator('[data-pt=crew-whole]').click();const skip=s.locator('.end-skip');await expect(skip).toBeVisible({timeout:90000});await skip.click();await expect(s.locator('.sl-stars')).toBeVisible({timeout:20000});await expect(skip).toBeHidden();
});
