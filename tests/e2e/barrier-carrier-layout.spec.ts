import {expect,test,type Page} from '@playwright/test';
import {photo} from './photo-check';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS,crewNext,logisticsStep,newLogisticsState,type LogisticsJob,type LogisticsState} from '../../src/barrier/logistics-plan';
/** Every barrier carrier shares one screen. The picture has to be the main thing on it, whatever part of the job it is. */
const PHONES=[[844,390],[667,375],[568,320],[390,844],[320,568]] as const;
/** The shift as it stands when it first reaches each part, played with the crew's own next actions. */
const reached=(job:LogisticsJob)=>{const at=new Map<string,LogisticsState>();let s=newLogisticsState(job);for(let i=0;i<400;i++){const key=s.phase+(s.phase==='build'?s.active?' hardware':s.kind?' placing':'':'');if(!at.has(key))at.set(key,s);const a=crewNext(job,s);if(!a)break;const r=logisticsStep(job,s,a);if(r.issue)throw Error(r.issue);s=r.state;}return at;};
const measure=(page:Page)=>page.locator('.bl-shift').evaluate(root=>{
 const seen=(e:Element)=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})?{what:e.className+' '+(e.getAttribute('data-bl')??e.getAttribute('data-pt')??'')+' '+e.textContent!.slice(0,24),x:r.left,y:r.top,r:r.right,b:r.bottom}:null;};
 const boxes=[...root.querySelectorAll('.bc-head h2,.bc-head small,.bc-head button,.bl-hud,.bl-brief,.bl-voice,.pt-crew button,.bl-controls button,.bl-controls>p,.bl-console>small'),...document.querySelectorAll('#gaffer-subtitle[data-visible=true]')].filter(e=>!e.closest('.bl-bays')||e===e.closest('.bl-bays')!.querySelector('button')).flatMap(e=>seen(e)??[]);
 const clashes:string[]=[];boxes.forEach((a,i)=>boxes.slice(i+1).forEach(b=>{if(a.x<b.r-.5&&b.x<a.r-.5&&a.y<b.b-.5&&b.y<a.b-.5)clashes.push(a.what+' | '+b.what);}));
 const off=boxes.filter(b=>b.x<-.5||b.r>innerWidth+.5||b.y<-.5||b.b>innerHeight+.5).map(b=>b.what),v=root.querySelector('.bl-view')!.getBoundingClientRect();
 // How much of the picture can really be seen: a fine grid of points with nothing drawn over them.
 let open=0,all=0;for(let x=4;x<innerWidth;x+=8)for(let y=4;y<innerHeight;y+=8){all++;if(y>v.top&&y<v.bottom&&!boxes.some(b=>x>b.x&&x<b.r&&y>b.y&&y<b.b))open++;}
 return {height:v.height/innerHeight,open:open/all,clashes,off};
});
for(const id of ['shield-stillage','surge-stillage','arena-corner','reception-queue'])test('The picture comes first: '+id,async({page},info)=>{
 test.setTimeout(240000);const job=LOGISTICS_JOBS.find(j=>j.id===id)!;await page.emulateMedia({reducedMotion:'reduce'});await seedBarrierPrerequisites(page,id as never);await boot(page);
 const parts=[...reached(job)].filter(([k])=>k!=='complete');expect(parts.length).toBeGreaterThan(6);
 for(const [key,state] of parts){
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),['loadout.barrier-logistics.v1.'+id,JSON.stringify(state)] as const);
  await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="'+id+'"]').click();const s=page.locator('.bl-shift');await expect(s).toHaveAttribute('data-fleet-ready','true',{timeout:60000});await expect(s).toHaveAttribute('data-phase',state.phase);
  for(const [w,h] of PHONES){await page.setViewportSize({width:w,height:h});const at=key+' at '+w+'x'+h;
   await expect(async()=>{await page.waitForTimeout(200);const m=await measure(page);expect(m.clashes,at).toEqual([]);if(w>h){/* upright, a long list scrolls in its own panel, as it always has */expect(m.off,at+', off the screen').toEqual([]);expect(m.height,at+', picture height').toBeGreaterThan(.95);expect(m.open,at+', picture not covered').toBeGreaterThan(h>=390?.7:.55);}}).toPass({timeout:8000});
   if(['delivery','build','build placing','strike'].includes(key))await info.attach(['carrier',id,key.replace(' ','-'),w+'x'+h].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});}
  await page.setViewportSize({width:390,height:844});if(key==='show')await photo(page,s,info);await s.locator('[data-bl=exit]').first().click();await page.goto('/');await boot(page);
 }
});
