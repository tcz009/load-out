import {describe,expect,test} from 'vitest';
import {readFileSync} from 'node:fs';
import {CREATIVE_ASSETS} from '../src/venues/creative-plan';
import {CREATIVE_PACKAGE_IDS,CREATIVE_PACKAGE_THUMBNAILS} from '../src/venues/creative-package-art';

describe('whole-package catalogue artwork',()=>{
 test('every build set has distinct, compact, deployment-relative WebP artwork',()=>{
  const packages=CREATIVE_ASSETS.filter(a=>a.group==='Build sets');
  expect([...CREATIVE_PACKAGE_IDS].sort()).toEqual(packages.map(a=>a.id).sort());
  const urls=packages.map(a=>CREATIVE_PACKAGE_THUMBNAILS[a.id]);
  expect(new Set(urls).size).toBe(packages.length);
  for(const p of packages){
   expect(p.parts.length).toBeGreaterThan(1);
   expect(CREATIVE_PACKAGE_THUMBNAILS[p.id]).toMatch(new RegExp('assets/creative-packages/'+p.id+'\\.webp$'));
   const file=readFileSync(new URL('../public/assets/creative-packages/'+p.id+'.webp',import.meta.url));
   expect(file.toString('ascii',0,4)).toBe('RIFF');
   expect(file.toString('ascii',8,12)).toBe('WEBP');
   expect(file.length).toBeGreaterThan(1000);
   expect(file.length).toBeLessThan(64*1024);
  }
 });
});
