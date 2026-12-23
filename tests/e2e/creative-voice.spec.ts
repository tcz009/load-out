import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('event crew cues use exact approved caption once and written fallback for new order',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await page.evaluate(()=>{const audio=(window as any).__loadout.audio;audio.setSettings({voiceEnabled:false,subtitles:true,banterFrequency:'normal'});audio.stopVoice();});
 await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),action=(name:string,id?:string)=>root.locator('[data-ce-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 const voice=()=>page.evaluate(()=>(window as any).__loadout.audio.getVoiceState());
 const brief=root.locator('[data-ce=crew-brief]');
 await action('pick','set-power').click();await expect(brief).toContainText('Tap the bit of kit you want, mate.');
 await expect(brief).toHaveAttribute('data-hook','gaffer.v3.blueprint.select');await expect(brief).toContainText('APPROVED CUE');
 const first=await voice();expect(first.currentCaption).toBe('Tap the bit of kit you want, mate.');expect(first.textOnly).toBe(true);
 await page.evaluate(()=>(window as any).__loadout.audio.stopVoice());
 await action('pick','set-power').click();const second=await voice();expect(second.currentCaption).toBeNull();
 // A managed order is a real action, but its bespoke wording has not been recorded.
 await action('place').click();await expect(root).toHaveAttribute('data-pending','1');await expect(brief).toHaveAttribute('data-hook','gaffer.v3.blueprint.order');await expect(brief).toContainText('CREW BRIEF · WRITTEN');
 expect((await voice()).currentCaption).toBeNull();
 const gates=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-briefs.v1')||'[]') as string[]);
 expect(gates.filter(x=>x.endsWith(':gaffer.v3.blueprint.select'))).toHaveLength(1);
 await page.reload();await boot(page);await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root.locator('[data-ce=crew-brief]')).toBeHidden();
});
