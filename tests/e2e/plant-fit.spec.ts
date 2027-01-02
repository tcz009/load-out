import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {startTicket} from './ticket-player';
import {TICKET_IDS} from '../../src/plant/training';
/** Every ticket, five phone shapes: all of it on the screen, big enough for a thumb, and nothing on top of anything. */
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const SIZES=[[390,844],[320,568],[844,390],[667,375],[568,320]] as const,done={bestMistakes:0,plays:1};
for(const id of TICKET_IDS)test(id+': the screen fits every phone',async({page},info)=>{
 test.setTimeout(240_000);await page.setViewportSize({width:390,height:844});await boot(page);
 await page.evaluate(v=>localStorage.setItem('loadout.plant-tickets.v1',v),JSON.stringify({height:{practice:done,assessment:done},[id]:{practice:done,assessment:done}}));
 await openWorkshopJob(page,'open-plant-yard');await startTicket(page,id,'contract');const run=page.locator('.ticket-run');
 const look=(boom=false)=>run.evaluate((root,boom)=>{
  // The button that is held comes and goes, so it is always counted, on the machines that have one. Up at the lamp the cherry picker has its boom buttons there instead.
  const box=(root as HTMLElement).dataset,grip=root.querySelector<HTMLElement>('.sl-clamp')!,was=grip.hidden,up=box.up;if(box.phase==='run'&&!['forklift','telehandler'].includes(box.machine!)&&!boom)grip.hidden=false;if(boom){box.up='true';grip.hidden=true;}
  const name=(e:Element)=>String(e.getAttribute('data-pt')??e.getAttribute('data-tr')??e.getAttribute('data-pt-hold')??e.className).split(' ')[0];
  const all=[...document.querySelectorAll<HTMLElement>('.ticket-run button,.ticket-run .pt-stick,.ticket-run .pt-gauge,.ticket-run .pt-step,.ticket-run .pt-head>div,.job-guide-button')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>0);
  const card=root.querySelector<HTMLElement>('.sl-card')!,seen=card.checkVisibility()?all.filter(e=>card.contains(e)):all,out:string[]=[];
  const boxes=seen.map(e=>({e,r:e.getBoundingClientRect()}));
  for(const {e,r} of boxes){
   if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)out.push(name(e)+' runs off the screen');
   if((e.tagName==='BUTTON'||e.classList.contains('pt-stick'))&&(r.width<43.5||r.height<43.5))out.push(name(e)+' is only '+Math.round(r.width)+'x'+Math.round(r.height));
   if(e.scrollWidth>e.clientWidth+2&&e.matches('button,.pt-gauge,.pt-step'))out.push(name(e)+' has words cut off');
  }
  boxes.forEach((a,i)=>boxes.slice(i+1).forEach(b=>{if(a.e.contains(b.e)||b.e.contains(a.e))return;const w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),h=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(w>1&&h>1)out.push(name(a.e)+' is on top of '+name(b.e)+' by '+Math.round(w)+'x'+Math.round(h));}));
  if(boom&&!root.querySelector('.pt-trim')?.checkVisibility())out.push('no boom buttons');
  grip.hidden=was;if(boom){if(up===undefined)delete box.up;else box.up=up;}return out;
 },boom);
 const bad:string[]=[];
 for(const phase of ['start','run']){
  if(phase==='run')await run.locator('[data-tr=start]').click();
  for(const [width,height] of SIZES){await page.setViewportSize({width,height});await page.waitForTimeout(500);for(const boom of id==='cherry'&&phase==='run'?[false,true]:[false])for(const fault of await look(boom))bad.push(phase+(boom?' boom':'')+' '+width+'x'+height+': '+fault);await page.screenshot({path:info.outputPath(id+'-'+phase+'-'+width+'x'+height+'.png')});}
  await page.setViewportSize({width:390,height:844});
 }
 expect(bad).toEqual([]);
});
