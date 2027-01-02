import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {boot,openWorkshopJob} from './helpers';
// Each on a machine of its own, and once is enough: what does not fit does not fit the second time either.
test.describe.configure({mode:'parallel',retries:0});
/** Words on the smallest phones: no two lie over one another or touch, none lie under a button, and none run into the edge of their own button. */
const faults=(page:Page,root:string)=>page.evaluate(q=>{
 type Box={x0:number;y0:number;x1:number;y1:number};const out:string[]=[],words:{e:HTMLElement;t:string;b:Box;s:number}[]=[],top=document.querySelector<HTMLElement>(q)!;
 const seen=(e:HTMLElement,b:Box):Box|null=>{let r={...b};for(let p:HTMLElement|null=e;p;p=p.parentElement){const c=getComputedStyle(p);if(c.overflowX!=='visible'||c.overflowY!=='visible'){const o=p.getBoundingClientRect();r={x0:Math.max(r.x0,o.left),y0:Math.max(r.y0,o.top),x1:Math.min(r.x1,o.right),y1:Math.min(r.y1,o.bottom)};}}r={x0:Math.max(r.x0,0),y0:Math.max(r.y0,0),x1:Math.min(r.x1,innerWidth),y1:Math.min(r.y1,innerHeight)};return r.x1-r.x0>2&&r.y1-r.y0>(b.y1-b.y0)*.6?r:null;};
 const walk=document.createTreeWalker(top,NodeFilter.SHOW_TEXT);for(let n=walk.nextNode();n;n=walk.nextNode()){const t=n.textContent!.trim(),e=n.parentElement!;if(!t||e.closest('svg,script,style')||!e.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
  const range=document.createRange();range.selectNodeContents(n);const s=parseFloat(getComputedStyle(e).fontSize);for(const r of range.getClientRects()){const m=(r.top+r.bottom)/2,b=seen(e,{x0:r.left,x1:r.right,/* the letters, not the line they stand on */y0:m-s*.42,y1:m+s*.42});if(b&&r.width>2)words.push({e,t:t.slice(0,26),b,s});}}
 // A card that scrolls under its own Start button, which stays at the bottom, is meant to.
 const stays=(e:Element)=>{for(let p:Element|null=e;p&&p!==top;p=p.parentElement)if(getComputedStyle(p).position==='sticky')return true;return false;};
 const over=(a:Box,b:Box,gap=0)=>[Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)+gap];
 words.forEach((a,i)=>{for(const c of words.slice(i+1)){if(a.e===c.e||stays(a.e)!==stays(c.e))continue;const [x,y]=over(a.b,c.b,.8);if(x>1&&y>0)out.push('"'+a.t+'" '+(y>1.6?'over':'touches')+' "'+c.t+'"');}});
 const buttons=[...top.querySelectorAll<HTMLElement>('button,a,select')].filter(e=>e.checkVisibility({visibilityProperty:true})).map(e=>({e,r:e.getBoundingClientRect()}));
 for(const w of words)for(const {e,r} of buttons){const b={x0:r.left,y0:r.top,x1:r.right,y1:r.bottom};if(e.contains(w.e)){const room=Math.min(w.b.x0-b.x0,b.x1-w.b.x1);if(room<3&&getComputedStyle(e).borderStyle!=='none')out.push('"'+w.t+'" '+room.toFixed(1)+' from the edge of its button');}else if(!w.e.contains(e)&&stays(e)===stays(w.e)){const box=seen(e,b),[x,y]=box?over(w.b,box):[0,0];if(x>1&&y>1)out.push('"'+w.t+'" under the button '+(e.getAttribute('aria-label')??e.textContent??'').trim().slice(0,24));}}
 return [...new Set(out)];},root);
const SMALL=[[320,568],[568,320],[667,375],[390,844]] as const;
const look=async(page:Page,name:string,root:string,sizes:readonly (readonly [number,number])[],info:TestInfo)=>{
 const found:string[]=[];for(const [width,height] of sizes){await page.setViewportSize({width,height});await page.waitForTimeout(900);let bad=await faults(page,root);for(let i=0;i<8&&bad.length;i++){await page.waitForTimeout(400);bad=await faults(page,root);}
  for(const f of bad){found.push(width+'x'+height+' '+f);console.log('FAULT '+name+' · '+width+'x'+height+' · '+f);}const file=name.replace(/\W+/g,'-')+'-'+width+'x'+height+'.png',at=info.outputPath(file);await page.screenshot({path:at});await info.attach(file,{path:at,contentType:'image/png'});}
 return found;};
