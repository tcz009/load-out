import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {photo} from './photo-check';
const KEY='loadout-nye-riverside-v1';
test('Pyro Crew riverside: match numbers, save and resume, Jim’s five cues, all clear',async({page},info)=>{
 test.setTimeout(600000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await page.evaluate(([k])=>localStorage.setItem(k,JSON.stringify({version:1,stage:'flames',done:['flame-03','flame-01','flame-05','flame-02'],cue:0,byHand:4,mistakes:0})),[KEY]);
 await openWorkshopJob(page,'open-nye-riverside');const root=page.getByTestId('riverside-job'),button=(a:string)=>root.locator('[data-rv="'+a+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 // The number on the chip is the only one the van will give up.
 const wanted=(await root.locator('.rv-next b').textContent())!.trim();const box=(await root.locator('.rv-mark').first().boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(43.5);
 await root.locator('.rv-mark',{hasText:wanted}).click();await expect(root).toHaveAttribute('data-done','5',{timeout:200000});
 const next=(await root.locator('.rv-next b').textContent())!.trim();await root.locator('.rv-mark').filter({hasNotText:next}).first().click();await expect(root).toHaveAttribute('data-mistakes','1');await expect(root.locator('.rv-message')).toContainText(next);
 await page.screenshot({path:info.outputPath('riverside-flames.png')});
 await button('exit').click();await expect(root).toHaveCount(0);expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).done.length,KEY)).toBe(5);
 await page.evaluate(([k])=>localStorage.setItem(k,JSON.stringify({version:1,stage:'clear',done:[],cue:0,byHand:9,mistakes:0})),[KEY]);
 await openWorkshopJob(page,'open-nye-riverside');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root).toHaveAttribute('data-flames','15');
 for(const label of ['RADIO CHECK','CREWS STAND CLEAR','SUPERVISOR ALL CLEAR'])await root.getByRole('button',{name:label,exact:true}).click();
 await expect(root).toHaveAttribute('data-stage','midnight');
 for(let c=0;c<5;c++){await expect(root.locator('.rv-desk')).toHaveAttribute('data-light','go',{timeout:20000});await expect(root.locator('.rv-jim span')).toContainText(new RegExp('cue '+['one','two','three','four','five'][c],'i'));await root.getByRole('button',{name:'Cue '+(c+1),exact:true}).click();}
 await expect(root).toHaveAttribute('data-stage','show');await page.screenshot({path:info.outputPath('riverside-show.png')});await photo(page,root,info);
 await root.getByRole('button',{name:'END OF SHOW',exact:true}).click();await expect(root).toHaveAttribute('data-stage','made-safe');await expect(root.locator('.rv-mark')).toHaveCount(0);
 await root.getByRole('button',{name:'SUPERVISOR ALL CLEAR',exact:true}).click();await expect(root).toHaveAttribute('data-stage','flames-in');await expect(root.locator('.rv-mark').first()).toBeVisible();
});
