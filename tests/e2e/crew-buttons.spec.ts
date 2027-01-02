import {expect,test,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {photo} from './photo-check';
/** Every job with the three crew buttons goes in this list, and gets the same check. */
type Job={name:string;open:string;root:string;/** from Jobs button to the job itself */into?(page:Page):Promise<unknown>;before?(page:Page):Promise<unknown>;start(s:Locator):Promise<unknown>;/** a key that takes the controls */key:string;/** the longest one move may take the crew at 4x, in seconds */move:number;/** the forklift comes later in the job: look at its screen as well */wheel?:boolean;/** with less motion asked for, its lorry is simply there: play it in full */full?:boolean};
const JOBS:Job[]=[
 {name:'Roof Lamps',open:'open-roof-lamps',root:'.roof-lamps',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Lamp Focus',open:'open-lamp-focus',root:'.lamp-focus',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Truss and Hoists',open:'open-truss-hoists',root:'.truss-hoists',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Band Changeover',open:'open-changeover',root:'.changeover',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Cable Crew',open:'open-cable-crew',root:'.cable-run',start:s=>s.locator('.sl-card [data-sl=start]').click(),key:'s',move:120},
 {name:'Chair Clear-up',open:'open-chair-clear-up',root:'.chair-clear-up',start:s=>s.locator('[data-sl=start]').click(),key:'s',move:120},
 {name:'Pit Team',open:'open-barrier-shift',root:'.pit-team',into:p=>p.locator('[data-logistics-job="pit-stillage"]').click(),start:async()=>{},key:'s',move:120},
 {name:'Steelshield',open:'open-barrier-shift',root:'.bl-shift',before:p=>seedBarrierPrerequisites(p,'shield-stillage'),into:p=>p.locator('.bc-hub [data-logistics-job="shield-stillage"]').click(),start:s=>expect(s).toHaveAttribute('data-fleet-ready','true',{timeout:60000}),key:'s',move:120,wheel:true,full:true},
 {name:'Fizzy Pop Run',open:'open-fizzy-pop-run',root:'.restock-shift',start:s=>s.locator('[data-rs=action]').click(),key:'s',move:120,wheel:true},
 {name:'Flatbed Challenge',open:'open-forklift-frenzy',root:'.ff-ui',into:p=>p.locator('.ff-level[data-index="0"]').click(),start:async()=>{},key:'s',move:120},
 {name:'Plant Drop',open:'open-plant-drop',root:'.plant-drop',start:s=>expect(s).toHaveAttribute('data-busy','false',{timeout:60000}),key:'s',move:120,wheel:true},
];
const BAR=['next','whole','speed'].map(k=>'.crew-bar [data-pt=crew-'+k+']:visible'),NEAR=['.pt-stick','.pt-lift','.pt-trim','.co-act','.sl-clamp','.pt-mid [data-pt=creep]','.pt-mid [data-pt=horn]','.pt-head [data-pt=exit]','.pt-head [data-pt=view]','.pt-head [data-pt=sound]','.pt-step','.pt-voice','.pt-actions button','.bl-controls button','.bl-brief','.rs-head [data-rs=exit]','.rs-head [data-rs=view]','.rs-head h2','.rs-step','.rs-stock','.rs-note','.rs-crew-board','.rs-panel button','[data-rs=creep]','[data-rs=horn]','.bc-head button','.bc-head h2','.bc-head small','.ff-stick','.ff-hydraulics','.ff-back','.ff-game-title','.ff-timer','#ff-camera','.ff-objective','#ff-horn','#ff-follow-camera','#ff-assist','#ff-free-camera','#ff-primary','#ff-send','#ff-creep'];
/** In the page: how long the button stayed dead after the crew let go. */
type Turn={turn:string;live:boolean;says:string;phase:string;at:number};
/** Writes down whose turn it is each time that changes, with the button as it stood. A quick move can be over before
 * a slow machine looks once, so what is asked here is what happened, not what is on screen now. */
const watch=(s:Locator)=>s.evaluate(root=>{const w=window as unknown as {__lag:number|null;__turns:Turn[]},r=root as HTMLElement,t0=performance.now(),b=()=>r.querySelector<HTMLButtonElement>('[data-pt=crew-next]');w.__lag=null;w.__turns=[];
 new MutationObserver(()=>{const turn=r.dataset.turn!,last=w.__turns.at(-1)?.turn??'you';if(turn===last)return;w.__turns.push({turn,live:!!b()&&!b()!.disabled,says:b()?.textContent??'',phase:r.dataset.phase??r.dataset.stage??'',at:Math.round(performance.now()-t0)});
  if(turn==='you'&&w.__lag===null){const at=performance.now(),look=()=>{if(b()&&!b()!.disabled)w.__lag=performance.now()-at;else requestAnimationFrame(look);};look();}}).observe(r,{attributes:true,attributeFilter:['data-turn']});});
const turns=(page:Page)=>page.evaluate(()=>(window as unknown as {__turns:Turn[]}).__turns);
/** Every phone the row has to fit, biggest and smallest, both ways up. */
const PHONES=[[390,844],[844,390],[320,568],[667,375],[568,320]] as const;
/** At every size, with the sound panel shut and then open. Open, the row may step out, but nothing may lie on the levers. */
const phones=async(page:Page,s:Locator,shot:(name:string)=>Promise<unknown>)=>{
 for(const [w,h] of PHONES){await clear(page,s,w,h);await shot(w+'x'+h);
  const sound=s.locator('.pt-head [data-pt=sound]:visible');if(!await sound.count())continue;await sound.click();await expect(s.locator('.pt-sound')).toBeVisible();await clear(page,s,w,h,true);await shot(w+'x'+h+'-sound');await sound.click();await expect(s.locator('.pt-sound')).toBeHidden();}
};
const clear=async(page:Page,s:Locator,w:number,h:number,open=false)=>{
 await page.setViewportSize({width:w,height:h});/* it settles over the next few pictures */await expect(async()=>{await page.waitForTimeout(300);/* all in one go: a slow machine takes seconds over twenty separate questions */const at=await s.evaluate((root,qs)=>qs.flatMap(q=>{const e=[...root.querySelectorAll(q.replace(':visible',''))].find(e=>e.getClientRects().length&&e.checkVisibility({checkVisibilityCSS:true}));if(!e)return [];const r=e.getBoundingClientRect();return [{q,x:r.x,y:r.y,width:r.width,height:r.height}];}),[...BAR,...NEAR,...open?['.pt-sound']:[]]);
 for(const q of open?['.pt-sound',...BAR]:BAR){const a=at.find(b=>b.q===q)!;if(open&&!a&&q!=='.pt-sound')continue;expect(a,q+' shows at '+w+'x'+h).toBeTruthy();expect(Math.min(a.width,a.height),q+' size').toBeGreaterThanOrEqual(43.5);expect(a.x>=0&&a.y>=0&&a.x+a.width<=w&&a.y+a.height<=h,q+' on screen').toBe(true);
  for(const c of at)if(c!==a)expect(a.x+a.width<=c.x+.5||c.x+c.width<=a.x+.5||a.y+a.height<=c.y+.5||c.y+c.height<=a.y+.5,q+' lies on '+c.q+' at '+w+'x'+h).toBe(true);}
 }).toPass({timeout:/* one picture took eight seconds on GitHub */process.env.CI?30000:8000});
};
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
for(const job of JOBS)test(job.name+': next move, whole job and crew speed',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:job.full?'no-preference':'reduce'});await job.before?.(page);await boot(page);await openWorkshopJob(page,job.open);await job.into?.(page);
 const s=page.locator(job.root),next=s.locator(BAR[0]),whole=s.locator(BAR[1]),speed=s.locator(BAR[2]);await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await job.start(s);await expect(next).toBeEnabled();
 const shot=(tag:string)=>async(size:string)=>info.attach('crew-'+tag+size+'.jpg',{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});await phones(page,s,shot(''));await page.setViewportSize({width:844,height:390});
 await expect(speed).toContainText('1×');for(let i=0;i<3;i++)await speed.click();await expect(speed).toContainText('4×');
 // One move: the crew take it, do it, and give it straight back, with the button live at once.
 await watch(s);await next.click();await expect.poll(async()=>(await turns(page)).length,{message:'the press counted'}).toBeGreaterThan(0);const [took]=await turns(page);expect(took).toMatchObject({turn:'next',live:false});expect(took.says).toContain('On it');
 await expect(s).toHaveAttribute('data-turn','you',{timeout:job.move*1000});await expect(next).toBeEnabled({timeout:1000});await expect.poll(()=>page.evaluate(()=>(window as unknown as {__lag:number|null}).__lag)).toBeLessThan(250);console.log('TURNS '+job.name+' '+JSON.stringify(await turns(page)));await expect(whole).toHaveAttribute('aria-pressed','false');
 // The whole job: they carry on until a control is touched, and then it is yours at once.
 await whole.click();await expect(s).toHaveAttribute('data-turn','whole');await expect(whole).toHaveAttribute('aria-pressed','true');await page.waitForTimeout(1500);await expect(s).toHaveAttribute('data-turn','whole');if(job.wheel)await expect(s).toHaveAttribute('data-driving','true',{timeout:120000});
 await page.keyboard.press(job.key);await expect(s).toHaveAttribute('data-turn','you');await expect(next).toBeEnabled({timeout:1000});if(job.wheel)await phones(page,s,shot('wheel-'));expect(errors).toEqual([]);
});

