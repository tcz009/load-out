import { readdirSync,readFileSync,statSync } from 'node:fs';
import {join,resolve} from 'node:path';
import {expect,test} from 'vitest';
const ROOT=resolve(import.meta.dirname,'..');
const textExt=/\.(?:ts|js|mjs|json|html|css|svg|webmanifest|txt)$/i;
function files(dir:string):string[]{
 return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):e.isFile()&&textExt.test(e.name)?[join(dir,e.name)]:[]);
}
test('runtime source and public text contain no high-confidence credentials or private deployment addresses',()=>{
 const patterns=[
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{25,}|github_pat_[A-Za-z0-9_]{40,})\b/,
  /\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{24,}|sk_live_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{35})\b/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\b192\.168\.\d{1,3}\.\d{1,3}\b|\b[\w.-]+\.ts\.net\b/i,
 ];
 const paths=[...files(join(ROOT,'src')),...files(join(ROOT,'public')),join(ROOT,'index.html')];
 const flagged=paths.filter(f=>statSync(f).size<=4_000_000&&patterns.some(r=>r.test(readFileSync(f,'utf8')))).map(f=>f.slice(ROOT.length+1));
 // Only print file paths on failure, never the matching contents.
 expect(flagged).toEqual([]);
});
