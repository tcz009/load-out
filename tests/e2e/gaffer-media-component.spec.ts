import {test,expect} from '@playwright/test';
import {readdirSync} from 'node:fs';
test.use({serviceWorkers:'block'});
for(const kind of ['intro','dispatch','early','overtime','depart'] as const)test('original full-frame '+kind+' decodes without the legacy popup',async({page})=>{
 const js=readdirSync(`${process.env.LOADOUT_DIST_DIR??'dist'}/assets`).find(name=>/^gaffer-cinematic-.*\.js$/.test(name));expect(js).toBeTruthy();
 await page.route('**/gaffer-media-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await page.goto('/gaffer-media-fixture');
 const report=await page.evaluate(async({js,kind})=>{const {GafferCinematic}=await import('/assets/'+js!);return new Promise(resolve=>{let state:any;const cine=new GafferCinematic(document.body,kind,()=>resolve({...state,removed:!document.querySelector('.gc-layer')}));const video=cine.root.querySelector('video')!;video.addEventListener('playing',()=>{state={width:video.videoWidth,muted:video.muted,medium:cine.root.dataset.medium,panel:!!cine.root.querySelector('.gc-panel')};cine.finish();});});},{js,kind});
 expect(report).toMatchObject({width:720,muted:true,medium:'video',panel:false,removed:true});
});
