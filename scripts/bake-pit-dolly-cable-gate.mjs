// Rebuild original pit art and matching transparent thumbnails. Run from repo
// root using the installed Playwright Chromium; game startup is not loaded.
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const ids=process.argv.length>2?process.argv.slice(2):['pit-folded','pit-dolly-empty','pit-dolly-loaded','pit-cable-gate'];
const root=fileURLToPath(new URL('..',import.meta.url)),port=Number(process.env.LOADOUT_PIT_BAKE_PORT||4269),url='http://127.0.0.1:'+port;
const server=await createServer({root,configFile:false,cacheDir:'./.vite-pit-bake',server:{host:'127.0.0.1',port,strictPort:true}});
await server.listen();
try {
 const browser=await chromium.launch({channel:process.env.LOADOUT_PIT_BAKE_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(url+'/__pit_bake',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>LOAD OUT pit bake</title>'}));
  page.on('pageerror',e=>console.error(e));await page.goto(url+'/__pit_bake');
  const res=await page.evaluate(async ids=>(await import('/scripts/pit-upgrade-thumbnail-browser.ts')).bakePitVariants(ids),ids);
  for(const id of ids){
   const b=Buffer.from(res[id].glb,'base64'),png=Buffer.from(res[id].png,'base64');
   if(b.toString('ascii',0,4)!=='glTF'||png.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('Invalid native art '+id);
   await writeFile(new URL('../public/assets/blueprint-kit/models/'+id+'.glb',import.meta.url),b);
   await writeFile(new URL('../public/assets/blueprint-kit/images/'+id+'.png',import.meta.url),png);
   const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)).trim()),primitives=j.meshes.flatMap(m=>m.primitives),positions=primitives.map(p=>j.accessors[p.attributes.POSITION]);
   const lo=[0,1,2].map(i=>Math.min(...positions.map(p=>p.min[i]))),hi=[0,1,2].map(i=>Math.max(...positions.map(p=>p.max[i]))),r=n=>Math.round(n*1e4)/1e4;
   console.log(id,JSON.stringify({dims:hi.map((n,i)=>r(n-lo[i])),bounds:[lo[0],hi[0],lo[2],hi[2]].map(r),triangles:primitives.reduce((n,p)=>n+j.accessors[p.indices??p.attributes.POSITION].count/3,0),drawCalls:primitives.length,bytes:b.length}),png.length+' png');
  }
 }finally{await browser.close();}
}finally{await server.close();}
