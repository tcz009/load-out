import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {resolveCreativeVoice} from '../../src/game/creative-voice';
test.use({serviceWorkers:'block'});
test('event crew cues use exact approved captions once, even for collision feedback',async({page})=>{
 test.setTimeout(90000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await page.evaluate(()=>{const audio=(window as any).__loadout.audio;audio.setSettings({voiceEnabled:false,subtitles:true,banterFrequency:'normal'});audio.stopVoice();});
 await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),action=(name:string,id?:string)=>root.locator('[data-ce-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();await action('managed').click();await action('speed','0').click();
 const voice=()=>page.evaluate(()=>(window as any).__loadout.audio.getVoiceState());
 const brief=root.locator('[data-ce=crew-brief]');
 await expect.poll(async()=>!(await voice()).busy,{timeout:15000}).toBe(true);
 await action('pick','set-power').click();await expect(brief).toContainText('Tap the bit of kit you want, mate.');
 await expect(brief).toHaveAttribute('data-hook','gaffer.v3.blueprint.select');await expect(brief).toContainText('APPROVED CUE');
 const first=await voice();expect(first.currentCaption).toBe('Tap the bit of kit you want, mate.');expect(first.textOnly).toBe(true);
 await page.evaluate(()=>(window as any).__loadout.audio.stopVoice());
 await action('pick','set-power').click();const second=await voice();expect(second.currentCaption).toBeNull();
 // Confirm an actual managed order. If the approved bespoke recording
 // has been integrated, verify the exact audio delivery; otherwise it is written.
 await expect.poll(async()=>!(await voice()).busy,{timeout:15000}).toBe(true);
 await action('place').click();await expect(root).toHaveAttribute('data-pending','1');await expect(brief).toHaveAttribute('data-hook','gaffer.v3.blueprint.order');
 const order=resolveCreativeVoice('gaffer.v3.blueprint.order');await expect(brief).toContainText(order.brief);
 if(order.event){await expect(brief).toContainText('APPROVED CUE');expect((await voice()).currentEvent).toBe(order.event);}else{await expect(brief).toContainText('CREW BRIEF · WRITTEN');expect((await voice()).currentCaption).toBeNull();}
 await page.evaluate(()=>(window as any).__loadout.audio.stopVoice());
 // Reject a duplicate overlapping order without stock change. If its
 // exact new recording exists, verify the accepted ID; never substitute.
 await expect.poll(async()=>!(await voice()).busy,{timeout:15000}).toBe(true);await action('pick','set-power').click();await action('place').click();
 await expect(root).toHaveAttribute('data-pending','1');await expect(brief).toHaveAttribute('data-hook','gaffer.v3.blueprint.blocked');const blocked=resolveCreativeVoice('gaffer.v3.blueprint.blocked');await expect(brief).toContainText(blocked.brief);if(blocked.event){await expect(brief).toContainText('APPROVED CUE');expect((await voice()).currentEvent).toBe(blocked.event);}else{await expect(brief).toContainText('CREW BRIEF · WRITTEN');expect((await voice()).currentCaption).toBeNull();}
 const gates=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-briefs.v1')||'[]') as string[]);
 expect(gates.filter(x=>x.endsWith(':gaffer.v3.blueprint.select'))).toHaveLength(1);
 await page.reload();await boot(page);await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root.locator('[data-ce=crew-brief]')).toBeHidden();
});
