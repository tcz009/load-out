import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {BACK_TO_MENU,DEMO_LEVELS,PUBLIC_DEMO,demoAllows,demoHasLevel,demoNextLevel,demoStorage} from '../src/ui/public-demo';
describe('the free browser demo',()=>{
 it('is off in every ordinary build',()=>{expect(PUBLIC_DEMO).toBe(false);expect(BACK_TO_MENU).toBe('Back to the Workshop');});
 it('opens its own jobs and none of the others the menu knows',()=>{
  const app=readFileSync('src/ui/app.ts','utf8'),all=[...app.matchAll(/case '((?:open|pick|nav|workshop|resume)-[a-z-]+)'/g)].map(m=>m[1]);expect(all.length).toBeGreaterThan(50);
  expect(all.filter(demoAllows).sort()).toEqual(['nav-home','nav-settings','open-barrier-shift','open-demo-load','open-help','open-toilet-compound','resume-shift']);
  for(const a of ['confirm-start','result-replay','result-next','send','pause','close-modal'])expect(demoAllows(a),a).toBe(true);});
 it('has two loads, one after the other',()=>{expect(DEMO_LEVELS.map(l=>l.title)).toEqual(['First Day, First Deck','Let There Be Bass']);expect(demoNextLevel(DEMO_LEVELS[0].id)).toBe(DEMO_LEVELS[1]);expect(demoNextLevel(DEMO_LEVELS[1].id)).toBeUndefined();expect(demoHasLevel(DEMO_LEVELS[0].id,'getout')).toBe(false);expect(demoHasLevel('L050','career')).toBe(false);});
 it('keeps its save apart',()=>{const m=new Map<string,string>(),s=demoStorage({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}})!;s.setItem('a','1');expect([...m.keys()]).toEqual(['demo.a']);expect(s.getItem('a')).toBe('1');s.removeItem('a');expect(m.size).toBe(0);});
});
