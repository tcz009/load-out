import {describe,expect,it} from 'vitest';
import {OnTheWay} from './e2e/quick-eyes';
const tick=()=>new Promise(r=>setTimeout(r,0));
describe('moves on their way while the test player looks',()=>{
 it('leave in order, never more than three unconfirmed, and rest waits for them all',async()=>{
  const m=new OnTheWay(3),sent:number[]=[],confirm:(()=>void)[]=[];let rested=false;
  const all=[1,2,3,4,5].map(n=>m.send(()=>{sent.push(n);return new Promise<void>(r=>confirm.push(r));}));
  await tick();expect(sent).toEqual([1,2,3]);confirm[1]();await tick();expect(sent).toEqual([1,2,3,4]);confirm[0]();await tick();expect(sent).toEqual([1,2,3,4,5]);await Promise.all(all);
  const rest=m.rest().then(()=>{rested=true;});await tick();expect(rested).toBe(false);for(const c of confirm)c();await rest;expect(rested).toBe(true);
 });
 it('a move that fails is not lost: the next one, or the rest, says so',async()=>{
  const m=new OnTheWay();await m.send(async()=>{await tick();throw Error('no such browser');});await expect(m.rest()).rejects.toThrow('no such browser');await expect(m.rest()).resolves.toBeUndefined();
 });
});
