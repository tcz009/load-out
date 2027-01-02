import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';

test.use({serviceWorkers:'block'});

const sizes=[{width:320,height:568},{width:844,height:390}];
async function layout(page:Page,root:Locator,view:Locator,panel:Locator,cameras:Locator){
 const viewport=page.viewportSize()!;
 const box=await view.boundingBox(),consoleBox=await panel.boundingBox(),canvas=await view.locator('canvas').boundingBox();
 expect(box).not.toBeNull();expect(consoleBox).not.toBeNull();expect(canvas).not.toBeNull();
 for(const r of [box!,consoleBox!,canvas!]){
  expect(r.x).toBeGreaterThanOrEqual(-1);
  expect(r.y).toBeGreaterThanOrEqual(-1);
  expect(r.x+r.width).toBeLessThanOrEqual(viewport.width+1);
  expect(r.y+r.height).toBeLessThanOrEqual(viewport.height+1);
 }
 expect(canvas!.width).toBeGreaterThanOrEqual(160);
 expect(canvas!.height).toBeGreaterThanOrEqual(160);
 expect(consoleBox!.height).toBeGreaterThanOrEqual(120);
 if(viewport.width<viewport.height){expect(box!.y+box!.height).toBeLessThanOrEqual(consoleBox!.y+1);}
 else {expect(box!.x+box!.width).toBeLessThanOrEqual(consoleBox!.x+1);}
 expect(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBeTruthy();
 expect(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBeTruthy();
 expect(await cameras.count()).toBeGreaterThanOrEqual(3);
 for(const camera of await cameras.all()){
  const b=await camera.boundingBox();expect(b).not.toBeNull();
  expect(b!.height).toBeGreaterThanOrEqual(44);
  expect(b!.width).toBeGreaterThanOrEqual(44);
 }
}
async function reachable(button:Locator,panel:Locator){
 await button.scrollIntoViewIfNeeded();
 const b=await button.boundingBox(),p=await panel.boundingBox();
 expect(b).not.toBeNull();expect(p).not.toBeNull();
 expect(b!.y).toBeGreaterThanOrEqual(p!.y-1);
 expect(b!.y+b!.height).toBeLessThanOrEqual(p!.y+p!.height+1);
}

test('Own Your Event preserves preview and scrollable controls on narrow portrait and short landscape',async({page},info)=>{
 test.setTimeout(120000);await page.setViewportSize(sizes[0]);await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),view=root.locator('.ce-view'),panel=root.locator('.ce-panel');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 // An empty field starts with what is of use there, and nothing that would do nothing.
 for(const size of [{width:390,height:844},...sizes]){await page.setViewportSize(size);await page.waitForTimeout(100);
  const shown=await root.evaluate(e=>[...e.querySelectorAll<HTMLElement>('button,select,input,summary')].filter(b=>{const r=b.getBoundingClientRect();return b.checkVisibility()&&r.width>0&&r.bottom>0&&r.top<innerHeight;}).filter(b=>!b.closest('.ce-management,.ce-starters,.ce-milestones')&&(!b.closest('.ce-build')||b.getBoundingClientRect().top<b.closest('.ce-build')!.getBoundingClientRect().bottom)).map(b=>b.textContent!.trim().slice(0,30)));
  expect(shown.length,size.width+'x'+size.height+': '+shown.join(', ')).toBeLessThanOrEqual(16);
  await expect(root.locator('[data-ce-action=undo]')).toBeHidden();await expect(root.locator('[data-ce-action=focus]')).toBeHidden();await expect(root.locator('[data-ce-action=career]')).toBeHidden();
  // Two plain buttons, there and back: neither depends on how far the list is scrolled.
  await root.locator('[data-ce-action=nav-manage]').click();await expect(root.locator('.ce-management')).toBeInViewport();await expect(root.locator('[data-ce=manage-help]')).toBeInViewport();
  await root.locator('[data-ce-action=nav-build]').click();await expect(root.locator('[data-ce-action=nav-build]')).toBeInViewport({ratio:.9});await expect(root.locator('[data-ce-action=nav-manage]')).toBeInViewport({ratio:.9});
  // The bottom row stays on the phone with the choices open.
  await openSetup(page);const go=await root.locator('[data-ce-action=go]').boundingBox();expect(go!.y+go!.height,size.width+'x'+size.height).toBeLessThanOrEqual(size.height);await root.locator('.ce-setup>summary').click();}
 // With something built, every way to look at it is there, and the way back.
 await root.locator('[data-ce-action=guide]').click();await root.locator('[data-ce-action=confirm-target]').click();await expect(root).toHaveAttribute('data-items','1',{timeout:60000});await expect(root).toHaveAttribute('data-busy','false',{timeout:60000});await expect(root.locator('[data-ce-action=undo]')).toBeVisible();
 for(const size of sizes){
  await page.setViewportSize(size);
  await page.waitForTimeout(100);
  await layout(page,root,view,panel,root.locator('.ce-tools button:visible'));
  await reachable(root.locator('[data-ce-action=go]'),panel);
  await page.screenshot({path:info.outputPath('own-event-'+size.width+'x'+size.height+'.png')});
 }
});

test('Field to Festival preserves preview and independent place control on narrow portrait and short landscape',async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize(sizes[0]);await boot(page);await openWorkshopJob(page,'open-field-to-festival');
 const root=page.getByTestId('field-to-festival'),view=root.getByTestId('field-to-festival-view'),panel=root.locator('.f2f-panel');
 await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 await root.getByTestId('f2f-next').click();
 const place=root.getByTestId('f2f-place-control');
 await expect(place).toBeVisible();
 for(const size of sizes){
  await page.setViewportSize(size);await page.waitForTimeout(100);
  await layout(page,root,view,panel,root.locator('.f2f-cameras button'));
  await reachable(place,panel);
  await page.screenshot({path:info.outputPath('field-festival-'+size.width+'x'+size.height+'.png')});
 }
 await place.click();await expect(root).toHaveAttribute('data-step','1');
});