/** The crew take the first shift from start to finish at 4x. Nothing may stall, hit anything or need the player. */
type Shift=Pick<Job,'name'|'open'|'root'|'start'|'into'|'before'|'full'>&{speed:string;whole:string;stage:string;end:string;ready:string;knocks:(saved:string)=>number;key:string;minutes:number};
const tally=(...names:string[])=>(text:string)=>{const t=JSON.parse(text).tally as Record<string,number>;return names.reduce((n,k)=>n+(t[k]??0),0);},byName=(n:string)=>JOBS.find(j=>j.name===n)!;
const mistakes=(text:string)=>JSON.parse(text).mistakes as number;
const PT={speed:'[data-pt=crew-speed]:visible',whole:'[data-pt=crew-whole]:visible',stage:'data-phase',end:'result',ready:'data-rendered'};
const SHIFTS:Shift[]=[
 {...byName('Roof Lamps'),...PT,key:'loadout.cherry-picker.roof-lamps.v1',knocks:tally('bumps','touches','cuts'),minutes:8},
 {...byName('Lamp Focus'),...PT,key:'loadout.scissor-lift.lamp-focus.v1',knocks:tally('bumps','cuts','raised'),minutes:8},
 {...byName('Truss and Hoists'),...PT,key:'loadout.truss-hoists.v1',knocks:tally('bumps','raised','touches','cuts','under'),minutes:10},
 {...byName('Band Changeover'),...PT,key:'loadout.band-changeover.v1',knocks:tally('bumps'),minutes:8},
 {name:'Stadium Pyro',open:'open-stadium-pyro',root:'.sp-job',start:s=>expect(s).toHaveAttribute('data-ready','true',{timeout:60000}),...PT,ready:'data-ready',stage:'data-stage',end:'complete',key:'loadout-stadium-pyro-v1',knocks:text=>JSON.parse(text).bumps+JSON.parse(text).mistakes,minutes:14},
 {name:'NYE Riverside',open:'open-nye-riverside',root:'.rv-job',start:s=>expect(s).toHaveAttribute('data-ready','true',{timeout:60000}),...PT,ready:'data-ready',stage:'data-stage',end:'complete',key:'loadout-nye-riverside-v1',knocks:mistakes,minutes:14},
 {name:'Stadium Changeover',open:'open-stadium-changeover',root:'.stadium-job',start:s=>expect(s).toHaveAttribute('data-ready','true',{timeout:60000}),...PT,ready:'data-ready',stage:'data-mode',end:'complete',key:'loadout.stadium-summer.v1',knocks:text=>{const s=JSON.parse(text);expect(s.history.map((h:{score:number})=>h.score)).toEqual([100,100,100,100,100]);return 0;},minutes:14},
 {name:'Station to Stadium',open:'open-stadium-exterior',root:'.stadium-exterior',start:async()=>{},...PT,ready:'data-crew',end:'complete',key:'loadout.stadium-exterior.v1',knocks:mistakes,minutes:22},
 {...byName('Pit Team'),...PT,end:'complete',key:'loadout.barrier-logistics.v1.pit-stillage',knocks:mistakes,minutes:14},
 {...byName('Steelshield'),...PT,end:'complete',key:'loadout.barrier-logistics.v1.shield-stillage',knocks:mistakes,minutes:14},
 {...byName('Plant Drop'),...PT,stage:'data-task',end:'complete',key:'loadout.plant-drop.forklift-pair.v1',knocks:()=>0,minutes:14},
 {...byName('Flatbed Challenge'),...PT,key:'loadout.forklift.v1',knocks:t=>3-JSON.parse(t).stars.FF001,minutes:6},
 {...byName('Fizzy Pop Run'),...PT,end:'complete',key:'loadout.support-completions.v1',knocks:()=>0,minutes:8},
 {name:'Toilet Compound',open:'open-toilet-compound',root:'.tc-job',start:s=>s.locator('.tc-shift').first().click(),speed:'[data-rv=crew-speed]',whole:'[data-rv=crew-whole]',stage:'data-stage',end:'complete',ready:'data-ready',key:'loadout-toilet-compound-v1',knocks:t=>{const o=JSON.parse(t);return o.bang+o.knocks+o.over;},minutes:14},
];
for(const job of SHIFTS)test('A whole shift by the crew at 4x: '+job.name,async({page},info)=>{
 test.setTimeout((job.minutes+2)*60000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:job.full?'no-preference':'reduce'});await job.before?.(page);await boot(page);await openWorkshopJob(page,job.open);await job.into?.(page);
 const s=page.locator(job.root);await expect(s).toHaveAttribute(job.ready,'true',{timeout:60000});await job.start(s);for(let i=0;i<3;i++)await s.locator(job.speed).click();await expect(s.locator(job.speed)).toContainText('4×');await s.locator(job.whole).click();/* the toilets keep their crew by their own mark */if(job.name!=='Toilet Compound')await expect(s).toHaveAttribute('data-turn','whole');
 const from=Date.now(),where=()=>s.evaluate(e=>JSON.stringify({...(e as HTMLElement).dataset}).slice(0,600)).catch(()=>'gone'),log=setInterval(()=>{void where().then(t=>console.log(job.name+' '+Math.round((Date.now()-from)/1000)+' s: '+t));},45000);/* it ends when the shift does, or at once if the crew ever give the job back */await page.waitForFunction(([r,a,e])=>{const s=document.querySelector(r);return !!s&&(s.getAttribute(a)===e||s.getAttribute('data-turn')==='you');},[job.root,job.stage,job.end] as const,{timeout:job.minutes*60000,polling:500}).catch(async e=>{throw Error(job.name+' never finished: '+await where()+' '+e);}).finally(()=>clearInterval(log));const told=await s.locator('.pt-step:visible,.bl-brief:visible').first().textContent({timeout:1000}).catch(()=>'');await expect(s,'the crew gave up at: '+told+' '+await s.evaluate(e=>JSON.stringify({...(e as HTMLElement).dataset}).slice(0,600))).toHaveAttribute(job.stage,job.end,{timeout:3000});await page.screenshot({path:info.outputPath('shift-end.png')});
 /* those photographed at the show, in tests of their own, or with no photo yet */if(!['Pit Team','Steelshield','Stadium Pyro','NYE Riverside','Stadium Changeover','Station to Stadium','Fizzy Pop Run','Flatbed Challenge'].includes(job.name))await photo(page,s,info);
 const saved=await page.evaluate(k=>localStorage.getItem(k),job.key);expect(saved,'the shift is saved').toBeTruthy();const knocks=job.knocks(saved!);console.log(job.name+' at 4x: '+Math.round((Date.now()-from)/1000)+' s, '+knocks+' knocks');expect(knocks).toBe(0);expect(errors).toEqual([]);
});
