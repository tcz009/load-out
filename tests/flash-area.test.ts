import {describe,expect,it} from 'vitest';
import {AREA,flashArea} from './flash-area';
const SPOTS=1000,FPS=60;
/** Four seconds of black where `on(spot, picture)` says which spots are lit. */
const film=(on:(c:number,i:number)=>boolean,colour=[255,255,255])=>{const d=new Uint8Array(SPOTS*3*FPS*4);for(let i=0;i<FPS*4;i++)for(let c=0;c<SPOTS;c++)if(on(c,i))d.set(colour,(i*SPOTS+c)*3);return d;};
const strobe=(i:number)=>i%10<5;
describe('flash area',()=>{
 it('adds up every spot that flashes in the same second, wherever it is',()=>{expect(flashArea(film((c,i)=>c%100<3&&strobe(i)),SPOTS).light).toBeCloseTo(.03);expect(flashArea(film((c,i)=>c%100<3&&strobe(i)),SPOTS).light).toBeGreaterThan(AREA);});
 it('does not add up spots that flash in different seconds',()=>{expect(flashArea(film((c,i)=>c<20&&strobe(i)&&(c<10?i<FPS:i>=FPS*2.5)),SPOTS).light).toBeCloseTo(.01);});
 it('lets three flashes a second through and catches the fourth',()=>{expect(flashArea(film((_,i)=>i>2&&(i-3)%20<10),SPOTS).light).toBe(0);expect(flashArea(film((_,i)=>i>2&&(i-3)%15<7),SPOTS).light).toBe(1);});
 it('counts strong red by itself',()=>{const red=flashArea(film((c,i)=>c<50&&strobe(i),[255,0,0]),SPOTS);expect(red.red).toBeCloseTo(.05);expect(flashArea(film((c,i)=>c<50&&strobe(i),[0,0,255]),SPOTS).red).toBe(0);});
});
