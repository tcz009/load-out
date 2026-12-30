import {defineConfig} from '@playwright/test';
// Plays the built demo from a folder, the way the public page serves it. DEMO_URL points it at the live page instead.
const PORT=Number(process.env.LOADOUT_TEST_PORT??4229),live=process.env.DEMO_URL,CHROMIUM_ARGS=process.env.CI?['--use-angle=gl-egl','--ignore-gpu-blocklist']:[];
const phone={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true};
export default defineConfig({
 testDir:'./tests/demo',workers:1,retries:0,timeout:150_000,expect:{timeout:8_000},
 reporter:[[process.env.CI?'line':'list'],['html',{outputFolder:'playwright-report',open:'never'}]],
 use:{baseURL:live??`http://127.0.0.1:${PORT}/load-out/`,trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:live?undefined:{command:`./node_modules/.bin/vite preview --mode demo --outDir demo-dist --base /load-out/ --host 127.0.0.1 --port ${PORT} --strictPort`,url:`http://127.0.0.1:${PORT}/load-out/healthz`,timeout:60_000},
 projects:[{name:'iphone-chromium',use:{browserName:'chromium',launchOptions:{args:CHROMIUM_ARGS},...phone}},{name:'iphone-webkit',use:{browserName:'webkit',...phone}}],
});
