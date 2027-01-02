import {test} from '@playwright/test';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import type {AddressInfo} from 'node:net';
/* An experiment, never to be joined: which way of opening the page again gets back a file whose connection was really cut? */
test.use({serviceWorkers:'block'});
const plain=readFileSync('public/start-again.js','utf8');
const warm=(opts:string)=>`function reopen(){var gone=false,go=function(){if(!gone){gone=true;location.reload();}};setTimeout(go,15000);Promise.all([].map.call(document.querySelectorAll('script[type=module][src],link[rel=modulepreload]'),function(e){return fetch(e.src||e.href,${opts}).then(function(r){return r.arrayBuffer();}).catch(function(){});})).then(go,go);}`;
const swap=(f:string)=>plain.replace("'use strict';","'use strict';"+f).replace('keep(0); location.reload();','keep(0); reopen();').replace('function () { location.reload(); }, 800','reopen, 800');
const ways:Record<string,string>={plain,fetch:swap(warm('{}')),fetchReload:swap(warm("{cache:'reload'}")),address:swap("function reopen(){location.replace(location.pathname+'?again='+Date.now());}")};
for(const way of Object.keys(ways))for(const lost of [1,3])test(`${way}, lost for ${lost}`,async({page,baseURL},info)=>{
 test.setTimeout(120000);const to=new URL(baseURL!);let opened=0;const asks:string[]=[];
 const server=http.createServer((q,r)=>{const u=q.url!;if(u==='/'||u.startsWith('/?'))opened++;
  if(/\/assets\/three\.module-[^/]+\.js/.test(u)){const cut=opened<=lost;asks.push(opened+(cut?' cut':' sent'));if(cut){q.socket.destroy();return;}}
  if(u==='/start-again.js'){r.writeHead(200,{'content-type':'text/javascript'});r.end(ways[way]);return;}
  http.get({host:to.hostname,port:to.port,path:u,headers:{...q.headers,host:to.host}},a=>{r.writeHead(a.statusCode!,a.headers);a.pipe(r);}).on('error',()=>q.socket.destroy());});
 await new Promise<void>(d=>server.listen(0,'127.0.0.1',d));const t=Date.now();let clicked=0,ok=false;
 try{await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`,{waitUntil:'commit'});
  while(Date.now()-t<60000&&!ok){ok=await page.evaluate(()=>window.__loadoutReady===true).catch(()=>false);const b=page.locator('#start-again');if(!ok&&clicked<2&&await b.isVisible().catch(()=>false)){clicked++;await b.click({timeout:2000}).catch(()=>{});}await page.waitForTimeout(250);}
 }finally{console.log('WAY',info.project.name,way,'lost',lost,ok?'STARTED':'STUCK',((Date.now()-t)/1000).toFixed(1)+'s','openings',opened,'pressed',clicked,'asks',asks.join(', '));server.closeAllConnections();server.close();}
});