const barrier=async(page:Page,job:string)=>{await page.addInitScript(()=>localStorage.setItem('loadout.steelshield.hands.v1','drive'));await seedBarrierPrerequisites(page,job);await boot(page);await openWorkshopJob(page,'open-barrier-shift');await expect(page.locator('.bc-hub-menu')).toBeVisible();};
test.beforeEach(async({page})=>{test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});});
test('words on a small phone: the barrier shifts',async({page},info)=>{await barrier(page,'arena-mega-exit');const bad=await look(page,'barrier shifts','.bc-hub-menu',SMALL,info);await page.setViewportSize({width:320,height:568});await page.locator('[data-logistics-job="arena-mega-exit"]').scrollIntoViewIfNeeded();bad.push(...await look(page,'barrier shifts lower','.bc-hub-menu',SMALL,info));expect(bad).toEqual([]);});
test('words on a small phone: Emergency Vehicle Access',async({page},info)=>{
 await barrier(page,'arena-mega-exit');await page.locator('[data-logistics-job="arena-mega-exit"]').click();const s=page.locator('.bl-shift');await expect(s.locator('.pt-crew button')).toHaveCount(3,{timeout:60000});await page.waitForTimeout(1500);
 const bad=await look(page,'emergency access start','.bl-shift',SMALL,info);await page.setViewportSize({width:390,height:844});console.log('PHASE '+await s.getAttribute('data-phase'));
 // The crew do it until half the names are up with a tick, then stand still.
 await s.locator('[data-pt=crew-whole]').click();await page.evaluate(()=>new Promise<void>((done,late)=>{const end=setTimeout(()=>late(new Error('no half built plan')),200000),t=setInterval(()=>{if(document.querySelectorAll('.bl-shift[data-phase=build] .bl-slot.fitted').length<3)return;clearInterval(t);clearTimeout(end);document.querySelector<HTMLElement>('.bl-shift [data-pt=crew-whole]')!.click();done();},30);}));
 await page.waitForTimeout(2500);await expect(s).toHaveAttribute('data-phase','build');await expect(s.locator('.bl-slot')).toHaveCount(10);
 bad.push(...await look(page,'emergency access plan','.bl-shift',SMALL,info));expect(bad).toEqual([]);
});
test('words on a small phone: LED Technician',async({page},info)=>{
 await boot(page);const bad:string[]=[];await openWorkshopJob(page,'open-led-technician');await expect(page.locator('.lt-shift')).toHaveAttribute('data-led-art','glb',{timeout:60000});await page.waitForTimeout(1500);bad.push(...await look(page,'led wall','.lt-shift',SMALL,info));expect(bad).toEqual([]);
});
for(const job of ['open-flooring-crew','open-seating-crew','open-power-crew','open-site-access','open-chippy-crew','open-empties','open-advanced-rigging','open-toilet-compound','open-rubbish-round','open-chair-clear-up','open-forklift-frenzy'] as const)test('words on a small phone: the shifts of '+job,async({page},info)=>{
 await boot(page);await openWorkshopJob(page,job);await expect(page.locator('#app')).toHaveClass(/has-overlay/,{timeout:50000});await page.waitForTimeout(3000);
 const root=await page.evaluate(()=>{const e=[...document.querySelectorAll<HTMLElement>('[role=dialog][aria-modal=true]')].find(e=>e.checkVisibility())!;e.dataset.reading='here';return '[data-reading=here]';});
 const bad=await look(page,job+' shifts',root,SMALL,info);
 // In to the first one: its own header, with the way back to the shifts.
 await page.setViewportSize({width:390,height:844});const first=page.locator(root).locator(':is([data-job]:not([disabled]),[data-se-job],[data-floor-job],[data-power-job],[data-shift-job],[data-contract-action=start],[data-em-action=start],[data-sa-shift],[data-shifts]:not([data-shifts=exit])):visible').first();
 if(!/forklift|toilet|rubbish|chair/.test(job)&&await first.count()){await first.click();await page.waitForTimeout(3000);bad.push(...await look(page,job+' at work',root,SMALL,info));}
 expect(bad).toEqual([]);
});
test('words on a small phone: what has to move first on a flatbed',async({page},info)=>{
 await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await page.evaluate(()=>(window as any).__loadout.forklift.startLevel(9));await page.waitForFunction(()=>{const f=(window as any).__loadout.forklift;return f.getDebugState().driver&&!f.warming;},undefined,{timeout:60000});
 await page.waitForTimeout(3000);await page.evaluate(()=>{const f=(window as any).__loadout.forklift;f.roomWords=()=>'Move Base plate dolly first: no room for Five heavy trackway mats';});
 const bad=await look(page,'flatbed no room','.ff-root',SMALL,info);expect(bad).toEqual([]);
});
