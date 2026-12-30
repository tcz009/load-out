import {test,type Page} from '@playwright/test';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {boot,openWorkshopJob,startFirstLevel} from '../e2e/helpers';
/** Every job at the same phone size, one picture each, tiled with its name: what does not match shows at a glance.
 *
 *   FROM=0 COUNT=5 npx playwright test -c tests/look-sheet     takes five, and the next turn takes the next five
 *   SHEET=1 npx playwright test -c tests/look-sheet            tiles whatever has been taken
 *
 * OUT is the folder they go in. ONLY=cable-crew,car-park takes just those. */
const E=process.env,OUT=E.OUT??'test-results/look-sheet';mkdirSync(OUT,{recursive:true});
type Job={id:string;go?:(p:Page)=>Promise<unknown>;then?:(p:Page)=>Promise<unknown>};
const pick=(job:string)=>(p:Page)=>p.locator('[data-logistics-job="'+job+'"]').first().click();
const JOBS:Job[]=[{id:'lorry-load',go:startFirstLevel},{id:'barrier-shift',then:pick('pit-stillage')},...['cable-crew','changeover','chair-clear-up','truss-hoists','roof-lamps','lamp-focus','plant-drop','plant-yard','telehandler','power-crew','flooring-crew','seating-crew','led-ground-stack','led-flown','led-technician','chippy-crew','site-access','rig-prep','patch-crew','soundcheck','show-control','stadium-exterior','stadium-changeover','stadium-pyro','empties','signal-round','sort-cage-round','yellow-folding','red-can-round','water-round','fizzy-pop-run','car-park','main-stage-build','followspot','own-event','exhibition-crew','venue-takeover','pontoon-crew','drone-crew','nye-riverside','nye-crew','toilet-compound','rubbish-round','tour-day','field-to-festival','forklift-frenzy','truss-master'].map(id=>id==='main-stage-build'?{id,/* its card is on the home screen */go:async(p:Page)=>{await boot(p);await p.locator('[data-action="open-main-stage-build"]').first().click();}}:{id})];
if(!E.SHEET){const only=E.ONLY?.split(','),from=Number(E.FROM??0),list=only?JOBS.filter(j=>only.includes(j.id)):JOBS.slice(from,from+Number(E.COUNT??JOBS.length));
 for(const j of list)test(j.id,async({page})=>{test.setTimeout(45000);await page.emulateMedia({reducedMotion:'reduce'});
  try{if(j.go)await j.go(page);else{await boot(page);await openWorkshopJob(page,'open-'+j.id);await j.then?.(page);}
   await page.waitForFunction(()=>[...document.querySelectorAll('canvas')].some(c=>c.checkVisibility()&&c.clientWidth>250&&c.clientHeight>200),undefined,{timeout:15000}).catch(()=>{});await page.waitForTimeout(3000);
   /* Past the card that says what the job is, where there is one. */const start=page.locator('[data-sl=start]:visible,[data-rs=action]:visible').first();if(await start.count()){await start.click({timeout:1500}).catch(()=>{});await page.waitForTimeout(1500);}
  }catch(e){writeFileSync(OUT+'/'+j.id+'.txt',String(e).slice(0,400));}
  await page.screenshot({path:OUT+'/'+j.id+'.jpg',type:'jpeg',quality:82,scale:'css'});});
}else test('sheet',async({page})=>{
 const order=JOBS.map(j=>j.id),have=readdirSync(OUT).filter(f=>f.endsWith('.jpg')&&order.includes(f.slice(0,-4))).map(f=>f.slice(0,-4)).sort((a,b)=>order.indexOf(a)-order.indexOf(b)),each=Number(E.EACH??16);
 for(let i=0;i*each<have.length;i++){const part=have.slice(i*each,(i+1)*each);await page.setViewportSize({width:8*208,height:Math.ceil(part.length/8)*452});
  await page.setContent('<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(8,208px)}figure{margin:4px;color:#fff;font:700 13px system-ui}img{width:200px;display:block}figcaption{height:19px}</style>'+part.map(f=>'<figure><figcaption>'+f+(existsSync(OUT+'/'+f+'.txt')?' (did not open)':'')+'</figcaption><img src="data:image/jpeg;base64,'+readFileSync(OUT+'/'+f+'.jpg','base64')+'"></figure>').join(''));await page.waitForTimeout(400);await page.screenshot({path:OUT+'/sheet-'+(i+1)+'.png',scale:'css'});}
});
