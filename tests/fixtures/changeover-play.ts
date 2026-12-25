import {expect,it} from 'vitest';
import {pedestrianClear,pedestrianSegmentClear} from '../../src/render/pedestrian-nav';
import {STADIUM_STAGES,availableMoves,confirmStage,initialStadium,movePitch,moveStock,nextStage,pitchAction,stageReady,type StadiumState} from '../../src/stadium/stadium-changeover-state';
import {PITCH,ROLL} from '../../src/stadium/stadium-kits';
import {StadiumSim} from '../../src/stadium/stadium-sim';
import {overlap} from './exterior-play';
/** Step every real tick of the changeover and collect anything impossible. */
export class Changeover{
 sim:StadiumSim;seconds=0;faults=new Map<string,number>();handled=new Set<number>();
 private old:Float64Array;private from:string[];
 constructor(public s:StadiumState){this.sim=new StadiumSim(s);this.old=new Float64Array(this.sim.items.length*4);this.from=[];this.pieces(false);}
 note(k:string){this.faults.set(k,(this.faults.get(k)??0)+1);}
 /** The next correct order, exactly as a player taps it. */
 order(){const p=pitchAction(this.s),m=availableMoves(this.s)[0];if(p){this.s=movePitch(this.s,p.id);this.sim.pitch(p.id);return p.id;}if(m){this.s=moveStock(this.s,m.id,m.to);this.sim.move(m.id,m.to);return m.id+'>'+m.to;}return null;}
 play(limit=600){
  const s=this.sim;let n=0,old=this.snap();
  for(;s.busy;n++){if(n>limit*60)throw new Error('Never finished: '+s.activity+JSON.stringify([...this.faults]));s.tick();const now=this.snap();this.check(old,now);old=now;}
  this.seconds+=n/60;
 }
 snap(){const s=this.sim;return {crew:s.crew.map(c=>({x:c.x,y:c.y,z:c.z})),fork:{...s.fork},pallets:s.pallets.map(p=>({x:p.x,y:p.y,z:p.z}))};}
 /** Compare each of the 700-odd pieces with the last tick, without allocating. */
 private pieces(check:boolean){
  const o=this.old,all=this.sim.items;for(let i=0,n=0;i<all.length;i++,n+=4){const p=all[i],art=p.def.art,was=this.from[i];
   if(check){if(Math.abs(p.x-o[n])>.3||Math.abs(p.y-o[n+1])>.3||Math.abs(p.z-o[n+2])>.3)this.note('piece jumped '+p.def.kit+' '+art+' '+was+'>'+p.at);
    if(Math.abs(p.k-o[n+3])>.03&&(art in ROLL||art==='bag'||art==='heap'))this.note('piece grew at once '+art);if(was==='pallet'&&p.at==='set')this.note('piece never carried '+art);}
   if(p.at==='hand')this.handled.add(i);o[n]=p.x;o[n+1]=p.y;o[n+2]=p.z;o[n+3]=p.k;this.from[i]=p.at;}
 }
 check(a:ReturnType<Changeover['snap']>,b:ReturnType<Changeover['snap']>){
  const s=this.sim,far=(p:{x:number;y:number;z:number},q:{x:number;y:number;z:number},m:number)=>Math.abs(p.x-q.x)>m||Math.abs(p.y-q.y)>m||Math.abs(p.z-q.z)>m;
  if(far(a.fork,b.fork,.1))this.note('fork jumped');b.pallets.forEach((p,i)=>{if(far(p,a.pallets[i],.2))this.note('pallet jumped '+i);});
  this.pieces(true);
  const solids=s.solids(),fork=s.forkSolids(),moved=far(a.fork,b.fork,1e-9)||a.fork.yaw!==b.fork.yaw;
  b.crew.forEach((p,i)=>{const q=a.crew[i];if(far(p,q,.11))this.note('person jumped');const still=p.x===q.x&&p.z===q.z,near=still?moved?fork:[]:solids;
   if(!pedestrianClear(p,near,.2))this.note('person inside '+near.filter(x=>!pedestrianClear(p,[x],.2)).map(x=>x.id.replace(/\d+/g,'#'))+' / '+s.activity);
   if(!still&&!pedestrianSegmentClear(q,p,solids,.2)&&pedestrianClear(q,solids,.2))this.note('person crossed solid / '+s.activity);});
  if(moved){const body={x:b.fork.x-Math.sin(b.fork.yaw)*.02,z:b.fork.z-Math.cos(b.fork.yaw)*.02,halfX:.64,halfZ:1.42,yaw:b.fork.yaw},load=fork.find(x=>x.id==='fork-load');
   for(const x of solids){if(x.id==='forklift'||x.id==='fork-load')continue;if(Math.abs(x.x-body.x)>14&&x.halfX<5)continue;if(overlap(body,x))this.note('forklift hit '+x.id+' / '+s.activity);if(load&&overlap(load,x))this.note('load hit '+x.id+' / '+s.activity);}}
 }
 clean(){expect([...this.faults]).toEqual([]);expect({violations:this.sim.violations,stalls:this.sim.stalls}).toEqual({violations:0,stalls:0});}
 /** Playing it through must land exactly on the saved layout. */
 matchesSave(){
  const r=(v:number)=>Math.round(v*50)/50+0,rest=(q:StadiumSim)=>q.items.map(i=>[i.def.kit,i.def.art,i.at,r(i.x),r(i.y),r(i.z),i.k].join()),racks=(q:StadiumSim)=>q.pallets.map((p,i)=>[i,p.at,r(p.x),r(p.y),r(p.z)].join()),fresh=new StadiumSim(this.s),odd=(a:string[],b:string[])=>a.flatMap((x,i)=>x===b[i]?[]:[x+' should be '+b[i]]).slice(0,4);
  expect(odd(rest(this.sim),rest(fresh))).toEqual([]);expect(odd(racks(this.sim),racks(fresh))).toEqual([]);
 }
}
/** Orders for stage `stage`, first to last, as separately resumable saves. */
export function savesFor(stage:number){
 let s=initialStadium();const out:{s:StadiumState;name:string}[]=[];
 for(let k=0;k<=stage;k++){while(!stageReady(s)){const p=pitchAction(s),m=availableMoves(s)[0];if(k===stage)out.push({s,name:STADIUM_STAGES[k].id+' '+(p?p.id:m.id+' to '+m.to)});s=p?movePitch(s,p.id):moveStock(s,m.id,m.to);}s=nextStage(confirmStage(s));}
 return out;
}
export const onPitch=(x:number,z:number)=>Math.abs(x)<=PITCH.halfX&&Math.abs(z)<=PITCH.halfZ;
/** Play a slice of a stage order by order; files split the season so they run side by side. */
export function playOrders(stage:number,from:number,to:number){
 it.each(savesFor(stage).slice(from,to))('$name',({s})=>{
  const c=new Changeover(s);expect(c.order()).toBeTruthy();c.play();c.clean();c.matchesSave();
 },180000);
}
