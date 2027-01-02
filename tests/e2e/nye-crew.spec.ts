import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {byHand,put,saved,told} from './wheelie-player';
test.use({serviceWorkers:'block'});
const open=async(page:Page)=>{await openWorkshopJob(page,'open-nye-crew');const root=page.getByTestId('nye-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});return root;};
test('Big Wheelie by hand: a light off the truck, one into its pod, and back where it was left',async({page},info)=>{
 test.setTimeout(900000);await boot(page);const root=await open(page),view=root.locator('.nye-view');
 // A new shift: the early crew have three trucks off and half the pods filled.
 await expect(root).toHaveAttribute('data-phase','unload');await expect(root).toHaveAttribute('data-manual','0');await expect(view).toHaveAttribute('data-trucks','4',{timeout:60000});
 await byHand(page,t=>t.at?.kind==='push',120000);await page.screenshot({path:info.outputPath('push-from-truck.png')});
 await byHand(page,t=>+t.data.manual>=1,300000);
 // The first light into its pod: take hold, line it up, over the sill, brake on.
 await root.locator('[data-nye-action=exit]').click();await expect(root).toHaveCount(0);await put(page,saved('classic','pods'));await open(page);
 /* The brake holds at the edge first, until their own number is nearly there. */const at=(await byHand(page,t=>t.at?.kind==='push'&&t.at.to!=='THE EDGE',200000)).at!;expect(at.to).toMatch(/^POD \d\d$/);
 await byHand(page,t=>+t.data.manual>=1,300000);const pods=+(await told(page)).data.pods;expect(pods).toBeGreaterThanOrEqual(1);await page.screenshot({path:info.outputPath('in-the-pod.png')});
 // Leave, load the page afresh, and carry on from there.
 await root.locator('[data-nye-action=exit]').click();await expect(root).toHaveCount(0);await page.reload();await boot(page);await open(page);
 await expect(root).toHaveAttribute('data-phase','pods');await expect(root).toHaveAttribute('data-manual','1');expect(+(await told(page)).data.pods).toBeGreaterThanOrEqual(pods);
});
test('Big Wheelie, the end of the night: midnight, the last lights home and all four trucks away',async({page},info)=>{
 test.setTimeout(900000);await boot(page);await put(page,saved('classic','ready'));const root=await open(page),view=root.locator('.nye-view');
 await byHand(page,t=>t.phase==='show',200000);await expect(view).toHaveAttribute('data-rendered-show','true');
 // From the river wall every pod comes on. Nothing to steer, and it can be skipped.
 await expect(view).toHaveAttribute('data-view','wall',{timeout:90000});await expect(root.locator('.bw-foot')).toBeHidden();await page.screenshot({path:info.outputPath('wall.png')});await root.locator('.end-skip').click();
 await expect(view).toHaveAttribute('data-view','wheel',{timeout:90000});await page.screenshot({path:info.outputPath('midnight.png')});
 await byHand(page,t=>t.phase==='strike',90000);await expect(view).toHaveAttribute('data-view','platform');
 // The crew can have any move, or the lot, and you can have it back.
 const next=root.locator('[data-pt=crew-next]'),whole=root.locator('[data-pt=crew-whole]');await expect(root).toHaveAttribute('data-crew','false');await next.click();await expect(root).toHaveAttribute('data-crew','true');await expect(next).toBeDisabled();
 await whole.click();await expect(whole).toHaveAttribute('aria-pressed','true');await whole.click();await expect(root).toHaveAttribute('data-crew','false');await expect(next).toBeEnabled();
 for(const [phase,left] of [['strike',2],['pack',3]] as const){
  await root.locator('[data-nye-action=exit]').click();await expect(root).toHaveCount(0);await put(page,saved('classic',phase,left));await open(page);await expect(root).toHaveAttribute('data-phase',phase);
  for(let i=0;i<3&&await root.locator('[data-pt=crew-speed]').getAttribute('aria-label')!=='Crew speed 3 times';i++)await root.locator('[data-pt=crew-speed]').click();
  await whole.click();await expect(root).not.toHaveAttribute('data-phase',phase,{timeout:200000});
 }
 await expect(root).toHaveAttribute('data-packed','32');await expect(root).toHaveAttribute('data-phase','complete',{timeout:200000});await expect(root).toHaveAttribute('data-sent','4');await expect(root).toHaveAttribute('data-crew','false');// Jim comes round in the last pod, steps off, and anybody in a hurry can skip him.
 const skip=root.locator('.end-skip');await expect(skip).toBeVisible({timeout:60000});await page.screenshot({path:info.outputPath('all-away.png')});await skip.click();await expect(skip).toBeHidden();await expect(root).toHaveAttribute('data-phase','complete');
 expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);await root.locator('[data-nye-action=exit]').click();await expect(root).toHaveCount(0);
});
test('Big Wheelie controls: nothing covers anything, upright and sideways',async({page},info)=>{
 test.setTimeout(240000);await boot(page,{folded:true});await put(page,saved('classic','pods'));const root=await open(page),fold=root.locator('.glass-crew'),row=root.locator('.pt-crew .crew-bar'),SIZES=[[390,844],[375,667],[844,390],[320,568],[667,375]] as const;
 const edge=['.bw-title','[data-nye-action=exit]','.job-guide-button','.bw-say','.nye-status','.vt-manifest'],hands=['.sp-stick','.sp-info','.sp-spray'];
 const look=async(names:string[],width:number,height:number,pop='')=>{
  const boxes=await root.evaluate((r,names)=>names.map(q=>{const b=r.querySelector(q)!.getBoundingClientRect();return {q,l:b.left,t:b.top,r:b.right,b:b.bottom};}),names);
  for(const b of boxes){expect(b.l,b.q).toBeGreaterThanOrEqual(0);expect(b.t,b.q).toBeGreaterThanOrEqual(0);expect(b.r,b.q).toBeLessThanOrEqual(width);expect(b.b,b.q).toBeLessThanOrEqual(height);}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j],over=Math.min(a.r,b.r)-Math.max(a.l,b.l)>1&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>1;expect(over,width+'x'+height+' '+a.q+' over '+b.q).toBe(false);}
  // The person and their light are in the middle: nothing stays there. Only the crew buttons may, for the few seconds after a tap on Crew.
  for(const b of boxes)if(b.q!==pop)expect(b.l<width*.5&&b.r>width*.5&&b.t<height*.7&&b.b>height*.42,width+'x'+height+' '+b.q+' over the work').toBe(false);
 };
 for(const [width,height] of SIZES){
  await page.setViewportSize({width,height});await expect.poll(async()=>(await told(page)).at?.kind??'').not.toBe('');await expect(row).toBeHidden();
  await look([...edge,...hands,'.glass-crew'],width,height);await page.screenshot({path:info.outputPath('controls-'+width+'.png')});
  await fold.click();await expect(row).toBeVisible();await look([...edge,...hands,'.pt-crew .crew-bar'],width,height,'.pt-crew .crew-bar');await fold.click();await expect(row).toBeHidden();
 }
 // The crew have the whole job: their buttons stay out, at the bottom, and clear of the people.
 await fold.click();await root.locator('[data-pt=crew-whole]').click();await expect(root).toHaveAttribute('data-turn','whole');
 for(const [width,height] of SIZES){await page.setViewportSize({width,height});await expect(row).toBeVisible();await expect(root.locator('.sp-stick')).toBeHidden();await look([...edge.filter(q=>q!=='.bw-say'),'.pt-crew .crew-bar'],width,height);await page.screenshot({path:info.outputPath('crew-have-it-'+width+'.png')});}
 await root.locator('[data-pt=crew-whole]').click();await expect(root).toHaveAttribute('data-turn','you',{timeout:30000});await expect(root.locator('.sp-stick')).toBeVisible();
});
