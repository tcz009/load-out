// Rebuild original pit art and matching transparent thumbnails. Run from repo
// root using the installed Playwright Chromium; game startup is not loaded.
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const ids=process.argv.length>2?process.argv.slice(2):['blms-sensor-barrier','blms-junction','blms-controller','blms-flightcase'];
const root=fileURLToPath(new URL('..',import.meta.url)),port=Number(process.env.LOADOUT_BLMS_BAKE_PORT||4279),url='http://127.0.0.1:'+port;
const server=await createServer({root,configFile:false,cacheDir:'./.vite-blms-bake',server:{host:'127.0.0.1',port,strictPort:true}});
await server.listen();
try {
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(url+'/__pit_bake',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>LOAD OUT pit bake</title>'}));
  page.on('pageerror',e=>console.error(e));await page.goto(url+'/__pit_bake');
  const res=await page.evaluate(async ids=>(await import('/scripts/blms-thumbnail-browser.ts')).bakeBlms(ids),ids);
  await mkdir(new URL('../public/assets/blms-kit/models/',import.meta.url),{recursive:true});
  await mkdir(new URL('../public/assets/blms-kit/images/',import.meta.url),{recursive:true});
  for(const id of ids){
   const b=Buffer.from(res[id].glb,'base64'),png=Buffer.from(res[id].png,'base64');
   if(b.toString('ascii',0,4)!=='glTF'||png.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('Invalid native art '+id);
   await writeFile(new URL('../public/assets/blms-kit/models/'+id+'.glb',import.meta.url),b);
   await writeFile(new URL('../public/assets/blms-kit/images/'+id+'.png',import.meta.url),png);
   const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)).trim()),primitives=j.meshes.flatMap(m=>m.primitives),positions=primitives.map(p=>j.accessors[p.attributes.POSITION]);
   const lo=[0,1,2].map(i=>Math.min(...positions.map(p=>p.min[i]))),hi=[0,1,2].map(i=>Math.max(...positions.map(p=>p.max[i]))),r=n=>Math.round(n*1e4)/1e4;
   console.log(id,JSON.stringify({dims:hi.map((n,i)=>r(n-lo[i])),bounds:[lo[0],hi[0],lo[2],hi[2]].map(r),triangles:primitives.reduce((n,p)=>n+j.accessors[p.indices??p.attributes.POSITION].count/3,0),drawCalls:primitives.length,bytes:b.length}),png.length+' png');
  }
 }finally{await browser.close();}
}finally{await server.close();}
