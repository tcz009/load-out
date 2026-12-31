import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
// Proof only, never joined. Every drop-down in its own screen, drawn by the browser (before) and by the game (after):
// the colours asked for, the colours on the picture, and whether anything moved.
const ready=(page:Page,s:string)=>expect(page.locator(s)).toHaveAttribute('data-ready','true',{timeout:120000});
const truss=async(page:Page)=>{await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-room-gala').click();await page.getByTestId('truss-studio-toggle').click();};
const SCREENS:Record<string,(page:Page)=>Promise<unknown>>={
 telehandler:async p=>{await openWorkshopJob(p,'open-telehandler');await ready(p,'.tele-job');},
 riverside:async p=>{await openWorkshopJob(p,'open-pontoon-crew');await expect(p.locator('[data-pontoon=variant]')).toBeAttached({timeout:120000});await p.waitForTimeout(4000);},
 wheelie:async p=>{await openWorkshopJob(p,'open-nye-crew');await ready(p,'[data-testid=nye-job]');await p.locator('.vt-manifest > summary').click();},
 venue:async p=>{await openWorkshopJob(p,'open-venue-takeover');await ready(p,'[data-testid=venue-takeover]');await p.locator('.vt-manifest summary').click();},
 'own-event':async p=>{await openWorkshopJob(p,'open-own-event');await ready(p,'.ce-job');},
 'festival-panel':async p=>{await openWorkshopJob(p,'open-own-event');await ready(p,'.ce-job');await p.locator('[data-ce-action=instant]').first().click();await expect(p.locator('[data-lf=person]')).toBeAttached({timeout:60000});await p.waitForTimeout(1500);},
 followspot:async p=>{await p.evaluate(()=>localStorage.setItem('loadout.followspot.routines.v1',JSON.stringify({0:{tracking:95,intensity:95}})));await p.reload();await openWorkshopJob(p,'open-followspot');await expect(p.locator('[data-fs-routine]')).toBeAttached({timeout:120000});await p.waitForTimeout(3000);},
 truss,
 'truss-film':async p=>{await truss(p);await p.getByTestId('truss-studio-save').click();await p.locator('.tm-room-film-form summary').click();},
 drawing:async p=>{await truss(p);await p.getByTestId('truss-studio-drawing').click();},
};
const rule=(page:Page,on:boolean)=>page.evaluate(on=>{const w=window as unknown as {listRule?:CSSStyleRule;listText?:string};if(!w.listRule)for(const sheet of [...document.styleSheets])for(const r of [...sheet.cssRules])if(r instanceof CSSStyleRule&&r.selectorText.startsWith('select:where')){w.listRule=r;w.listText=r.style.cssText;}if(!w.listRule)return false;w.listRule.style.cssText=on?w.listText!:'';return true;},on);
const measure=(page:Page)=>page.evaluate(()=>{
 const shown=(e:Element)=>(e as HTMLElement).checkVisibility?.({checkVisibilityCSS:true,checkOpacity:true})!==false&&e.getBoundingClientRect().width>2;
 const name=(e:Element)=>e.tagName.toLowerCase()+' '+([...e.attributes].filter(a=>/^data-|^id$|aria-label/.test(a.name)).map(a=>a.name+'='+a.value).slice(0,2).join(' ')||e.textContent!.trim().slice(0,24));
 const place=[...document.querySelectorAll('button,input,select,a,summary,canvas,label,h2,h3')].filter(shown).map(e=>{const r=e.getBoundingClientRect();return {n:name(e),x:r.x,y:r.y,w:r.width,h:r.height};});
 return {place,lists:[...document.querySelectorAll('select')].map((e,i)=>{const c=getComputedStyle(e),s=e as HTMLSelectElement;return {i,n:name(e),shown:shown(e),colour:c.color,back:c.backgroundColor,off:s.disabled,size:e.getBoundingClientRect().width.toFixed(1)+' x '+e.getBoundingClientRect().height.toFixed(1),cut:s.scrollWidth-s.clientWidth};})};
});
/** The commonest colour of the box as it is on the picture. */
const drawn=async(page:Page,i:number)=>{const s=page.locator('select').nth(i);await s.scrollIntoViewIfNeeded({timeout:3000}).catch(()=>{});const shot=await s.screenshot({timeout:8000}).catch(()=>null);if(!shot)return null;
 const back=await page.evaluate(async b=>{const m=await createImageBitmap(new Blob([new Uint8Array(b)],{type:'image/png'})),c=document.createElement('canvas');c.width=m.width;c.height=m.height;const g=c.getContext('2d')!;g.drawImage(m,0,0);const d=g.getImageData(0,0,m.width,m.height).data,n=new Map<string,number>();for(let k=0;k<d.length;k+=4){const q=[d[k]>>3<<3,d[k+1]>>3<<3,d[k+2]>>3<<3].join(',');n.set(q,(n.get(q)??0)+1);}return [...n].sort((a,b)=>b[1]-a[1])[0][0];},[...shot]);return {shot,back};};
const light=(rgb:string)=>{const [r,g,b]=(rgb.match(/[\d.]+/g)??['0','0','0']).map(Number);return .2126*r+.7152*g+.0722*b;};
for(const [id,open] of Object.entries(SCREENS))test('lists: '+id,async({page},info)=>{
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await boot(page);await open(page);
 for(const [width,height] of [[390,844],[320,568],[844,390]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(900);const at=id+' '+width+'x'+height,got:Record<string,Awaited<ReturnType<typeof measure>>>={};
  // Both measured first, without scrolling between; the pictures come after.
  for(const when of ['before','after']){expect(await rule(page,when==='after'),'the shared rule is in the page').toBe(true);await page.waitForTimeout(350);got[when]=await measure(page);await info.attach([when,id,width].join('-'),{body:await page.screenshot(),contentType:'image/png'});}
  for(const when of ['before','after']){await rule(page,when==='after');await page.waitForTimeout(200);for(const l of got[when].lists.filter(l=>l.shown)){const d=await drawn(page,l.i);const gap=d?Math.abs(light(l.colour)-light(d.back)):-1;console.log('LIST',when,at,'|',l.n,'| size',l.size,'| words',l.colour,'asked',l.back,'drawn',d?.back??'?','|',!d?'not pictured':gap<70?'UNREADABLE':'readable',l.off?'(off)':'',l.cut>0?'words cut '+l.cut:'');}}
  const a=got.before.place,b=got.after.place,moved=a.length!==b.length?['other number of things '+a.length+' '+b.length]:a.flatMap((p,k)=>{const q=b[k],far=Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y),Math.abs(p.w-q.w),Math.abs(p.h-q.h));return far>.5?[p.n+' x'+(q.x-p.x).toFixed(1)+' y'+(q.y-p.y).toFixed(1)+' w'+(q.w-p.w).toFixed(1)+' h'+(q.h-p.h).toFixed(1)]:[];});
  console.log('MOVED',at,moved.length?moved.join(' ; '):'nothing');
 }
});
