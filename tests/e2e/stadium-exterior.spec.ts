import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {IN_SEGMENTS,CHANGES,OUT_SEGMENTS} from '../../src/stadium-exterior/exterior-plan';
test('stadium exterior: ten runs, two drawings, all stock returned and saved',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-stadium-exterior');const root=page.locator('.stadium-exterior');
 const action=(a:string,id?:string)=>root.locator('button[data-sx="'+a+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root.getByTestId('stadium-exterior-scene')).toBeVisible({timeout:45000});
 await page.screenshot({path:info.outputPath('exterior-yard.png')});
 for(const b of ['01','02']){await action('batch',b).click();await action('spot').click();if(b==='01')await page.screenshot({path:info.outputPath('exterior-banksman.png')});await action('load',b).click();await expect(root).toHaveAttribute('data-transport','flatbed');await action('travel',b).click();await expect(root).toHaveAttribute('data-transport','crossing');await page.screenshot({path:info.outputPath('exterior-crossing-'+b+'.png')});await action('hold').click();await expect(root).toHaveAttribute('data-transport','stadium');await action('spot').click();await action('deliver',b).click();}
 await page.screenshot({path:info.outputPath('exterior-two-runs.png')});
 await action('exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-stadium-exterior');
 await expect(root.locator('.sx-stats').first()).toContainText('2/10');
 for(let i=0;i<4;i++)await action('assist').click();await expect(root).toHaveAttribute('data-phase','arrival-build');
 const fit=async(p:typeof IN_SEGMENTS[number])=>{await action('count',String(p.count)).click();await action('turn',p.turn).click();await action('fit',p.id).click();};
 for(const p of IN_SEGMENTS)await fit(p);await expect(root).toHaveAttribute('data-phase','arrival');await page.screenshot({path:info.outputPath('exterior-arrival.png')});
 await action('advance').click();for(const p of CHANGES){await action('remove',p.id).click();await fit(OUT_SEGMENTS.find(q=>q.replacement&&q.zone===p.zone)!);}
 await expect(root).toHaveAttribute('data-phase','egress');await page.screenshot({path:info.outputPath('exterior-egress.png')});await action('advance').click();
 for(const p of OUT_SEGMENTS)await action('remove',p.id).click();await expect(root).toHaveAttribute('data-phase','return');
 for(const b of ['01','02']){await action('batch',b).click();await action('spot').click();await action('return',b).click();}for(let i=0;i<4;i++)await action('assist-return').click();await expect(root).toHaveAttribute('data-phase','complete');await expect(root.locator('.sx-result')).toContainText('100/100');await page.screenshot({path:info.outputPath('exterior-complete.png')});await action('exit').click();await expect(page.locator('#screen-workshop')).toBeVisible();expect(errors).toEqual([]);
});
