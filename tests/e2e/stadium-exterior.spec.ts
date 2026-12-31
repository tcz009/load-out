import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,outOfReach} from './helpers';
import {completeStationDelivery,completeStationReturn} from './station-manual-helper';
import {BATCHES,EXTERIOR_KEY,IN_SEGMENTS,CHANGES,OUT_SEGMENTS,crossingFor,exteriorStep,initialExterior,type Action} from '../../src/stadium-exterior/exterior-plan';
/** Ten loads delivered, by the job's own rules. */
function allIn(){let s=initialExterior();const go=(a:Action)=>{const r=exteriorStep(s,a);if(r.issue)throw new Error(r.issue);s=r.state;};for(const batch of BATCHES){const tag={batch,bay:batch};go({type:'spot'});go({type:'load',...tag});go({type:'travel',...tag});if(crossingFor(batch))go({type:'hold'});go({type:'spot'});go({type:'deliver',...tag});}return s;}
test('stadium exterior: ten runs, two drawings, all stock returned and saved',async({page},info)=>{
 test.setTimeout(900000);await page.emulateMedia({reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-stadium-exterior');const root=page.locator('.stadium-exterior');
 const action=(a:string,id?:string)=>root.locator('button[data-sx="'+a+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root.getByTestId('stadium-exterior-scene')).toBeVisible({timeout:45000});
 await page.screenshot({path:info.outputPath('exterior-yard.png')});
 await completeStationDelivery(page,0);
 await completeStationReturn(page,1);
 await action('exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-stadium-exterior');
 await expect(root.locator('.sx-stats').first()).toContainText('1/10');
 await completeStationDelivery(page,1);await page.screenshot({path:info.outputPath('exterior-two-physical-runs.png')});
 await action('exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-stadium-exterior');
 await expect(root.locator('.sx-stats').first()).toContainText('2/10');
 // The other eight are driven the same way, so carry on from a save with all ten in.
 await action('exit').click();await page.evaluate(([k,v])=>{localStorage.setItem(k,v);localStorage.removeItem('loadout.stadium-first-delivery.v1');},[EXTERIOR_KEY,JSON.stringify(allIn())] as const);await openWorkshopJob(page,'open-stadium-exterior');await expect(root).toHaveAttribute('data-phase','arrival-build');
 const fit=async(p:typeof IN_SEGMENTS[number])=>{await action('count',String(p.count)).click();await action('turn',p.turn).click();await action('fit',p.id).click();};
 for(const p of IN_SEGMENTS)await fit(p);await expect(root).toHaveAttribute('data-phase','arrival');await page.screenshot({path:info.outputPath('exterior-arrival.png')});
 await action('advance').click();for(const p of CHANGES){await action('remove',p.id).click();await fit(OUT_SEGMENTS.find(q=>q.replacement&&q.zone===p.zone)!);}
 await expect(root).toHaveAttribute('data-phase','egress');await page.screenshot({path:info.outputPath('exterior-egress.png')});await action('advance').click();
 for(const p of OUT_SEGMENTS)await action('remove',p.id).click();await expect(root).toHaveAttribute('data-phase','return');
 for(const b of ['01','02']){await action('batch',b).click();await action('spot').click();await action('return',b).click();}
 // The crew take the rest, and it costs nothing.
 await root.locator('[data-pt=crew-whole]').click();await expect(root).toHaveAttribute('data-phase','complete',{timeout:120000});await expect(root.locator('.sx-result')).toContainText('100/100');await page.screenshot({path:info.outputPath('exterior-complete.png')});await action('exit').click();await expect(page.locator('#screen-workshop')).toBeVisible();expect(errors).toEqual([]);
});
test('every button takes the finger while a machine is driven, both ways up',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-stadium-exterior');const root=page.locator('.stadium-exterior');
 await expect(root.getByTestId('stadium-exterior-scene')).toBeVisible({timeout:45000});await root.locator('[data-pt=crew-next]').click();await expect(root.locator('.pt-drive')).toBeVisible({timeout:60000});
 // Upright the rest scrolls behind the stick and levers, so only sideways has everything on one screen.
 for(const [width,height] of [[844,390],[667,375],[390,844],[390,664],[320,568]] as const){await page.setViewportSize({width,height});await expect(root.locator('.pt-crew button')).toHaveCount(3);const side=width>height;
  await expect.poll(async()=>[...await outOfReach(page,'.stadium-exterior :is(.pt-crew,.pt-mid,.pt-trim,.sx-head) button'+(side?',.stadium-exterior [data-pt=view]':'')),
   ...await page.evaluate(()=>{const out:string[]=[],r=document.querySelector('.stadium-exterior')!;
    for(const b of r.querySelectorAll<HTMLElement>('.pt-drive button,[data-pt=view]')){const s=b.getBoundingClientRect();if(b.checkVisibility()&&(s.width<43.9||s.height<43.9))out.push((b.ariaLabel??b.textContent)+' only '+s.width+' by '+s.height);}
    for(const q of ['.pt-stick','.pt-lift']){const s=r.querySelector(q)!.getBoundingClientRect();if(s.left<0||s.right>innerWidth||s.bottom>innerHeight)out.push(q+' off the screen');}
    const words=r.querySelector('.sx-manual-status')!.getBoundingClientRect();if(words.bottom>r.querySelector('.pt-drive')!.getBoundingClientRect().top&&innerHeight>innerWidth)out.push('the words are behind the stick');
    return out;})],{message:width+'x'+height,timeout:15000}).toEqual([]);
  if(height!==375)await info.attach('driving-'+width+'x'+height,{body:await page.screenshot({type:'jpeg',quality:85}),contentType:'image/jpeg'});}
});
