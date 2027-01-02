import {expect,test,type Page} from '@playwright/test';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
/* On GitHub on 2 January one of the game's files was lost on the way, and the page stood on "Packing the van…" for good:
 * a browser neither runs a module with a missing part nor asks for it again. A phone on a train does the same. */
test.use({serviceWorkers:'block'});
/** The game behind a small server that really cuts the line on one file, for this many openings of the page. Blocking the file in the browser
 * is not the same thing: an iPhone remembers the lost file and does not ask again (2 January), and only a cut line shows that. */
const lose=async(baseURL:string,times:number)=>{
 const to=new URL(baseURL),seen={opened:0,url:'',close:()=>{}};
 const server=http.createServer((q,r)=>{if(q.url==='/')seen.opened++;if(/\/assets\/three\.module-[^/]+\.js/.test(q.url!)&&seen.opened<=times){q.socket.destroy();return;}
  http.get({host:to.hostname,port:to.port,path:q.url,headers:{...q.headers,host:to.host}},a=>{r.writeHead(a.statusCode!,a.headers);a.pipe(r);}).on('error',()=>q.socket.destroy());});
 await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));seen.url=`http://127.0.0.1:${(server.address() as AddressInfo).port}/`;seen.close=()=>{server.closeAllConnections();server.close();};return seen;
};
const ready=(page:Page)=>page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90000});
const count=(page:Page)=>page.evaluate(()=>sessionStorage.getItem('loadout.start-again'));
test('one file lost on the way: the game goes back for it by itself',async({page,baseURL})=>{
 const seen=await lose(baseURL!,1);try{await page.goto(seen.url,{waitUntil:'commit'});await ready(page);await expect(page.locator('#screen-home')).toBeVisible();expect(seen.opened).toBe(2);expect(await count(page),'the count starts again').toBeNull();}finally{seen.close();}
});
test('a file that stays lost: two more goes, then a button that works',async({page,baseURL},info)=>{
 const seen=await lose(baseURL!,3);try{
 await page.addInitScript(()=>localStorage.setItem('a-save','kept'));await page.setViewportSize({width:320,height:568});await page.goto(seen.url,{waitUntil:'commit'});
 const again=page.locator('#start-again');await expect(again).toBeVisible({timeout:60000});await expect(page.locator('#boot-screen p')).toContainText('Check your signal');await page.waitForTimeout(4000);expect(seen.opened,'no endless loop').toBe(3);
 /* The words can be read, and stand in the middle with the button. */const words=await page.locator('#boot-screen p').evaluate(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e).color.match(/\d+/g)!.map(Number);return {middle:Math.abs(r.x+r.width/2-innerWidth/2),top:r.y,light:Math.min(...c.slice(0,3))};});expect(words.middle).toBeLessThan(3);expect(words.top).toBeGreaterThan(120);expect(words.light).toBeGreaterThan(200);const b=(await again.boundingBox())!;expect(Math.min(b.width,b.height)).toBeGreaterThanOrEqual(44);expect(b.x>=0&&b.x+b.width<=320&&b.y+b.height<=568,'on the screen').toBe(true);const path=info.outputPath('lost-file-320x568.png');await page.screenshot({path});await info.attach('lost-file-320x568.png',{path,contentType:'image/png'});
 await again.click();await ready(page);await expect(page.locator('#screen-home')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('a-save'))).toBe('kept');expect(seen.opened,'one press is enough').toBe(4);
 }finally{seen.close();}
});
