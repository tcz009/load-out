import {defineConfig} from '@playwright/test';
const port=4206;
export default defineConfig({
 testDir:'./tests/e2e',testMatch:['cold-start.spec.ts','gaffer-deferred-offline.spec.ts','home-truck-hero.spec.ts'],workers:1,fullyParallel:false,retries:0,timeout:180000,expect:{timeout:15000},
 outputDir:'../gaffer-defer-browser-evidence',reporter:'list',
 use:{baseURL:`http://127.0.0.1:${port}`,trace:'retain-on-failure',screenshot:'only-on-failure',viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1},
 webServer:{command:`./node_modules/.bin/vite preview --host 127.0.0.1 --port ${port} --strictPort`,url:`http://127.0.0.1:${port}/healthz`,reuseExistingServer:false,timeout:120000},
 projects:[{name:'cloud-iphone-chromium',use:{browserName:'chromium',launchOptions:{executablePath:process.env.CHROME_EXECUTABLE_PATH||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']}}}]
});
