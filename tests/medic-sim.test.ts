import {describe,expect,it} from 'vitest';
import {MedicSim} from '../src/medic/medic-sim';
import {START,crowdHomes} from '../src/medic/medic-plan';
function play(s:MedicSim,dt:number,most=150){const seen:string[]=[],faults=new Set<string>(),spent:Record<string,number>={};let t=0;
 while(s.phase!=='done'&&t<most){const c=s.crew();s.step(dt,c.want,c.hold,c.press,s.heading);t+=dt;spent[s.phase]=(spent[s.phase]??0)+dt;if(seen.at(-1)!==s.phase)seen.push(s.phase);for(const f of s.faults())faults.add(s.phase+': '+f);}
 return {seen,faults:[...faults],t,spent};}
describe('Nia in the crowd',()=>{
 it('has a crowd to walk through',()=>{expect(crowdHomes().length).toBeGreaterThan(45);});
 for(const [x,z] of [[START.x,START.z],[0,-16],[7,-15],[-12,-3],[-3,-.9],[7.5,-2],[0,-6]])it('plays to the end from '+x+','+z,()=>{const r=play(new MedicSim({x,z}),1/40);console.log(x,z,r.t.toFixed(1),JSON.stringify(r.spent,(_,v)=>typeof v==='number'?+v.toFixed(1):v));expect(r.faults).toEqual([]);expect(r.seen.at(-1)).toBe('done');expect(r.t).toBeLessThan(75);});
});
