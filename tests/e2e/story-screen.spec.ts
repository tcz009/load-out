import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Story mode on a phone: the picture never scrolls away while you work, and what to press next is straight under it. */
test('story mode keeps the picture in sight and the next thing to press on the screen',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day'),action=(id:string)=>job.locator('[data-tour-action="'+id+'"]');await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 const was=page.viewportSize()!,sizes=[[390,844],[375,667],[320,568],[844,390],[667,375]] as const;
 const look=async(name:string)=>{for(const [width,height] of sizes){await page.setViewportSize({width,height});await page.waitForTimeout(350);
   const seen=await job.evaluate(root=>{root.scrollTop=0;const shown=(e:HTMLElement)=>e.offsetParent!==null&&!(e as HTMLButtonElement).disabled,main=[...root.querySelectorAll<HTMLElement>('[data-tour-action="advance"],[data-tour-action="crew"],[data-tour-action="diagnose"],[data-tour-action="repair"],[data-tour-action="story-check"]')].find(shown)!;
    const box=(e:Element)=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};},first=box(main);main.scrollIntoView({block:'nearest'});const b=box(main),v=box(root.querySelector('.tour-view')!),hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2);
    return {what:main.textContent,first,b,picture:Math.min(v.bottom,innerHeight)-Math.max(v.top,0),hit:hit===main||main.contains(hit),wide:root.scrollWidth-root.clientWidth,h:innerHeight};});
   const at=name+' '+width+'x'+height+' '+JSON.stringify(seen);expect(seen.picture,'picture '+at).toBeGreaterThan(height>480?190:170);expect(seen.hit,'covered '+at).toBe(true);expect(seen.b.bottom,'off the bottom '+at).toBeLessThanOrEqual(height+1);expect(seen.wide,'sideways '+at).toBeLessThanOrEqual(1);
   if(width===390)expect(seen.first.bottom,'has to be scrolled to '+at).toBeLessThanOrEqual(height);
   await job.evaluate(root=>{root.scrollTop=0;});await info.attach('story-'+name+'-'+width+'.jpg',{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});}
  await page.setViewportSize(was);await page.waitForTimeout(200);};
 const press=async(id:string)=>{const b=action(id);await expect(b).toBeEnabled({timeout:90000});await b.click();},phase=(p:string)=>expect(job).toHaveAttribute('data-phase',p,{timeout:30000}),free=()=>expect(job.locator('[data-tour="open-story"]')).toBeEnabled({timeout:90000});
 await press('open-story');await expect(job).toHaveAttribute('data-story-phase','build');await free();await look('1-build');
 await press('crew');await press('advance');await phase('minor-arrival');await free();await press('advance');await phase('minor-load');await free();await look('2-load');
 await press('crew');await press('advance');await phase('minor-ready');await press('advance');await phase('minor-live');await free();await look('3-fault');
 await press('diagnose');await job.getByRole('button',{name:/matching spare/}).click();await press('advance');await phase('minor-pack');await press('crew');await press('advance');await phase('minor-dispatch');await press('advance');
 await expect(job).toHaveAttribute('data-story-phase','handover');await free();await look('4-between-shows');
 await press('story-check');await expect(job).toHaveAttribute('data-act','act2');await free();await press('advance');await phase('minor-load');await free();
 // One case is offered at a time: move them by hand until the trunk comes up.
 const choices=job.locator('[data-tour="choices"]'),seen:string[]=[];
 for(let i=0;i<8;i++){const now=(await choices.textContent())??'';seen.push(now);if(now.includes('Stands trunk'))break;await choices.locator('[data-tour-action="select"]').first().click();await job.locator('[data-tour="manual"]').click();await expect(choices).not.toHaveText(now,{timeout:60000});await free();}
 expect(seen.at(-1)).toContain('Stands trunk');expect(seen.join(' ')).not.toMatch(/drum/i);
});
