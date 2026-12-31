// From repo root: node scripts/bake-creative-package-thumbnails.mjs [package id ...]
// Renders the actual installed CreativeScene, in one isolated browser/page.
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
const root=fileURLToPath(new URL('..',import.meta.url));
const port=Number(process.env.LOADOUT_PACKAGE_BAKE_PORT||4239);
const url='http://127.0.0.1:'+port;
const server=await createServer({root,configFile:false,cacheDir:'./.vite-package-bake',server:{host:'127.0.0.1',port,strictPort:true}});
await server.listen();
try{
 const browser=await chromium.launch({channel:process.env.LOADOUT_BAKE_BROWSER||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  page.on('pageerror',err=>console.error(err));
  await page.route(url+'/__package_bake',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>LOAD OUT package artwork bake</title>'}));
  await page.goto(url+'/__package_bake');
  const images=await page.evaluate(async only=>{
   const {renderCreativePackageThumbnails}=await import('/scripts/creative-package-thumbnails-browser.ts');
   return await renderCreativePackageThumbnails(384,256,only);
  },process.argv.slice(2));
  const dir=new URL('../public/assets/creative-packages/',import.meta.url);
  await mkdir(dir,{recursive:true});
  for(const [id,{data,pieces}] of Object.entries(images)){
   const prefix='data:image/webp;base64,';
   if(!/^set-[a-z-]+$/.test(id)||!data.startsWith(prefix))throw new Error('Invalid thumbnail: '+id);
   const bytes=Buffer.from(data.slice(prefix.length),'base64');
   await writeFile(new URL(id+'.webp',dir),bytes);
   console.log(id,pieces+' actual game pieces',bytes.length+' bytes');
  }
 }finally{await browser.close();}
}finally{await server.close();}
