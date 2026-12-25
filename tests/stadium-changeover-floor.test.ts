import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {buildStadiumBowl} from '../src/stadium/stadium-bowl';
import {CREW_GATE,KERB_X,PALLET,PITCH,PLANT_GATE,items,pallets,slotPose} from '../src/stadium/stadium-kits';
import {STADIUM_STAGES,STADIUM_STOCK,blockedBy,confirmStage,initialStadium,moveStock,movePitch,pitchAction,availableMoves,stageReady,nextStage,type StadiumState} from '../src/stadium/stadium-changeover-state';
import {StadiumSim} from '../src/stadium/stadium-sim';
import {Changeover,savesFor} from './fixtures/changeover-play';
/** Distance from the infield capsule's axis; the red track runs from 19.1 to 24. */
const reach=(x:number,z:number)=>Math.hypot(Math.max(0,Math.abs(x)-15.5),z);
const at=(stage:number,name:string)=>savesFor(stage).find(q=>q.name.includes(name))!.s;
const finish=(stage:number)=>{let s=savesFor(stage).at(-1)!.s;const p=pitchAction(s),m=availableMoves(s)[0];s=p?movePitch(s,p.id):moveStock(s,m.id,m.to);expect(stageReady(s)).toBe(true);return s;};
describe('stadium changeover floor rules',()=>{
 it('would notice a teleport, a vanished load or a walk through a wall',()=>{
  const c=new Changeover(at(0,'deliver-underlay'));c.order();const before=c.snap();c.sim.fork.x-=2;c.sim.crew[0].x=KERB_X;c.sim.crew[0].z=0;c.sim.items[0].y+=2;const hidden=c.sim.items.find(i=>i.at==='pallet')!;hidden.at='set';c.check(before,c.snap());
  const seen=[...c.faults.keys()].join('|');for(const word of ['fork jumped','person jumped','person inside','piece jumped','piece never carried'])expect(seen).toContain(word);
 });
 it('keeps the pitch cover off the red track and its kerb',()=>{
  expect(reach(PITCH.halfX,PITCH.halfZ)).toBeLessThan(18.98);
  for(const i of items.filter(i=>i.kit==='P1'||i.kit==='P2'))expect(Math.abs(i.set.x)).toBeLessThan(PITCH.halfX);
 });
 it('leaves the whole running track clear for athletics',()=>{
  const sim=new StadiumSim(finish(3));
  for(const i of sim.items)if(i.at==='set'){const r=reach(i.x,i.z);expect(r<18.9||r>23.9,`${i.def.kit} ${i.def.art} at ${r.toFixed(2)}`).toBe(true);}
  for(const i of sim.items)if(i.def.kit==='P1'||i.def.kit==='P2')expect(i.at).toBe('pallet');
  for(const c of sim.crew)expect(reach(c.x,c.z)).toBeGreaterThan(24);
 });
 it('gives plant and crew separate gaps in one real kerb',()=>{
  expect(PLANT_GATE[1]).toBeLessThan(CREW_GATE[0]);const g=new T.Group();buildStadiumBowl(g);const kerbs:T.Box3[]=[],stripes:T.Box3[]=[];
  g.traverse(o=>{if(o.name==='service-kerb')kerbs.push(new T.Box3().setFromObject(o));if(o.name==='pedestrian-crossing')stripes.push(new T.Box3().setFromObject(o));});
  for(const [a,b] of [PLANT_GATE,CREW_GATE])expect(kerbs.some(k=>k.min.x<KERB_X&&k.max.x>KERB_X&&k.min.z<b-.01&&k.max.z>a+.01)).toBe(false);
  expect(stripes.length).toBeGreaterThan(4);for(const s of stripes){expect(s.min.z).toBeGreaterThanOrEqual(CREW_GATE[0]);expect(s.max.z).toBeLessThanOrEqual(CREW_GATE[1]+.01);}
 });
 it('gives every pallet its own bay and every piece one pallet',()=>{
  const z=pallets.map(p=>slotPose(p.slot).z).sort((a,b)=>a-b);z.slice(1).forEach((v,i)=>expect(v-z[i]).toBeGreaterThan(PALLET.halfX*2));
  for(const k of STADIUM_STOCK)expect(items.some(i=>i.kit===k.id)).toBe(true);
  for(const i of items)if(i.kit!=='W1'&&i.kit!=='W2')expect(pallets[i.pallet].kit).toBe(i.kit);
 });
 it('lays white flooring sheet by sheet from crew hands, never in one go',()=>{
  const c=new Changeover(at(0,'lay-floor')),laid:number[]=[];c.order();while(c.sim.busy){for(let n=0;n<60&&c.sim.busy;n++)c.sim.tick();laid.push(c.sim.items.filter(i=>i.def.kit==='P2'&&i.at==='set').length);}
  expect(laid.at(-1)).toBe(216);expect(laid.length).toBeGreaterThan(60);laid.slice(1).forEach((v,i)=>{expect(v).toBeGreaterThanOrEqual(laid[i]);expect(v-laid[i]).toBeLessThanOrEqual(24);});
 },120000);
 it('works queued orders one after another without losing a piece',()=>{
  const c=new Changeover(at(1,'C2 to truck'));for(let i=0;i<3;i++)c.order();expect(c.sim.waiting).toBeGreaterThan(1);c.play(900);c.clean();c.matchesSave();
 },180000);
 it.each([['last first',-1],['middle first',3]])('accepts the free-order moves in another order: %s',(_,pick)=>{
  const c=new Changeover(at(0,'N1 to store'));for(let i=0;i<2;i++){const m=availableMoves(c.s).at(pick as number)!;c.s=moveStock(c.s,m.id,m.to);c.sim.move(m.id,m.to);}c.play(1200);c.clean();c.matchesSave();
 },180000);
 it('stacks stage before PA and dirt before markers, without a scoring penalty',()=>{
  let s:StadiumState=at(0,'C1 to field');expect(blockedBy(s,'C2')).toBe('C1');expect(moveStock(s,'C2','field')).toBe(s);s=moveStock(s,'C1','field');expect(blockedBy(s,'C2')).toBeUndefined();expect(moveStock(s,'C2','field').stock.C2).toBe('field');
  const b=at(1,'C2 to truck');expect(blockedBy(b,'C1')).toBe('C2');expect(availableMoves(b).map(m=>m.id)).toEqual(['C2']);
  s=initialStadium();for(const stage of STADIUM_STAGES){while(!stageReady(s)){const p=pitchAction(s),m=availableMoves(s)[0];expect(p||m,stage.id).toBeTruthy();s=p?movePitch(s,p.id):moveStock(s,m.id,m.to);}expect(s.stock).toEqual(stage.target);s=nextStage(confirmStage(s));}
  expect(s.mode).toBe('complete');expect(s.history.every(h=>h.score===100)).toBe(true);
 });
});
