import {afterEach,describe,expect,it,vi} from 'vitest';
import {freshSave} from '../src/flooring/mat-job';
import {TILES,TRUCK} from '../src/flooring/mat-plan';
import {matPage} from './mat-page';
import {playMats} from './e2e/mat-run-player';
/** The browser player of Flooring Crew went round and round for 30 minutes on a slow machine. */
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
const work=()=>({...freshSave(),phase:'work' as const});
describe('the browser player of Flooring Crew',()=>{
 it.each([[5,1],[3,1]])('finishes at %i pictures a second',async(fps,seed)=>{
  const p=matPage(work(),fps,seed);await p.play(playMats(p.page,{hands:'keys',most:1700000}));expect(p.job.s.phase).toBe('result');expect(p.minutes).toBeLessThan(14);
 },60000);
 it('says where it is and what the screen asks for when an empty will not go home, and stops in minutes',async()=>{
  const s=work();s.tiles=Array(TILES).fill(3);s.aboard=true;Object.assign(s.loads[0],{at:'down',x:1.118,y:0,z:2.2,yaw:0,left:0});Object.assign(s.loads[1],{at:'truck',left:0});
  // Something solid along the whole side of the lorry, for good.
  const p=matPage(s,15,1,j=>{j.guest={id:'a wall',x:TRUCK.x-TRUCK.hx-.4,z:TRUCK.z,halfX:.2,halfZ:3};});
  await expect(p.play(playMats(p.page,{hands:'keys',most:1700000}))).rejects.toThrow(/gave up: .*Step home0, machine at [-\d.]+, [-\d.]+, angle [-\d.]+ degrees, .*hint "/);expect(p.minutes).toBeLessThan(8);
 },60000);
});
