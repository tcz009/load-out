import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});

test('a phone is sent the small pictures, every one draws, and the old names still answer',async({page,request},info)=>{
 test.setTimeout(240_000);const sent=new Map<string,number>(),bad:string[]=[];
 page.on('response',async r=>{const path=new URL(r.url()).pathname;if(!/\.(png|webp|glb)$/.test(path))return;if(!r.ok())bad.push(r.status()+' '+path);sent.set(path,Number(r.headers()['content-length']??0));});
 page.on('console',m=>{if(/texture|webp/i.test(m.text())&&['error','warning'].includes(m.type()))bad.push(m.text());});
 await boot(page);await page.waitForTimeout(1500);
 console.log('front page pictures '+[...sent].filter(([p])=>!p.endsWith('.glb')).reduce((n,[,b])=>n+b,0)+' bytes');
 await openWorkshopJob(page,'open-kit-showroom');const root=page.locator('.ks-root'),stage=root.locator('.ks-stage');await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});
 // Models whose own textures were repacked: a screen, timber and a printed label.
 for(const [kind,id] of [['blueprint','led-cabinet-500'],['blueprint','screen-tv-55'],['blueprint','flooring-pedestrian-sheet']]){
  await root.locator('[data-kind=all]').click();await root.locator('input').fill(id);await root.locator('[data-key="'+kind+':'+id+'"]').click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});await page.waitForTimeout(500);await page.screenshot({path:info.outputPath(id+'.png')});
  expect([...sent.keys()].some(p=>p.endsWith('/'+id+'.glb')),id).toBe(true);
 }
 await root.locator('input').fill('');for(let i=0;i<6;i++){await root.locator('.ks-card').nth(i*8).scrollIntoViewIfNeeded();await page.waitForTimeout(150);}
 const broken=await page.locator('img').evaluateAll(all=>(all as HTMLImageElement[]).filter(i=>i.complete&&i.currentSrc&&!i.naturalWidth).map(i=>i.currentSrc));expect(broken).toEqual([]);
 expect([...sent.keys()].filter(p=>/\/assets\/.*\.png$/.test(p))).toEqual([]);expect(bad).toEqual([]);
 // Somebody with yesterday's page open still asks for these.
 for(const old of ['blueprint-kit/images/box-2.png','festival-kit/images/band-drumkit.png','ui/field-to-festival-preview.png','brand/cockney-entertainment-gold.png']){const r=await request.get('/assets/'+old);expect(r.status(),old).toBe(200);expect((await r.body()).subarray(1,4).toString()).toBe('PNG');}
});
