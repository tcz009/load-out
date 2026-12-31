import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test,type Page} from '@playwright/test';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {boot,openWorkshopJob,outOfReach} from './helpers';
/** The jobs that share the panel beside the picture, and the ones driven with the shared pad, at every phone size: the stick and
 * every button take the finger, and the panel is never a big empty box over the work. A picture of each is kept, one sheet a size. */
const SIZES=[[390,844],[320,568],[844,390],[812,375],[736,414],[667,375],[568,320]] as const,SHOTS=join(tmpdir(),'panel-jobs');
type Place={name:string;job:string;key?:string;save?:object;root:string;ready:(page:Page)=>Promise<unknown>};
const RUBBISH={version:1,shift:1,stage:'bags',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0},TOILET={version:1,shift:1,stage:'place',done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0};
const is=(id:string,name:string,value:string)=>(page:Page)=>expect(page.getByTestId(id)).toHaveAttribute(name,value,{timeout:90000});
const rubbish=(name:string,save:object|undefined,ready:Place['ready']):Place=>({name:'rubbish '+name,job:'open-rubbish-round',key:'loadout-rubbish-round-v1',save:save&&{...RUBBISH,...save},root:'.rr-job',ready});
const toilet=(name:string,save:object|undefined,ready:Place['ready']):Place=>({name:'toilets '+name,job:'open-toilet-compound',key:'loadout-toilet-compound-v1',save:save&&{...TOILET,...save},root:'.tc-job',ready});
const PLACES:readonly Place[]=[
 rubbish('shifts',undefined,is('rubbish-round-job','data-stage','choose')),rubbish('on foot',{},is('rubbish-round-job','data-hands','walk')),rubbish('driving',{stage:'reverse'},is('rubbish-round-job','data-hands','drive')),
 rubbish('tipping',{stage:'bins',at:{x:-3400,z:13200,yaw:-1571}},async page=>{await is('rubbish-round-job','data-hands','push')(page);await page.locator('[data-rv=crew-next]').click();await is('rubbish-round-job','data-lever','true')(page);}),
 toilet('shifts',undefined,is('toilet-compound-job','data-stage','choose')),toilet('driving',{},is('toilet-compound-job','data-mode','drive')),toilet('on foot',{stage:'blocks'},is('toilet-compound-job','data-ready','true')),
 {name:'riverside',job:'open-nye-riverside',key:'loadout-nye-riverside-v1',save:{version:1,stage:'flames',done:[],cue:0,byHand:0,mistakes:0},root:'.rv-job',ready:page=>expect(page.locator('.rv-job .rv-view canvas')).toBeVisible({timeout:60000})},
 {name:'stadium pyro',job:'open-stadium-pyro',key:'loadout-stadium-pyro-v1',save:{version:1,stage:'setup',done:[],cue:0,byHand:0,mistakes:0,lit:0,ending:null,hands:true,bang:0,bumps:0,onTime:0},root:'.sp-job',ready:page=>expect(page.locator('.sp-job')).toHaveAttribute('data-ready','true',{timeout:60000})},
 {name:'station to stadium',job:'open-stadium-exterior',root:'.stadium-exterior',ready:async page=>{await page.locator('.stadium-exterior [data-pt=crew-next]').click({timeout:60000});await expect(page.locator('.stadium-exterior .pt-drive')).toBeVisible({timeout:60000});}},
 {name:'steelshield driving',job:'shield-stillage',root:'.bl-shift',ready:async page=>{await expect(page.locator('.bl-shift')).toHaveAttribute('data-lorry','parked',{timeout:60000});await page.locator('.bl-console [data-bl=delivery][data-value=Rigid]').click();await expect(page.locator('.bl-shift')).toHaveAttribute('data-driving','true',{timeout:30000});}},
 {name:'arena gate start',job:'arena-mega-exit',root:'.bl-shift',ready:page=>expect(page.locator('.bl-shift .pt-crew button')).toHaveCount(3,{timeout:60000})},
];
/** What lies on the stick, and how much of the panel is empty. */
const faults=(page:Page,root:string)=>page.evaluate(q=>{const r=document.querySelector(q)!,out:string[]=[];
 for(const s of r.querySelectorAll<HTMLElement>('.pt-stick,.sp-stick')){if(!s.checkVisibility({visibilityProperty:true}))continue;const b=s.getBoundingClientRect();if(b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight)out.push('the stick is cut by the screen '+[b.left,b.top,b.right,b.bottom].map(Math.round));
  for(const [x,y] of [[.5,.5],[.5,.12],[.5,.88],[.12,.5],[.88,.5]] as const){const at=document.elementFromPoint(b.x+b.width*x,b.y+b.height*y);if(!at||!s.contains(at)){out.push('the stick is under '+(at?.className||at?.tagName));break;}}}
 const bar=r.querySelector<HTMLElement>('.rv-steps');if(bar?.checkVisibility()&&bar.offsetHeight>60)out.push('the step bar is '+bar.offsetHeight+' high');
 return out;},root);
