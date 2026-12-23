import {test,expect} from '@playwright/test';
import {readdirSync} from 'node:fs';
test.use({serviceWorkers:'block'});
for(const kind of ['intro','dispatch','early','overtime','depart'] as const)test('original compact '+kind+' decodes without the legacy popup',async({page})=>{
 const files=readdirSync(`${process.env.LOADOUT_DIST_DIR??'dist'}/assets`);const js=files.find(name=>/^gaffer-cinematic-.*\.js$/.test(name));const css=files.find(name=>/^gaffer-cinematic-.*\.css$/.test(name));expect(js).toBeTruthy();expect(css).toBeTruthy();
 await page.route('**/gaffer-media-fixture',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="stylesheet" href="/assets/${css}"></head><body><div id="radio" style="width:320px;height:64px"></div></body></html>`}));
 await page.goto('/gaffer-media-fixture');
 const report=await page.evaluate(async({js,kind})=>{const {GafferCinematic}=await import('/assets/'+js!);return new Promise(resolve=>{let state:any;const cine=new GafferCinematic(document.getElementById('radio')!,kind,()=>resolve({...state,removed:!document.querySelector('.gc-layer')}));const video=cine.root.querySelector('video')!;video.addEventListener('playing',()=>{state={width:video.videoWidth,muted:video.muted,medium:cine.root.dataset.medium,panel:!!cine.root.querySelector('.gc-panel'),compact:video.getBoundingClientRect().width<=54,nonmodal:!cine.root.hasAttribute('aria-modal')};cine.finish();});});},{js,kind});
 expect(report).toMatchObject({width:720,muted:true,medium:'video',panel:false,compact:true,nonmodal:true,removed:true});
});
