import {openWorkshopJob} from './helpers';
import { expect,test } from '@playwright/test';
import { LED_GROUND_STEPS,LED_FLOWN_STEPS } from '../../src/led/led-rigging-kit';
for(const mode of ['ground','flown'] as const)test('LED rig '+mode+' from individual hardware to powered wall',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await openWorkshopJob(page,mode==='ground'?'open-led-ground-stack':'open-led-flown');
 const root=page.locator('.lt-shift');await expect(root).toHaveAttribute('data-rig-mode',mode,{timeout:60000});
 await expect(root).toHaveAttribute('data-led-art','glb');
 const steps=mode==='ground'?LED_GROUND_STEPS:LED_FLOWN_STEPS;
 const support=async(start:number,end:number)=>{for(let i=start;i<end;i++){
  await root.locator('[data-lt=support][data-id="'+steps[i].id+'"]').click();await expect(root).toHaveAttribute('data-support-count',String(i+1));
 }};
 await root.locator('[data-lt=support]:not([data-id="'+steps[0].id+'"])').first().click();
 await expect(root).toHaveAttribute('data-support-count','0');
 await support(0,mode==='ground'?10:6);
 await expect(root).toHaveAttribute('data-phase','build');
 const order=mode==='ground'?['B1','B2','B3','B4','A1','A2','A3','A4']:['A1','A2','A3','A4','B1','B2','B3','B4'];
 for(const [i,id] of order.entries()){await root.getByRole('button',{name:'Cabinet '+id,exact:true}).click();await expect(root).toHaveAttribute('data-built',String(i+1));}
 if(mode==='ground'){await expect(root).toHaveAttribute('data-phase','support');await support(10,18);}
 await expect(root).toHaveAttribute('data-phase','link');
 await page.screenshot({path:info.outputPath(mode+'-rear.png')});
 for(const [i,id] of ['A1','A2','A3','A4','B4','B3','B2','B1'].entries()){await root.getByRole('button',{name:'Cabinet '+id,exact:true}).click();await expect(root).toHaveAttribute('data-links',String(i+1));}
 await root.getByRole('button',{name:'Power on'}).click();await expect(root).toHaveAttribute('data-phase','ready');
 await page.screenshot({path:info.outputPath(mode+'-powered.png')});
 const overlaps=await page.evaluate(()=>{const caption=document.querySelector<HTMLElement>('#gaffer-subtitle'),footer=document.querySelector('.lt-shift footer');return !!(caption&&footer&&caption.dataset.visible==='true'&&caption.getBoundingClientRect().bottom>footer.getBoundingClientRect().top);});
 expect(overlaps).toBe(false);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Build again'}).click();await expect(root).toHaveAttribute('data-support-count','0');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);
});
