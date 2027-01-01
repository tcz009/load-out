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
});
