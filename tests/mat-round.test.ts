import {afterEach,describe,expect,it,vi} from 'vitest';
import {MatAssist} from '../src/flooring/mat-assist';
import {MatJob,freshSave,readSave} from '../src/flooring/mat-job';
import {GUESS,TILES} from '../src/flooring/mat-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {playMats} from './e2e/mat-run-player';
import {Clash} from './mat-bodies';
import {matPage} from './mat-page';
/** Rule 2 in Flooring Crew: three people carry 1.2 m mats off one pallet, and nobody and no mat
 * ever goes through anybody. Each one looks where the others will be before setting off. And
 * nobody is left standing for it: there is always a way on, or the crew ask for room. */
const work=()=>({...freshSave(),phase:'work' as const}),STEP=1/40;
/** Uneven pictures, as on a real phone: from 60 a second down to 4. */
const frames=(fps:number,seed:number)=>{let q=seed;return ()=>{q=(q*1664525+1013904223)>>>0;return Math.min(.3,(.6+q/2**32*.8)/fps);};};
/** How long each of the crew has stood stock still wanting on, and since when anybody was asked for room. */
class Standing{
 private run:number[]=[];private was:number[][]=[];private quiet=99;longest=0;untold=0;asked=false;
 at(dt:number,j:MatJob){const said=j.events.some(e=>e.cue==='no');this.asked||=said;this.quiet=said?0:this.quiet+dt;j.crew.forEach((h,i)=>{const w=h.walk,o=this.was[i];const still=!!o&&Math.hypot(w.x-o[0],w.z-o[1])<.05*dt&&Math.abs(w.heading-o[2])<.05*dt;this.run[i]=still&&(h.job==='carry'||h.job==='fetch')?(this.run[i]??0)+dt:0;this.was[i]=[w.x,w.z,w.heading];this.longest=Math.max(this.longest,this.run[i]);if(this.quiet>4)this.untold=Math.max(this.untold,this.run[i]);});}
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('Flooring Crew: nobody and no mat through anybody',()=>{
 it.each([[60,8],[24,6],[11,7],[4,2]])('the crew do the whole job at about %i pictures a second',(fps,seed)=>{
  const j=new MatJob(work()),a=new MatAssist(),c=new Clash(),s=new Standing(),next=frames(fps,seed);
  while(j.s.phase==='work'&&j.s.time<GUESS.due)for(let left=next();left>1e-6&&j.s.phase==='work';){const dt=Math.min(left,STEP);left-=dt;const o=a.next(dt,j);if(o.press)j.press();j.step(dt,o.input);c.at(dt,j);s.at(dt,j);j.events=[];}
  expect(j.s.phase).toBe('result');expect(j.laid).toBe(TILES);expect(c.total,JSON.stringify(c.secs)).toBe(0);expect(j.s.time).toBeLessThan(410);
 },60000);
 it.each([[60,8],[15,3],[4,10]])('a player does it by hand at about %i pictures a second',async(fps,seed)=>{
  const c=new Clash();let was=0;const p=matPage(work(),fps,seed,j=>{c.at(j.s.time-was,j);was=j.s.time;});await p.play(playMats(p.page,{hands:'keys',most:1700000}));
  expect(p.job.s.phase).toBe('result');expect(c.total,JSON.stringify(c.secs)).toBe(0);
 },90000);
 it('the player stands still, hands free or with a mat, wherever they can get to: the crew go round, or ask',()=>{
  const saves:string[]=[],at=[9,24,42],j=new MatJob(work()),a=new MatAssist();while(at.length&&j.s.time<GUESS.due){const o=a.next(STEP,j);if(o.press)j.press();j.step(STEP,o.input);j.events=[];if(j.laid>=at[0]&&!j.put&&j.hands<0&&!j.held&&j.s.loads.some(l=>l.at==='down'&&l.left>3)){at.shift();saves.push(JSON.stringify(j.save()));}}
  expect(saves).toHaveLength(3);const bad:string[]=[];let places=0;
  for(const [k,text] of saves.entries())for(const mat of [false,true])for(let x=-2.8;x<3;x+=1.4)for(let z=-3;z<13;z+=1.4){
   const s=readSave(text);s.aboard=false;const g=new MatJob(s);if(!pedestrianClear({x,z},g.around('me',false))||g.crew.some(h=>Math.hypot(h.walk.x-x,h.walk.z-z)<1))continue;
   Object.assign(g.me,{x,z,heading:(places*2.4)%6.28});if(mat){g.s.loads.find(l=>l.at==='down'&&l.left>0)!.left--;g.hands=TILES;}places++;
   const c=new Clash(),w=new Standing(),had=g.laid;for(let t=0;t<30;t+=STEP){g.step(STEP,{want:{x:0,z:0}});c.at(STEP,g);w.at(STEP,g);g.events=[];}
   if(c.total||w.untold>3.5||g.laid===had&&!w.asked)bad.push([k,mat?'mat':'free',x.toFixed(1),z.toFixed(1),'laid',g.laid-had,'in',c.total.toFixed(2),'stood',w.untold.toFixed(1)].join(' '));}
  expect(places).toBeGreaterThan(200);expect(bad).toEqual([]);
 },240000);
});
