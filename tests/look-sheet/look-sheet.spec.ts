import {test,type Page} from '@playwright/test';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync,appendFileSync} from 'node:fs';
import {seedBarrierPrerequisites} from '../e2e/barrier-career-fixtures';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
import {watchCost} from './cost';
import {boot,openWorkshopJob,startFirstLevel} from '../e2e/helpers';
/** Every job at the same phone size, one picture each, tiled with its name: what does not match shows at a glance.
 *
 *   FROM=0 COUNT=5 npx playwright test -c tests/look-sheet     takes five, and the next turn takes the next five
 *   SHEET=1 npx playwright test -c tests/look-sheet            tiles whatever has been taken
 *
 * Each is taken upright and then sideways (-wide). ROOT is another checkout to take instead, to put today beside it.
 * COST=1 writes how long a picture takes in each (best, middle, pictures drawn out of 30) to cost.txt instead. SCALE=2 is the sharpness of a phone.
 * OUT is the folder they go in. ONLY=cable-crew,car-park takes just those. */
const E=process.env,OUT=E.OUT??'test-results/look-sheet';mkdirSync(OUT,{recursive:true});
type Job={id:string;go?:(p:Page)=>Promise<unknown>;then?:(p:Page)=>Promise<unknown>;job?:string;/** everything that has to be done before this one */seed?:string;save?:[string,unknown]|null;/** longer, for the lights to go down */wait?:number};
const pick=(job:string)=>(p:Page)=>p.locator('[data-logistics-job="'+job+'"]').first().click();
const JOBS:Job[]=[{id:'lorry-load',go:startFirstLevel},{id:'barrier-shift',then:pick('pit-stillage')},...['cable-crew','changeover','chair-clear-up','truss-hoists','roof-lamps','lamp-focus','plant-drop','plant-yard','telehandler','power-crew','flooring-crew','seating-crew','led-ground-stack','led-flown','led-technician','chippy-crew','site-access','rig-prep','patch-crew','soundcheck','show-control','stadium-exterior','stadium-changeover','stadium-pyro','empties','signal-round','sort-cage-round','yellow-folding','red-can-round','water-round','fizzy-pop-run','car-park','main-stage-build','followspot','own-event','exhibition-crew','venue-takeover','pontoon-crew','drone-crew','nye-riverside','nye-crew','toilet-compound','rubbish-round','tour-day','field-to-festival','forklift-frenzy','truss-master'].map(id=>id==='main-stage-build'?{id,/* its card is on the home screen */go:async(p:Page)=>{await boot(p);await p.locator('[data-action="open-main-stage-build"]').first().click();}}:{id})];
/** The same jobs later on: a save that is already at the show, or the shift that is worked in the evening. They need ASK=late. */
const op=(p:Page,id:string)=>p.locator('[data-ce-action="show-step"][data-id="'+id+'"]').click({timeout:30000}),late=(id:string,job:string,save:[string,unknown]|null,more:Partial<Job>={})=>({id:id,job,save,...more});
const LATE:(Job&{job:string;save:[string,unknown]|null})[]=[
 late('field-to-festival-night','field-to-festival',['loadout.field-to-festival.v1',{step:45,hardwareChecked:true}],{wait:9000}),
 late('venue-takeover-night','venue-takeover',['loadout.venue-takeover.v1',{active:{family:'stadium',seed:20261222,step:999},layouts:[{family:'stadium',seed:20261222,step:999}]}],{wait:9000}),
 late('forklift-frenzy-night','forklift-frenzy',['loadout.forklift.v1',{stars:Object.fromEntries(Array.from({length:15},(_,i)=>['FF0'+String(i+1).padStart(2,'0'),3])),bestScore:{},plays:{}}],{then:p=>p.locator('.ff-level[data-index="8"]').click()}),
 late('changeover-dusk','changeover',['loadout.band-changeover.v1',{v:1,stars:[3,3,3],shift:2}]),
 late('changeover-evening','changeover',['loadout.band-changeover.v1',{v:1,stars:[3,3,3],shift:3}]),
 late('rubbish-round-evening','rubbish-round',['loadout-rubbish-round-v1',{version:1,shift:3,stage:'bags',done:[],at:null,finished:[1,2],stars:{1:3,2:3},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0}]),
 late('telehandler-night','telehandler',null,{then:async p=>{const s=p.locator('select:visible').first();await s.selectOption('TH004');await p.getByRole('button',{name:'Start'}).first().click();}}),
 late('own-event-night','own-event',null,{wait:9000,then:async p=>{const r=p.getByTestId('creative-event'),place=async(id:string,x:number,z:number)=>{await r.locator('[data-ce-action=pick][data-id='+id+']').click();for(const [k,v] of [['x',x],['z',z]] as const){await r.locator('[data-ce='+k+']').fill(String(v));await r.locator('[data-ce='+k+']').press('Tab');}await r.locator('[data-ce-action=confirm-target]').click();await p.waitForFunction(()=>document.querySelector('[data-testid=creative-event]')?.getAttribute('data-busy')==='false',undefined,{timeout:60000});};
  await p.waitForFunction(()=>document.querySelector('[data-testid=creative-event]')?.getAttribute('data-ready')==='true',undefined,{timeout:60000});await place('set-lounge',0,-12);await place('set-power',15,0);await place('set-pit',0,-2);await r.locator('[data-ce-action=perspective]').click();await r.locator('[data-ce-action=go]').click();await op(p,'open');}}),
 late('tour-day-night','tour-day',['loadout.full-shift.prototype.v1',Object.values(JSON.parse(readFileSync('tests/fixtures/jim-fullframe-states.json','utf8')) as Record<string,{phase:string}>).find(s=>['headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'].includes(s.phase))],{wait:9000}),
 ...([['main-stage-build-day','[data-bch=working-site]','working-site'],['artic-unload','[data-artic-job]',''],['arena-dolly','[data-logistics-job="arena-dolly"]','arena-dolly']] as const).map(([id,card,seed])=>late(id,'barrier-shift',null,{wait:6000,seed:seed||'working-site',then:p=>p.locator(card).first().click({timeout:20000})})),
 late('ped-entry','barrier-shift',[BARRIER_PROGRESS_KEY,['ped','ped-2','ped-3']],{wait:6000,then:p=>p.locator('[data-ped-specialist]').first().click({timeout:20000})}),
];
const CARD:Record<string,string>={'forklift-frenzy':'.ff-level[data-index="'+(E.LEVEL??0)+'"]','empties':'[data-em-action=start]','plant-yard':'[data-plant-stage=practice]','truss-master':'[data-testid=truss-level-goalpost]','seating-crew':'.se-shift button[data-job]','chippy-crew':'[data-shift=chippy-build]','main-stage-build':'[data-action=open-barrier-shift],.hub-pick,[data-job]'};
if(!E.SHEET){const ALL:Job[]=E.ASK==='late'?LATE:JOBS,only=E.ONLY?.split(','),from=Number(E.FROM??0),list=only?ALL.filter(j=>only.includes(j.id)):ALL.slice(from,from+Number(E.COUNT??ALL.length));
 for(const j of list)test(j.id,async({page})=>{test.setTimeout(150000);await page.emulateMedia({reducedMotion:'reduce'});if(E.COST)await watchCost(page);if(E.HOUR)await page.addInitScript(h=>history.replaceState(null,'','?light='+h),E.HOUR);
  try{if(j.go)await j.go(page);else{if(j.seed)await seedBarrierPrerequisites(page,j.seed);await boot(page);if(j.save)await page.evaluate(([k,v])=>localStorage.setItem(k as string,JSON.stringify(v)),j.save);await openWorkshopJob(page,'open-'+(j.job??j.id));await j.then?.(page);}
   /* Past the list of shifts, into the first one. */if(CARD[j.id])await page.locator(CARD[j.id]).first().click({timeout:20000});
   await page.waitForFunction(()=>[...document.querySelectorAll('canvas')].some(c=>c.checkVisibility()&&c.clientWidth>250&&c.clientHeight>200),undefined,{timeout:15000}).catch(()=>{});await page.waitForTimeout(j.wait??3000);
   /* Past the card that says what the job is, where there is one. */const start=page.locator('[data-sl=start]:visible,[data-rs=action]:visible').first();if(await start.count()){await start.click({timeout:1500}).catch(()=>{});await page.waitForTimeout(1500);}
   if(j.wait)await page.locator('canvas:visible').first().scrollIntoViewIfNeeded();
  }catch(e){writeFileSync(OUT+'/'+j.id+'.txt',String(e).slice(0,400));}
  if(E.COST){appendFileSync(OUT+'/cost.txt',j.id+' '+JSON.stringify([await page.evaluate(()=>(window as any).__cost()),await page.evaluate(()=>(window as any).__cost())])+'\n');return;}
  for(const [end,width,height] of [['',390,844],['-wide',844,390]] as const){if(end){await page.setViewportSize({width,height});await page.waitForTimeout(1800);}await page.screenshot({path:OUT+'/'+j.id+end+'.jpg',type:'jpeg',quality:82,scale:'css'});}});
}else test('sheet',async({page})=>{
 const order=JOBS.map(j=>j.id),have=readdirSync(OUT).filter(f=>f.endsWith('.jpg')&&order.includes(f.slice(0,-4))).map(f=>f.slice(0,-4)).sort((a,b)=>order.indexOf(a)-order.indexOf(b)),each=Number(E.EACH??16);
 for(let i=0;i*each<have.length;i++){const part=have.slice(i*each,(i+1)*each);await page.setViewportSize({width:8*208,height:Math.ceil(part.length/8)*452});
  await page.setContent('<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(8,208px)}figure{margin:4px;color:#fff;font:700 13px system-ui}img{width:200px;display:block}figcaption{height:19px}</style>'+part.map(f=>'<figure><figcaption>'+f+(existsSync(OUT+'/'+f+'.txt')?' (did not open)':'')+'</figcaption><img src="data:image/jpeg;base64,'+readFileSync(OUT+'/'+f+'.jpg','base64')+'"></figure>').join(''));await page.waitForTimeout(400);await page.screenshot({path:OUT+'/sheet-'+(i+1)+'.png',scale:'css'});}
});
