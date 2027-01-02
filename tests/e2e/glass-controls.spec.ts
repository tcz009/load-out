import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/* Tommy, 2 January: "maybe making them translucent. We wanna see as much of the screen as possible." Fizzy Pop first. */
const SIZES=[[390,844],[844,390],[320,568],[667,375],[568,320]] as const;
const see=(l:Locator)=>l.evaluate(e=>Number(getComputedStyle(e).opacity));
const box=(l:Locator)=>l.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
const open=async(page:Page)=>{
 await boot(page,{folded:true});await openWorkshopJob(page,'open-fizzy-pop-run');const s=page.locator('.restock-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 await s.locator('[data-rs=action]').click();await expect(s).toHaveAttribute('data-phase','ready',{timeout:120000});await s.locator('[data-rs=action]').click();await expect(s).toHaveAttribute('data-driving','true',{timeout:30000});return s;
};
test('see-through controls: fade, come back, and every size keeps a full thumb',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const s=await open(page),stick=s.locator('.pt-stick'),view=s.locator('[data-rs=view]'),row=s.locator('.pt-crew'),fold=s.locator('.glass-crew');
 const shot=async(name:string)=>{const path=info.outputPath(name+'.jpg');await page.screenshot({path,type:'jpeg',quality:88});await info.attach(name+'.jpg',{path,contentType:'image/jpeg'});};
 for(const [w,h] of SIZES){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(500);
  await expect(row).toBeHidden();const r=await box(stick);await page.mouse.move(r.x+r.w/2,r.y+r.h/2);await page.mouse.down();await page.mouse.move(r.x+r.w/2,r.y+r.h/2-4);
  await expect(s).toHaveAttribute('data-awake','false',{timeout:15000});await expect.poll(()=>see(view)).toBeLessThan(.4);await expect.poll(()=>see(stick),'lit under the thumb').toBe(1);await expect(s).toHaveAttribute('data-words','small',{timeout:20000});await page.waitForTimeout(400);await shot('after-'+w+'x'+h);
  // The same moment with the old solid look, for a fair before and after.
  await s.evaluate(e=>{e.classList.remove('glass');e.dataset.words='fresh';});await page.waitForTimeout(500);await shot('before-'+w+'x'+h);await s.evaluate(e=>{e.classList.add('glass');e.dataset.words='small';});
  await page.mouse.up();await expect(s).toHaveAttribute('data-awake','true',{timeout:15000});await expect.poll(()=>see(view)).toBeGreaterThan(.8);
  const buttons=s.locator('.rs-head button:visible,.pt-drive button:visible'),at=await buttons.evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return {t:e.textContent??'',x:r.x,y:r.y,w:r.width,h:r.height};}));
  for(const b of at){expect(Math.min(b.w,b.h),b.t+' at '+w+'x'+h).toBeGreaterThanOrEqual(43.5);expect(b.x>=0&&b.y>=0&&b.x+b.w<=w&&b.y+b.h<=h,b.t+' on the screen at '+w+'x'+h).toBe(true);}
  for(const [i,a] of at.entries())for(const b of at.slice(i+1))expect(a.x+a.w<=b.x+.5||b.x+b.w<=a.x+.5||a.y+a.h<=b.y+.5||b.y+b.h<=a.y+.5,a.t+' lies on '+b.t+' at '+w+'x'+h).toBe(true);
  await fold.click();await expect(row).toBeVisible();const c=await box(row);expect(c.x>=0&&c.x+c.w<=w,'the three crew buttons fit').toBe(true);await page.waitForTimeout(300);await shot('crew-'+w+'x'+h);
  if(await fold.isVisible())for(const b of await row.locator('button').all()){const f=await box(fold),r=await box(b);expect(f.x+f.w<=r.x+.5||r.x+r.w<=f.x+.5||f.y+f.h<=r.y+.5||r.y+r.h<=f.y+.5,'Crew lies on its own row at '+w+'x'+h).toBe(true);}
  // A tap on the picture folds it again.
  await page.mouse.click(w*.5,h*.5);await expect(row).toBeHidden();
 }
 expect(errors).toEqual([]);
});
test('see-through controls: the crew buttons fold away, and stay out while the crew have it',async({page})=>{
 test.setTimeout(300000);const s=await open(page),row=s.locator('.pt-crew'),fold=s.locator('.glass-crew');
 await expect(row).toBeHidden();await fold.click();await expect(fold).toHaveAttribute('aria-expanded','true');await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-turn','whole');
 await page.waitForTimeout(7500);await expect(row,'one of them gives you the job back').toBeVisible();await s.locator('[data-pt=crew-whole]').click();await expect(s).toHaveAttribute('data-turn','you');await expect(row).toBeHidden({timeout:15000});
});