/** Any two things to press that lie over one another, and anything smaller than 44 by 44 on the driving pad. */
const pairs=(page:Page,root:string)=>page.evaluate(q=>{const out:string[]=[],all=[...document.querySelector(q)!.querySelectorAll<HTMLElement>('button,.pt-stick')].filter(e=>e.checkVisibility({visibilityProperty:true})).map(e=>({e,b:e.getBoundingClientRect(),name:(e.getAttribute('aria-label')??e.textContent??'').trim().slice(0,24)}));
 all.forEach((a,i)=>{if(a.e.closest('.pt-drive,.pt-crew,.pt-head')&&Math.min(a.b.width,a.b.height)<43.9)out.push(a.name+' only '+Math.round(a.b.width)+' by '+Math.round(a.b.height));
  for(const c of all.slice(i+1)){const x=Math.min(a.b.right,c.b.right)-Math.max(a.b.left,c.b.left),y=Math.min(a.b.bottom,c.b.bottom)-Math.max(a.b.top,c.b.top);if(x>.5&&y>.5)out.push(a.name+' lies over '+c.name+' by '+Math.round(x)+' by '+Math.round(y));}});
 return out;},root);
const boxes=(page:Page,root:string)=>page.evaluate(q=>[...document.querySelector(q)!.querySelectorAll<HTMLElement>('header,header *,.rv-panel,.rv-panel>*,.rv-panel button,.rv-view,.pt-stick,.sp-stick,.pt-drive button,.tc-read,.pt-crew,.pt-crew button,.pt-gauge')].filter(e=>e.checkVisibility()).map(e=>{const b=e.getBoundingClientRect();return (String(e.className).split(' ')[0]||e.tagName)+(e.dataset.rv??e.dataset.pt??'')+':'+[b.left,b.top,b.width,b.height].map(n=>Math.round(n)).join(',');}).join(' '),root);
for(const place of PLACES)test('panel and pad at every phone size: '+place.name,async({page})=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});const barrier=!place.job.startsWith('open-');
 if(barrier){await page.addInitScript(()=>localStorage.setItem('loadout.steelshield.hands.v1','drive'));await seedBarrierPrerequisites(page,place.job);}
 await boot(page);if(place.save)await page.evaluate(([k,s])=>localStorage.setItem(k,s),[place.key!,JSON.stringify(place.save)] as const);
 if(barrier){await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="'+place.job+'"]').click();}else await openWorkshopJob(page,place.job);
 await place.ready(page);await page.waitForTimeout(1500);const found:string[]=[];mkdirSync(SHOTS,{recursive:true});
 // SteelShield is looked at again with the strip somebody's words take from the picture; the very lowest phone has no room for both.
 const passes=place.name==='steelshield driving'?['','talking']:[''];
 for(const pass of passes){if(pass)await page.addStyleTag({content:'.bl-shift .bl-view{margin-bottom:85px!important}'});
 for(const [width,height] of SIZES){if(pass&&height<360)continue;await page.setViewportSize({width,height});const size=width+'x'+height+(pass&&' '+pass);
  // Upright, some panels scroll: there only the stick and what stands over the picture is looked at.
  const look=async()=>{if(pass)await page.evaluate(()=>{document.querySelector<HTMLElement>('.bl-shift')!.dataset.dialogueDocked='true';});return [...await faults(page,place.root),...await outOfReach(page,height<width&&!/shifts/.test(place.name)?place.root+' :is(.vt-head,.sx-head,.bc-head,.rv-panel[class] .rv-controls,.pt-crew,.pt-mid) button':place.root+' :is(.vt-head,.sx-head,.bc-head) button'),...place.name==='steelshield driving'?await pairs(page,place.root):[]];};
  let bad=await look();for(const end=Date.now()+6000;bad.length&&Date.now()<end;){await page.waitForTimeout(400);bad=await look();}
  for(const f of bad){found.push(size+' '+f);console.log('FAULT '+place.name+' · '+size+' · '+f);}
  await page.waitForTimeout(500);console.log('BOX '+place.name+' · '+size+' · '+await boxes(page,place.root));
  const picture=await page.screenshot({type:'jpeg',quality:74});writeFileSync(join(SHOTS,width+'x'+height+'_'+place.name+(pass&&' '+pass)+'.jpg'),picture);
 }}
 expect(found).toEqual([]);
});
test('panel and pad at every phone size: the sheets',async({page},info)=>{
 test.setTimeout(180000);mkdirSync(SHOTS,{recursive:true});const files=readdirSync(SHOTS).sort();
 for(const [width,height] of SIZES){const mine=files.filter(f=>f.startsWith(width+'x'+height+'_'));if(!mine.length)continue;const across=width>height?3:6,w=width>height?560:300;
  await page.setViewportSize({width:across*(w+12)+12,height:900});
  await page.setContent('<body style="margin:12px;background:#222;color:#fff;font:16px sans-serif;display:grid;grid-template-columns:repeat('+across+','+w+'px);gap:12px">'+mine.map(f=>'<figure style="margin:0"><figcaption>'+f.replace(/^.*_|\.jpg$/g,'')+'</figcaption><img style="width:100%" src="data:image/jpeg;base64,'+readFileSync(join(SHOTS,f)).toString('base64')+'"></figure>').join('')+'</body>');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await info.attach('sheet-'+width+'x'+height,{body:await page.screenshot({type:'jpeg',quality:80,fullPage:true}),contentType:'image/jpeg'});}
});
