import {afterEach,describe,expect,it,vi} from 'vitest';import {onResize} from '../src/render/on-resize';
afterEach(()=>vi.unstubAllGlobals());
function page(){let tell=()=>{};const frames=new Map<number,()=>void>();let n=0,off=0;
 vi.stubGlobal('ResizeObserver',class{constructor(f:()=>void){tell=f;}observe(){}unobserve(){}disconnect(){off++;}});
 vi.stubGlobal('requestAnimationFrame',(f:()=>void)=>{frames.set(++n,f);return n;});vi.stubGlobal('cancelAnimationFrame',(i:number)=>frames.delete(i));
 return {tell:()=>tell(),frame:()=>{const now=[...frames.values()];frames.clear();now.forEach(f=>f());},off:()=>off};}
describe('a new size is answered on the next picture',()=>{
 it('never while the browser is measuring, and once for many sizes',()=>{const p=page(),answer=vi.fn();onResize(answer);p.tell();p.tell();expect(answer).not.toHaveBeenCalled();p.frame();expect(answer).toHaveBeenCalledTimes(1);p.tell();p.frame();expect(answer).toHaveBeenCalledTimes(2);});
 it('never after the job has closed',()=>{const p=page(),answer=vi.fn(),watch=onResize(answer);p.tell();watch.disconnect();p.frame();expect(answer).not.toHaveBeenCalled();expect(p.off()).toBe(1);});
});
