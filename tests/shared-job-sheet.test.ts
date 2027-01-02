import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {expect,it} from 'vitest';
/** A job that wears `bc-shift` gets its place on the screen from one shared sheet. Fizzy Pop Run only had it because something
 * it used happened to bring it along; when that changed, the whole job lay below the screen. So each asks for it by name. */
it('every job that wears the shared job sheet asks for it itself, or through a file that it imports',()=>{
 const files=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts')&&!f.split('/').pop()!.startsWith('._')).map(f=>join('src',f)),text=new Map(files.map(f=>[f,readFileSync(f,'utf8')]));
 const uses=(f:string)=>[...text.get(f)!.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?from\s*)?['"](\.[^'"]+)['"]/g)].map(m=>join(f,'..',m[1]));
 const has=(from:string)=>{const seen=new Set([from]),todo=[from];for(let f=todo.pop();f;f=todo.pop())for(const u of uses(f)){if(u.endsWith('barrier-shift.css'))return true;const t=text.has(u+'.ts')?u+'.ts':text.has(join(u,'index.ts'))?join(u,'index.ts'):'';if(t&&!seen.has(t)){seen.add(t);todo.push(t);}}return false;};
 const wear=files.filter(f=>/(?:className\s*=\s*|class=\\?)['"`][^'"`]*\bbc-shift\b/.test(text.get(f)!));
 expect(wear.length).toBeGreaterThan(25);expect(wear.filter(f=>!has(f))).toEqual([]);
});
