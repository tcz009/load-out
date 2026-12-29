import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {begin,courseFor,step,type Action,type TicketId} from '../../src/plant/training';
import {solveGoal} from '../plant-course-replay';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('native machines and articulated tool positions in the real plant training yard',async({page},info)=>{
 test.setTimeout(210000);await page.setViewportSize({width:390,height:844});await boot(page);
 await page.evaluate(()=>localStorage.setItem('loadout.plant-tickets.v1',JSON.stringify({height:{practice:{bestMistakes:0,plays:1},assessment:{bestMistakes:0,plays:1}}})));
 await openWorkshopJob(page,'open-plant-yard');const root=page.locator('.plant-yard');
 const models:Record<TicketId,string>={height:'site-mobile-tower + crew',forklift:'F25',telehandler:'T9',scissor:'site-scissor-lift',cherry:'v3-boom-lift',crane:'v3-heavy-mobile-crane'};
 // The forklift and scissor lift are driven: tests/e2e/driven-tickets.spec.ts plays them.
 for(const id of ['height','telehandler','cherry','crane'] as TicketId[]){
  await root.locator('[data-ticket="'+id+'"][data-plant-stage=practice]').click();const canvas=root.locator('canvas');
  await expect(canvas).toHaveAttribute('data-art-ready','true',{timeout:60000});await expect(canvas).toHaveAttribute('data-machine-art',models[id]);
  await expect.poll(async()=>Number(await canvas.getAttribute('data-draw-calls'))).toBeLessThan(120);
  const c=courseFor(id,'practice');let r=begin(c);
  await root.locator('[data-plant-action=check]').click();r=step(c,r,'check');
  const before=await canvas.getAttribute('data-tool-position');const goalIndex=(id==='height'||id==='telehandler')?1:0;
  const key:Partial<Record<Action,string>>={left:'ArrowLeft',right:'ArrowRight',forward:'ArrowUp',back:'ArrowDown',raise:'r',lower:'f',extend:'e',retract:'q','turn-left':'z','turn-right':'x'};
  for(let i=0;i<=goalIndex;i++){
   const actions=solveGoal(c,r);for(const a of actions){if(i===goalIndex&&a==='confirm')break;const k=key[a];if(k)await page.keyboard.press(k);else await root.locator('[data-plant-action="'+a+'"]').click();r=step(c,r,a);}
  }
  await expect.poll(()=>canvas.getAttribute('data-tool-position')).not.toBe(before);
  await expect(root.locator('[data-plant-message]')).toContainText('Target aligned');
  await page.screenshot({path:info.outputPath('plant-'+id+'-native.png')});
  await root.locator('[data-plant-action=confirm]').click();await expect(root).toHaveAttribute('data-index',String(goalIndex+1));
  await root.locator('[data-plant-ui=hub]').click();
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
