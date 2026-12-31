import {expect,test,type Locator,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob,workshopJob} from './helpers';
import {operation,finishStrike} from './creative-show-helpers';
/** Not a test: walks story mode and the big festival as a new player would, at 1x, and keeps a picture and the words of every step. */
test.use({serviceWorkers:'block'});
test.skip(({browserName})=>browserName!=='chromium','Pictures from one browser are enough.');
let n=0;
async function shot(page:Page,info:TestInfo,part:string,name:string,root:Locator|null=null){
 const id=part+'-'+String(++n).padStart(2,'0')+'-'+name.replace(/[^a-z0-9-]+/gi,'-').slice(0,40);
 const seen=await page.evaluate(()=>{const on=(e:Element)=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
  const b=[...document.querySelectorAll('button,summary,select')].filter(on).map(e=>((e as HTMLButtonElement).disabled?'(off) ':'')+(e.textContent??'').trim().replace(/\s+/g,' ').slice(0,70)).filter(Boolean);
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),t:string[]=[];while(w.nextNode()){const p=w.currentNode.parentElement,x=(w.currentNode.textContent??'').trim().replace(/\s+/g,' ');if(p&&x.length>3&&!p.closest('button,script,style,select')&&on(p))t.push(x);}
  return {b,t:[...new Set(t)]};});
 const data=root?await root.evaluate(e=>({...(e as HTMLElement).dataset})):{};
 await info.attach(id+'.jpg',{body:await page.screenshot({type:'jpeg',quality:72}),contentType:'image/jpeg'});
 await info.attach(id+'.txt',{body:JSON.stringify({data,...seen},null,0),contentType:'text/plain'});
}
test('story',async({page},info)=>{
 test.setTimeout(1_500_000);n=0;await boot(page);await page.waitForTimeout(2500);await shot(page,info,'story','home');
 await (await workshopJob(page,'open-tour-day')).scrollIntoViewIfNeeded();await page.waitForTimeout(800);await shot(page,info,'story','where it is in the menu');await openWorkshopJob(page,'open-tour-day');const job=page.getByTestId('tour-day');await expect(job).toHaveAttribute('data-ready','true',{timeout:120000});await page.waitForTimeout(2500);await shot(page,info,'story','first screen',job);
 const act=(id:string)=>job.locator('[data-tour-action="'+id+'"]').first(),ready=async(b:Locator)=>await b.isVisible().catch(()=>false)&&await b.isEnabled().catch(()=>false);
 await act('open-story').click();const started=Date.now();let last='',same=0;
 for(let i=0;i<150&&Date.now()-started<1_300_000;i++){
  await page.waitForTimeout(1200);
  const key=await job.evaluate(e=>[e.dataset.storyChapter,e.dataset.storyShow,e.dataset.storyPhase,e.dataset.phase].join(' '));
  if(key!==last){last=key;same=0;await page.waitForTimeout(1500);await shot(page,info,'story',key,job);}
  else if(++same>25){await shot(page,info,'story','stuck '+key,job);break;}
  const spare=job.locator('[data-tour-action="repair"]').first();
  if(await ready(act('story-next'))){await act('story-next').click();continue;}
  if(await ready(act('story-check'))){await act('story-check').click();continue;}
  if(await ready(act('diagnose'))){await act('diagnose').click();await page.waitForTimeout(900);await shot(page,info,'story','fault',job);const m=job.getByRole('button',{name:/M-02|F-02/}).first();if(await ready(m))await m.click();else if(await ready(spare))await spare.click();await page.waitForTimeout(900);await shot(page,info,'story','mended',job);continue;}
  if(await ready(act('advance'))){await act('advance').click();continue;}
  if(await ready(act('crew'))){await act('crew').click();continue;}
  if(await page.evaluate(()=>document.querySelector<HTMLElement>('[data-testid=tour-day]')?.dataset.storyPhase==='chapter-complete')&&same>4)break;
 }
 await shot(page,info,'story','end',job);
});
test('festival',async({page},info)=>{
 test.setTimeout(1_500_000);n=0;await boot(page);await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival');
 await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:180000});await page.waitForTimeout(2500);await shot(page,info,'fest','first screen',job);
 await job.locator('[data-f2f="guided"]').click();const next=job.getByTestId('f2f-next'),place=job.getByTestId('f2f-place-control'),assist=job.getByTestId('f2f-assist'),tin=job.getByTestId('f2f-hardware'),med=job.getByTestId('f2f-medical');
 const ready=async(b:Locator)=>await b.isVisible().catch(()=>false)&&await b.isEnabled().catch(()=>false);const started=Date.now();let last='',same=0;
 for(let i=0;i<400&&Date.now()-started<1_200_000;i++){
  await page.waitForTimeout(700);const key=await job.evaluate(e=>'step '+e.dataset.step+(e.dataset.holding?' holding '+e.dataset.holding:''));
  if(key!==last){last=key;same=0;await page.waitForTimeout(700);await shot(page,info,'fest',key,job);}else if(++same>60){await shot(page,info,'fest','stuck '+key,job);break;}
  if(await job.getAttribute('data-finished')==='true')break;
  if(await job.getAttribute('data-hardware-checked')==='false'&&await ready(tin)){await tin.click();continue;}
  if(await ready(place)){await place.click();continue;}
  if(await job.getAttribute('data-holding')==='unload'){await page.keyboard.down('ArrowUp');await page.waitForTimeout(2500);await page.keyboard.up('ArrowUp');continue;}
  if(await ready(assist)){await assist.click();continue;}
  if(await ready(next)){await next.click();continue;}
 }
 for(const s of [3,12,30]){await page.waitForTimeout(s*1000);await shot(page,info,'fest','show after '+s,job);}
 if(await ready(med)){await med.click();await page.waitForTimeout(2500);await shot(page,info,'fest','medical point',job);}
 for(const a of ['lounge','crowd','continue']){const b=job.locator('[data-f2f="'+a+'"]');if(await ready(b)){await b.click();await page.waitForTimeout(3500);await shot(page,info,'fest','press '+a);}}
});
test('own event',async({page},info)=>{
 test.setTimeout(1_200_000);n=0;await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:120000});await page.waitForTimeout(2500);await shot(page,info,'own','first screen',root);
 const action=(a:string)=>root.locator('[data-ce-action="'+a+'"]').first(),field=(a:string)=>root.locator('[data-ce="'+a+'"]');
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();await shot(page,info,'own','management open',root);await action('instant').click();
 const place=async(id:string,x:number,z:number)=>{await root.locator('[data-ce-action=pick][data-id='+id+']').first().click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('set-lounge',0,-12);await shot(page,info,'own','stage down',root);await place('set-power',15,0);await place('set-pit',0,-2);
 for(const [word,x,z] of [['medical-tent',-12,10],['burger food van',10,12],['toilet',14,14]] as const){await field('search').fill(word);await page.waitForTimeout(500);const hit=root.locator('[data-ce-action=pick]:visible').first();if(!await hit.count()){await shot(page,info,'own','nothing found '+word,root);continue;}const id=await hit.getAttribute('data-id');if(id)await place(id,x,z);}
 await shot(page,info,'own','site ready',root);await action('go').click();await expect(root).toHaveAttribute('data-running','true');await page.waitForTimeout(3000);await shot(page,info,'own','show starts',root);
 await operation(root,'open').click();const panel=root.locator('.ce-living');await expect(panel).toBeVisible();await shot(page,info,'own','gates open',root);await panel.getByRole('button',{name:'Let people in'}).click();
 const people=await panel.locator('[data-lf=person] option').evaluateAll(o=>o.map(e=>[(e as HTMLOptionElement).value,e.textContent??'']));await info.attach('own-people.txt',{body:JSON.stringify(people),contentType:'text/plain'});
 for(const s of [5,20,40]){await page.waitForTimeout(s*1000);await shot(page,info,'own','living after '+s,root);}
 const nia=people.find(p=>/nia|medic|welfare/i.test(p[1]!));if(nia){await panel.locator('[data-lf=person]').selectOption(nia[0]!);await panel.getByRole('button',{name:'Find person in 3D'}).click();for(const s of [2,6,12,20]){await page.waitForTimeout(s*1000);await shot(page,info,'own','medic after '+s,root);}}
 await operation(root,'hold').click();await operation(root,'changeover').click();await operation(root,'close').click();await shot(page,info,'own','closed',root);await finishStrike(root);await page.waitForTimeout(1500);await shot(page,info,'own','end',root);
});
