import {describe,expect,it} from 'vitest';
import {pictureHolder} from '../src/render/hold-pictures';
/** A window that gives a picture when told to. */
function screen(){
 let n=0,due=new Map<number,FrameRequestCallback>();const on=new Map<string,(()=>void)[]>();
 const win:any={requestAnimationFrame:(cb:FrameRequestCallback)=>{due.set(++n,cb);return n;},cancelAnimationFrame:(id:number)=>{due.delete(id);},addEventListener:(k:string,f:()=>void)=>on.set(k,[...on.get(k)??[],f]),dispatchEvent:(e:Event)=>{for(const f of on.get(e.type)??[])f();return true;}};
 return {win,picture(){const now=[...due.values()];due=new Map();for(const f of now)f(0);return now.length;}};
}
describe('reading the guide',()=>{
 it('stops a running job, and starts it again once',()=>{
  const {win,picture}=screen(),h=pictureHolder(win);let drawn=0;const loop=()=>{win.requestAnimationFrame(loop);drawn++;};win.requestAnimationFrame(loop);
  picture();picture();expect(drawn).toBe(2);const go=h.hold();/* the one already asked for still comes */picture();for(let i=0;i<20;i++)picture();expect(drawn).toBe(3);
  go();go();picture();picture();picture();expect(drawn).toBe(6);
 });
 it('a job that is left while the guide is up, or just after, never draws again',()=>{
  const {win,picture}=screen(),h=pictureHolder(win);let drawn=0,id=0;const loop=()=>{id=win.requestAnimationFrame(loop);drawn++;};loop();const first=h.hold();picture();expect(drawn).toBe(2);win.cancelAnimationFrame(id);first();picture();expect(drawn).toBe(2);
  loop();const second=h.hold();picture();const was=drawn;second();win.cancelAnimationFrame(id);picture();expect(drawn).toBe(was);
 });
 it('draws one picture when the phone is turned, loads on behind it, and lets go of the stick',()=>{
  const {win,picture}=screen(),h=pictureHolder(win);let drawn=0,loaded=0,let_go=0;win.addEventListener('blur',()=>let_go++);const loop=()=>{win.requestAnimationFrame(loop);drawn++;};loop();
  const go=h.hold();expect(let_go).toBe(1);picture();expect(drawn).toBe(2);win.dispatchEvent(new Event('resize'));picture();picture();expect(drawn).toBe(3);h.next(()=>loaded++);picture();expect(loaded).toBe(1);expect(drawn).toBe(3);go();picture();expect(drawn).toBe(4);
 });
 it('stops a clock and a wait that run outside the pictures, and takes up both where they were',()=>{
  let t=1000,n=0;const due=new Map<number,{at:number;then:()=>void}>(),clock={now:()=>t,wait:(then:()=>void,ms:number)=>{due.set(++n,{at:t+ms,then});return n;},drop:(id:never)=>{due.delete(id);}},pass=(ms:number)=>{t+=ms;for(const [id,a] of [...due])if(a.at<=t){due.delete(id);a.then();}};
  const h=pictureHolder(screen().win,clock);let called=0,dropped=0;h.later(()=>called++,500);const drop=h.later(()=>dropped++,500),began=h.now();pass(200);expect(h.now()-began).toBe(200);
  const a=h.hold(),b=h.hold();pass(60000);a();pass(60000);expect(h.now()-began).toBe(200);expect(called).toBe(0);let behind=0;h.later(()=>behind++,100);pass(5000);expect(behind).toBe(0);drop();
  b();b();pass(99);expect([called,behind]).toEqual([0,0]);pass(1);expect(behind).toBe(1);pass(199);expect(called).toBe(0);pass(1);expect([called,dropped]).toEqual([1,0]);expect(h.now()-began).toBe(500);
 });
});
