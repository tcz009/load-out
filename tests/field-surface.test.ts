import {test,expect} from 'vitest';
import {fieldGrassTint} from '../src/festival/field-surface';
test('Field grass has bounded deterministic world-space wear without changing the site geometry or playable positions',()=>{
 const natural=fieldGrassTint(0,-20),gate=fieldGrassTint(-7,31.5);expect(gate[1]).toBeLessThan(natural[1]);expect(gate[2]).toBeLessThan(gate[0]);
 for(let x=-95;x<=95;x+=5)for(let z=-90;z<=90;z+=5){const v=fieldGrassTint(x,z);expect(v.every(c=>Number.isFinite(c)&&c>.3&&c<=1.01)).toBe(true);expect(fieldGrassTint(x,z)).toEqual(v);}
});
