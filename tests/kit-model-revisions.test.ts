import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,test} from 'vitest';
import {KIT_MODEL_URLS,REVISED_KIT_MODELS} from '../src/truss/kit-bench';
test('a redrawn kit model has a new address, so no phone keeps the old shape',()=>{
 for(const [path,revision] of Object.entries(REVISED_KIT_MODELS)){
  const file=readFileSync('public/assets/blueprint-kit/'+path),id=path.replace(/^models\/|\.glb$/g,'');
  expect(createHash('sha256').update(file).digest('hex').slice(0,8),path).toBe(revision);
  expect((KIT_MODEL_URLS as Record<string,string>)[id]).toContain('?v='+revision);
 }
});
