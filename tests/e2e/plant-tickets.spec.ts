import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {begin,courseFor,step,type Stage,type TicketId} from '../../src/plant/training';
import {solveGoal} from '../plant-course-replay';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
async function play(page:Page,id:TicketId,stage:Stage){
 const root=page.locator('.plant-yard');
 await root.locator('[data-ticket="'+id+'"][data-plant-stage="'+stage+'"]').click({timeout:20_000});
 await expect(root).toHaveAttribute('data-mode','course');
 await expect(root.locator('canvas')).toBeVisible();
 await expect.poll(async()=>Number((await root.locator('canvas').getAttribute('data-draw-calls'))??'9999')).toBeLessThan(120);
 const c=courseFor(id,stage);let r=begin(c);
 const key:Record<string,string>={left:'ArrowLeft',right:'ArrowRight',forward:'ArrowUp',back:'ArrowDown',raise:'r',lower:'f',extend:'e',retract:'q','turn-left':'z','turn-right':'x'};
 let tapped=false;
 await root.locator('[data-plant-action=check]').click({timeout:20_000});r=step(c,r,'check');
 for(let count=0;count<c.goals.length;count++){
  for(const a of solveGoal(c,r)){
   // Exercise pointer controls once per actual course and keyboard shortcuts for
   // the remaining legal moves. Both dispatch the same in-game action handler.
   if(key[a]&&tapped)await page.keyboard.press(key[a]);else{await root.locator('[data-plant-action="'+a+'"]').click({timeout:20_000});if(key[a])tapped=true;}
   r=step(c,r,a);
  }
  await expect(root).toHaveAttribute('data-index',String(count+1));
  if(id==='height'&&c.goals[count].pose.height>0){
   await expect(root).toHaveAttribute('data-pose',Object.values(c.goals[count].pose).join(','));
   if(stage==='assessment'&&count===1)await page.screenshot({path:test.info().outputPath('height-elevated.png')});
  }
  if(id==='crane'&&stage==='assessment'&&count===0)await page.screenshot({path:test.info().outputPath('crane-hook-load.png')});
 }
 await expect(root).toHaveAttribute('data-result','pass');
 await expect(root).toHaveAttribute('data-mistakes','0');
 await root.locator('[data-plant-ui=hub]').click({timeout:20_000});
}
test('Height assessment unlocks access platform tickets; mobile advanced course and career reload',async({page},info)=>{
 test.setTimeout(300_000);
 await boot(page);await openWorkshopJob(page,'open-plant-yard');
 const root=page.locator('.plant-yard');
 await expect(root).toHaveAttribute('data-mode','hub');
 // The hidden Home renderer must not compete with the training yard for GPU.
 const hiddenFrames=await page.evaluate(async()=>{
   const app=(window as any).__loadout,render=app.scene.render;
   let frames=0;app.scene.render=function(){frames++;return render.apply(this,arguments);};
   try{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return frames;}
   finally{app.scene.render=render;}
 });
 expect(hiddenFrames).toBe(0);
 await expect(root.locator('[data-plant-ticket]')).toHaveCount(6);
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=practice]')).toBeDisabled();
 await expect(root.locator('[data-ticket=cherry][data-plant-stage=practice]')).toBeDisabled();
 await expect(root.locator('[data-ticket=height][data-plant-stage=assessment]')).toBeDisabled();
 await play(page,'height','practice');await play(page,'height','assessment');
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=practice]')).toBeEnabled();
 await expect(root.locator('[data-ticket=cherry][data-plant-stage=practice]')).toBeEnabled();
 await play(page,'scissor','practice');await play(page,'scissor','assessment');
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=contract]')).toBeEnabled();
 await root.locator('[data-ticket=scissor][data-plant-stage=contract]').click({timeout:20_000});
 await root.locator('[data-plant-action=check]').click({timeout:20_000});
 await expect(root.locator('[data-plant-view]')).toHaveText('Isometric');
 await root.locator('[data-plant-ui=camera]').click({timeout:20_000});await expect(root.locator('[data-plant-view]')).toHaveText('Overhead');
 await root.locator('[data-plant-ui=camera]').click({timeout:20_000});await root.locator('[data-plant-ui=camera]').click({timeout:20_000});
 await page.screenshot({path:info.outputPath('scissor-advanced.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await root.locator('[data-plant-ui=hub]').click({timeout:20_000});
 await root.locator('[data-plant-ui=exit]').click({timeout:20_000});
 await expect(page.locator('#screen-workshop [data-action=open-plant-yard]')).toBeVisible();
 await page.locator('[data-action=nav-crew]').click();
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(2);
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);
 await page.locator('[data-action=nav-crew]').click();
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(2);
 await page.locator('.nav-item[data-nav=career]').click();
 await page.locator('#screen-career [data-action=open-plant-yard]').click();
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=contract]')).toBeEnabled();
 await page.screenshot({path:info.outputPath('plant-tickets-earned.png')});
});
test('Crane training and practical assessment unlock heavy shift and persist to Crew',async({page})=>{
 test.setTimeout(120_000);
 await boot(page);await page.locator('.nav-item[data-nav=career]').click();
 await page.locator('#screen-career [data-action=open-plant-yard]').click();
 const root=page.locator('.plant-yard');
 await expect(root.locator('[data-ticket=crane][data-plant-stage=practice]')).toBeEnabled();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=assessment]')).toBeDisabled();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeDisabled();
 await play(page,'crane','practice');await play(page,'crane','assessment');
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeEnabled();
 await root.locator('[data-plant-ui=exit]').click({timeout:20_000});
 await expect(page.locator('#screen-career [data-action=open-plant-yard]')).toBeVisible();
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);
 await page.locator('[data-action=nav-crew]').click();
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(1);
 await page.locator('#screen-crew [data-action=open-plant-yard]').click();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeEnabled();
});
