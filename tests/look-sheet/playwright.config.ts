import {defineConfig} from '@playwright/test';
/** Not part of the test run. See look-sheet.spec.ts. */
export default defineConfig({testDir:'.',testIgnore:'**/._*',outputDir:'../../test-results/look-sheet-run',workers:1,reporter:'line',timeout:600000,
 use:{baseURL:'http://127.0.0.1:4418',channel:'chrome',serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:Number(process.env.SCALE??1),isMobile:true,hasTouch:true,launchOptions:{args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']}},
 webServer:{command:'npx vite --host 127.0.0.1 --port 4418 --strictPort',cwd:process.env.ROOT??'../..',url:'http://127.0.0.1:4418/',timeout:60000}});
