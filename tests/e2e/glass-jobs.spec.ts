import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {STADIUM_KEY,availableMoves,initialStadium,pitchAction,movePitch} from '../../src/stadium/stadium-changeover-state';
/* Tommy, 2 January: "All driving jobs. Glass goes in every job you drive", then "Pit Barriers too", then "we want this look throughout". */
type Job={name:string;open:string;root:string;before?(p:Page):Promise<unknown>;into?(p:Page):Promise<unknown>;start(s:Locator,p:Page):Promise<unknown>;/** the crew take it until there is something to drive */wheel?:string;/** no crew buttons, or they stand elsewhere */solo?:boolean};
const go=(q='[data-sl=start]')=>(s:Locator)=>s.locator(q).first().click(),ready=(a:string)=>(s:Locator)=>expect(s).toHaveAttribute(a,'true',{timeout:60000});
const pitch=()=>{let s=initialStadium();for(let i=0;i<20;i++){const p=pitchAction(s);if(!p)break;s=movePitch(s,p.id);}void availableMoves;return s;};
const JOBS:Job[]=[
 {name:'Roof Lamps',open:'open-roof-lamps',root:'.roof-lamps',start:go()},
 {name:'Lamp Focus',open:'open-lamp-focus',root:'.lamp-focus',start:go()},
 {name:'Truss and Hoists',open:'open-truss-hoists',root:'.truss-hoists',start:go()},
 {name:'Band Changeover',open:'open-changeover',root:'.changeover',start:go('.sl-card [data-sl=start]')},
 {name:'Cable Crew',open:'open-cable-crew',root:'.cable-run',start:go('.sl-card [data-sl=start]')},
 {name:'Chair Clear-up',open:'open-chair-clear-up',root:'.chair-clear-up',start:go()},
 {name:'Flooring',open:'open-flooring-crew',root:'.mat-run',start:go()},
 {name:'Stadium end',open:'open-stadium-changeover',root:'.end-run',before:p=>p.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},[STADIUM_KEY,JSON.stringify(pitch())] as const),into:async p=>{const b=p.getByTestId('stadium-changeover');await expect(b).toHaveAttribute('data-ready','true',{timeout:90000});await b.locator('[data-stadium=hands]').click();},start:go()},
 {name:'Pit Barriers',open:'open-barrier-shift',root:'.pit-team',into:p=>p.locator('[data-logistics-job="pit-stillage"]').click(),start:async()=>{},wheel:'[data-pt=crew-whole]'},
 {name:'Big Wheelie',open:'open-nye-crew',root:'.nye-job',start:ready('data-ready')},
 {name:'Plant Drop',open:'open-plant-drop',root:'.plant-drop',start:s=>expect(s).toHaveAttribute('data-busy','false',{timeout:60000}),wheel:'[data-pt=crew-whole]'},
 {name:'Steelshield',open:'open-barrier-shift',root:'.bl-shift',before:p=>seedBarrierPrerequisites(p,'shield-stillage'),into:p=>p.locator('.bc-hub [data-logistics-job="shield-stillage"]').click(),start:ready('data-fleet-ready'),wheel:'[data-pt=crew-whole]'},
 {name:'Car Park',open:'open-car-park',root:'.car-park-shift',start:async()=>{}},
 {name:'Telehandler',open:'open-telehandler',root:'.tele-job',start:async s=>{await ready('data-ready')(s);await s.locator('[data-tel-action=go]').click();},solo:true},
 {name:'Flatbed Challenge',open:'open-forklift-frenzy',root:'.ff-ui',into:p=>p.locator('.ff-level[data-index="0"]').click(),start:async()=>{}},
 {name:'Toilet Compound',open:'open-toilet-compound',root:'.tc-job',start:async s=>{await ready('data-ready')(s);await s.locator('.tc-shift').first().click();}},
 {name:'Rubbish Round',open:'open-rubbish-round',root:'.rr-job',before:p=>p.addInitScript(()=>localStorage.setItem('loadout-rubbish-round-v1',JSON.stringify({version:1,shift:1,stage:'reverse',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0}))),start:ready('data-ready')},
 {name:'Main Stage',open:'open-barrier-shift',root:'.ws-shift',before:p=>seedBarrierPrerequisites(p,'working-site'),into:p=>p.locator('[data-bch=working-site]').click(),start:async s=>{for(const a of ['machine','helper','truck'])await expect(s).toHaveAttribute('data-'+a+'-art','glb',{timeout:60000});},solo:true},
];
const SIZES=[[390,844],[844,390],[320,568],[667,375],[568,320]] as const,STICK='.pt-stick,.ff-stick,.ws-stick,.sp-stick';
/** Everything that can be touched, and the words: what lies on what, what is off the screen, what is too small. */
const faults=(s:Locator,stick:string)=>s.evaluate((root,stick)=>{
 const seen=(e:Element)=>e.getClientRects().length>0&&e.checkVisibility({checkVisibilityCSS:true}),box=(e:Element)=>{const r=e.getBoundingClientRect();return {e,t:(e.getAttribute('data-pt')??e.getAttribute('aria-label')??e.className+' '+(e.textContent??'')).slice(0,34),x:r.x,y:r.y,r:r.right,b:r.bottom};},out:string[]=[];
 const mine=[...root.querySelectorAll('.glass-crew,.crew-bar button')].filter(seen).map(box),all=[...root.querySelectorAll('button,'+stick+',.pt-step,.rs-step,.cp-step,.rv-steps')].filter(seen).map(box);
 for(const a of mine){if(a.x<-.5||a.y<-.5||a.r>innerWidth+.5||a.b>innerHeight+.5)out.push(a.t+' off the screen');if(Math.min(a.r-a.x,a.b-a.y)<43.5)out.push(a.t+' too small '+Math.round(a.r-a.x)+'x'+Math.round(a.b-a.y));
  for(const c of all)if(c.e!==a.e&&!(a.r<=c.x+.5||c.r<=a.x+.5||a.b<=c.y+.5||c.b<=a.y+.5))out.push(a.t+' on '+c.t);}
 for(const a of all)if(a.e.matches('button')&&a.e.closest('.bc-head,.pt-head,.rs-head,.cp-head,.vt-head,.pt-drive')){if(a.x<-.5||a.r>innerWidth+.5)out.push(a.t+' off the side');if(Math.min(a.r-a.x,a.b-a.y)<43.5)out.push(a.t+' too small '+Math.round(a.r-a.x)+'x'+Math.round(a.b-a.y));}
 // The big word in the picture, such as DRIVE FORWARD, is under nothing.
 for(const r of [...root.querySelectorAll('.tc-read')].filter(seen).map(box))for(const c of all)if(!(r.r<=c.x+.5||c.r<=r.x+.5||r.b<=c.y+.5||c.b<=r.y+.5))out.push(c.t+' over the big word');
 return [...new Set(out)];
},stick);
for(const job of JOBS)test('see-through controls in '+job.name,async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:job.name==='Steelshield'?'no-preference':'reduce'});await job.before?.(page);await boot(page,{folded:true});await openWorkshopJob(page,job.open);await job.into?.(page);
 const s=page.locator(job.root).first();await expect(s).toBeVisible({timeout:60000});if(!['Toilet Compound','Rubbish Round','Telehandler','Big Wheelie','Car Park'].includes(job.name))await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await job.start(s,page);
 if(job.wheel){const fold=s.locator('.glass-crew:visible');if(await fold.count())await fold.first().click();await s.locator(job.wheel+':visible').first().click();await expect(s).toHaveAttribute('data-driving','true',{timeout:180000});await page.keyboard.press('s');await expect(s).toHaveAttribute('data-turn','you');}
 if(/Toilet|Rubbish/.test(job.name))await expect(s).toHaveAttribute('data-mode','drive',{timeout:180000});
 const g=job.name==='Steelshield'?s.locator('.bl-wheel'):s,stick=g.locator(STICK).first(),fold=g.locator('.glass-crew'),row=g.locator('.crew-bar').first(),bad:string[]=[];await expect(g).toHaveClass(/glass/);if(!/rgba\(13, 26, 51, 0\.07/.test(await stick.evaluate(e=>getComputedStyle(e).backgroundImage)))bad.push('the stick is not see-through');await expect(stick).toBeVisible({timeout:60000});
 const shot=async(name:string)=>{const path=info.outputPath(job.name.replace(/ /g,'-')+'-'+name+'.jpg');await page.screenshot({path,type:'jpeg',quality:85});await info.attach(name+'.jpg',{path,contentType:'image/jpeg'});},look=async(what:string)=>{for(const f of await faults(job.name==='Steelshield'?s:g,STICK))bad.push(what+': '+f);};
 for(const [w,h] of SIZES){
  await page.setViewportSize({width:w,height:h});await page.waitForTimeout(600);const r=(await stick.boundingBox())!;await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+r.width/2,r.y+r.height/2-3);
  await expect(g).toHaveAttribute('data-awake','false',{timeout:15000});await expect(g).toHaveAttribute('data-words','small',{timeout:20000}).catch(()=>{});await page.waitForTimeout(450);await shot('drive-'+w+'x'+h);await look('driving '+w+'x'+h);await page.mouse.up();
  await expect(g).toHaveAttribute('data-awake','true',{timeout:15000});
  if(!job.solo){if(!await fold.isVisible()){bad.push('no Crew button at '+w+'x'+h);continue;}await expect(row).toBeHidden();await fold.click();await expect(row).toBeVisible();await page.waitForTimeout(350);await shot('crew-'+w+'x'+h);await look('crew open '+w+'x'+h);await g.evaluate(e=>{(e as HTMLElement).dataset.crewOpen='false';});}
 }
 for(const b of bad)console.log('FAULT '+job.name+' '+b);expect(bad).toEqual([]);expect(errors).toEqual([]);
});
