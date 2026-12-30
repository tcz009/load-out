// Builds the free browser demo into demo-dist: three jobs, no installer, and none of the kit only the other jobs use.
import {spawnSync} from 'node:child_process';
import {copyFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const OUT='demo-dist';
/** Folders no demo job reads. tests/demo fails on any missing file, so a wrong entry here cannot go out unseen. */
const LEFT_OUT=['help-videos','pwa-update-guard.js'];
const run=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--mode','demo','--outDir',OUT],{stdio:'inherit'});
if(run.status)process.exit(run.status);
for(const f of LEFT_OUT)rmSync(join(OUT,f),{recursive:true,force:true});
writeFileSync(join(OUT,'.nojekyll'),'');copyFileSync('LICENSE',join(OUT,'LICENSE'));
let files=0,bytes=0,big=0;(function look(d){for(const f of readdirSync(d,{withFileTypes:true})){const p=join(d,f.name);if(f.isDirectory())look(p);else{const s=statSync(p).size;files++;bytes+=s;big=Math.max(big,s);}}})(OUT);
console.log(`Demo: ${files} files, ${(bytes/1e6).toFixed(1)} MB, biggest ${(big/1e6).toFixed(1)} MB`);
if(bytes>9e8||big>9e7){console.error('Too big for the public page');process.exit(1);}
