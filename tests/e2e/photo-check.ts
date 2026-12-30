import {expect,type Locator,type Page} from '@playwright/test';
/** End of shift photo: a clean picture of the site comes up, fits both ways round, saves, and goes away again. */
export const photo=async(page:Page,s:Locator,info:{outputPath(name:string):string})=>{
 const b=s.locator('[data-shift-photo]:visible');await b.click({timeout:30000});const box=page.locator('dialog.shift-photo'),img=box.locator('img'),save=box.locator('[data-do=save]');await expect(save).toBeEnabled({timeout:15000});
 await expect.poll(()=>img.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(300);
 /* a real picture, not a blank one: plenty of different colours in it */expect(await img.evaluate(e=>{const c=document.createElement('canvas');c.width=c.height=48;const x=c.getContext('2d')!;x.drawImage(e as HTMLImageElement,0,0,48,40);const d=x.getImageData(0,0,48,40).data,set=new Set<number>();for(let i=0;i<d.length;i+=4)set.add((d[i]>>4)<<8|(d[i+1]>>4)<<4|d[i+2]>>4);return set.size;})).toBeGreaterThan(25);
 const was=page.viewportSize()!;for(const [width,height] of [[390,844],[844,390]]){await page.setViewportSize({width,height});for(const e of [img,save,box.locator('[data-do=back]')]){const r=(await e.boundingBox())!;expect(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,'photo fits '+width+'x'+height).toBe(true);}await page.screenshot({path:info.outputPath('photo-'+width+'.png')});}await page.setViewportSize(was);
 const got=page.waitForEvent('download');await save.click();const file=await got;expect(file.suggestedFilename()).toMatch(/^LOAD-OUT-.+\.jpg$/);await file.saveAs(info.outputPath('photo.jpg'));await box.locator('[data-do=back]').click();await expect(box).toHaveCount(0);await expect(b).toBeVisible();
};
