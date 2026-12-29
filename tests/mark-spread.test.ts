import {expect,it} from 'vitest';
import {spreadMarks} from '../src/nye/mark-spread';
const apart=(l:{x:number;y:number}[])=>Math.min(...l.flatMap((a,i)=>l.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))));
it('marks with room do not move',()=>{const l=[{x:40,y:80},{x:120,y:82},{x:120,y:200}];expect(spreadMarks(l,390)).toEqual(l);});
it('five flame marks bunched on a phone on its side all come clear, in the same order and inside the view',()=>{
 for(const left of [10,55,300,440]){const l=[0,1,2,3,4].map(i=>({x:left+i*15,y:188+i})),out=spreadMarks(l,470);expect(apart(out)).toBeGreaterThan(44);expect(out.map((_,i)=>i).sort((a,b)=>out[a].x-out[b].x)).toEqual([0,1,2,3,4]);expect(Math.min(...out.map(p=>p.x))).toBeGreaterThanOrEqual(22);expect(Math.max(...out.map(p=>p.x))).toBeLessThanOrEqual(448);}
});
it('two marks on the same spot still come apart',()=>expect(apart(spreadMarks([{x:200,y:90},{x:200,y:90}],470))).toBeGreaterThan(44));
