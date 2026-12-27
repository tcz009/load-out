import {describe,expect,it} from 'vitest';
import {CAGE,F25_UNDERSIDE,JOINTS,LOAD_PLANS,MACHINES,RAMP,RAMP_ROOM,SOLIDS,SPOTS,SURFACES,TRAVEL_RAISE,type TrailerState} from '../src/site-service/plant-drop-data';
import {MAX_STEP,blocked,clearance,heightAt,onMachine,personClear,restMachine,solidInWorld,solidsFor,surfacesFor,toTrailer,toWorld,touches,undersideAt,type Rest} from '../src/site-service/plant-drop-surface';
import {STEPS,act,count,jointsDuring,newYard,ramAim,strapPose,strapsOf,why,type PlantYard,type StepId} from '../src/site-service/plant-drop-steps';
import fixture from './plant-drop-poses.json';

const F=MACHINES.F25,states=Object.keys(SURFACES) as TrailerState[],raised=undersideAt(F25_UNDERSIDE,.175+TRAVEL_RAISE.F25),ramps=surfacesFor('rampsDeployed'),deg=180/Math.PI;
const rest=(x:number,z:number,heading=0,s:TrailerState='rampsDeployed')=>restMachine(surfacesFor(s),F,{x,z,heading});
/** Walk a straight line in small steps; the first refusal ends it. */
const drive=(from:number,to:number,x=0,heading=0,state:TrailerState='rampsDeployed',under=raised)=>{const step=Math.sign(to-from)*.05;let last=rest(x,from,heading,state);for(let z=from;step>0?z<=to:z>=to;z+=step){const next=rest(x,z,heading,state),b=blocked(state,F,under,last,next);if(b)return {...b,z};last=next;}return null;};

describe('Plant Drop surfaces',()=>{
 it('is flat ground away from the lorry, with no pitch, roll or lift',()=>{for(const h of [0,.7,-2,Math.PI]){const r=rest(6,-25,h);expect([r.y,r.pitch,r.roll]).toEqual([0,0,0]);expect(r.wheels.every(w=>w.surface==='ground'&&w.held===1)).toBe(true);}});
 it('climbs from ground to both decks without a gap in the line',()=>{let last=0;for(let z=-18;z<-2;z+=.01){const y=heightAt(surfacesFor('neckOpen'),.75,z).y;expect(y).toBeGreaterThanOrEqual(last-1e-9);expect(y-last).toBeLessThan(.03);last=y;}expect(last).toBeCloseTo(RAMP.neckY,3);});
 it('carries nothing between the two ramps or beside them',()=>{expect(heightAt(ramps,0,-15).id).toBe('ground');expect(heightAt(ramps,1.3,-15).id).toBe('ground');expect(heightAt(ramps,.75,-15).id).toBe('ramp-left');expect(heightAt(ramps,-.75,-15).id).toBe('ramp-right');expect(heightAt(ramps,0,-9).id).toBe('lower');});
 it('has no ramp to drive on until the toes are out',()=>{for(const s of states)expect(SURFACES[s].some(q=>q.id==='ramp-left'),s).toBe(['rampsDeployed','neckOpen','rigging'].includes(s));});
 it('matches the poses checked against the real models, forwards',()=>{for(const p of fixture.poses){const r=rest(0,p.z);expect(r.y).toBeCloseTo(p.y,3);expect(r.pitch).toBeCloseTo(p.pitch,3);expect([r.wheels[0].surface,r.wheels[2].surface]).toEqual(p.on);expect(clearance(ramps,r,raised).gap).toBeCloseTo(p.clearance,3);}});
 it('sits the same whichever way it is travelling, and mirrors when it faces the other way',()=>{const up=rest(0,-15.2),back=rest(0,-15.2,Math.PI);expect(up.pitch*deg).toBeGreaterThan(12);expect(back.pitch*deg).toBeLessThan(-12);});
 it('never tips further than the ramp, and is level on the deck',()=>{for(const p of fixture.poses)expect(Math.abs(p.pitch)*deg).toBeLessThan(17);expect(Math.abs(rest(0,-11).pitch)).toBeLessThan(1e-6);expect(rest(0,-11).y).toBeCloseTo(RAMP.deckY,3);});
 it('keeps the wheels on the surface when the pose is applied to the model',()=>{for(const z of [-17,-16,-15,-14.2,-13]){const r=rest(0,z);[F.rear,F.front].forEach((a,i)=>expect(onMachine(r,.5,a.r,a.z)[1]).toBeCloseTo(r.wheels[i*2].y,3));}});
});
describe('Plant Drop driving limits',()=>{
 it('lets the F25 on and off with raised forks',()=>{expect(drive(-20,-7.1)).toBeNull();expect(drive(-7.1,-20)).toBeNull();});
 it('strikes if the forks are left low',()=>expect(drive(-20,-7.1,0,0,'rampsDeployed',undersideAt(F25_UNDERSIDE,.235))?.why).toBe('strike'));
 it('allows the measured side room and no more',()=>{expect(drive(-20,-14,RAMP_ROOM.F25-.01)).toBeNull();expect(drive(-20,-14,.35)).not.toBeNull();});
 it('will not drive off the side of the deck, or into stowed ramps',()=>{expect(blocked('rampsDeployed',F,raised,rest(.3,-9),rest(.95,-9))).not.toBeNull();expect(drive(-20,-12,0,0,'parked')).not.toBeNull();});
 it('stops at the neck while its ramp is up',()=>expect(drive(-9,-4)?.why).toBe('solid'));
 it('only takes kerbs no higher than the step limit',()=>{const a=rest(0,-20),high:Rest={...a,wheels:a.wheels.map(w=>({...w,y:w.y+MAX_STEP+.02})) as unknown as Rest['wheels']};expect(blocked('rampsDeployed',F,raised,a,high)?.why).toBe('edge');});
 it('keeps two machines on the deck apart',()=>{const p=LOAD_PLANS.find(q=>q.name==='Forklift pair')!.place.filter(q=>q.asset==='F25'),solid=(z:number)=>({id:'other',x:0,z:z+(F.box.z0+F.box.z1)/2,hx:F.box.x,hz:(F.box.z1-F.box.z0)/2,y0:.9,y1:3.4});expect(touches(F,rest(0,p[1].z),solid(p[0].z))).toBe(false);expect(touches(F,rest(0,p[0].z-1),solid(p[0].z))).toBe(true);});
});
describe('Plant Drop people and places',()=>{
 it('gives every named spot clear floor in every trailer state',()=>{for(const [id,s] of Object.entries(SPOTS))for(const t of states)expect(personClear(solidsFor(t),s.stand[0],s.stand[1]),id+' '+t).toBeNull();});
 it('gives every strap its own clear place beside its ring',()=>{for(const p of LOAD_PLANS)for(const q of p.place){for(const s of q.straps){expect(personClear(SOLIDS.rigging,s.stand[0],s.stand[1]),s.ring).toBeNull();expect(Math.sign(s.stand[0])).toBe(Math.sign(s.from[0]));}expect(new Set(q.straps.map(s=>s.stand.join())).size).toBe(q.straps.length);}});
 it('gives both ends of every strap on the first job a place to work from',()=>{for(const q of LOAD_PLANS.find(p=>p.name==='Forklift pair')!.place)for(const s of q.straps){expect(s.far,s.ring).not.toBe('none');if(typeof s.far!=='string'){expect(Math.abs(s.far[0])+.25).toBeLessThanOrEqual(1.241);expect(Math.hypot(s.far[0]-s.to[0],s.far[2]-s.to[2])).toBeLessThan(.76);}}});
 it('puts a parked lorry anywhere in the yard and back again',()=>{const lorry={x:7,z:-3,heading:1.1},w=toWorld(lorry,1.95,-14.2),t=toTrailer(lorry,w.x,w.z);expect(t.x).toBeCloseTo(1.95,9);expect(t.z).toBeCloseTo(-14.2,9);const s=solidInWorld(lorry,solidsFor('parked')[0]);expect(s.yaw).toBeCloseTo(1.1,9);expect(personClear([s],s.x,s.z)).toBe(s.id);});
 it('keeps the cage door clear of whoever opens it',()=>{const d=CAGE.door,[x,z]=CAGE.stand.door;expect(Math.hypot(x-d.pivot[0],z-d.pivot[1])).toBeGreaterThan(d.reach+.28);});
});
describe('Plant Drop order of work',()=>{
 const must=(y:PlantYard,id:StepId,target?:string)=>{const r=act(y,id,target);expect(r.refused,id+' '+(target??'')).toBeNull();expect(count(r.yard).right).toBe(true);return r.yard;};
 const start=()=>({...newYard('Forklift pair',{3:'F25-gas'}),lorry:'parked' as const});
 const order=(y:PlantYard)=>[...y.machines].sort((a,b)=>a.order-b.order);
 const unload=()=>{let y:PlantYard=start();for(const s of ['set-legs','unlatch','drop-ramps','unfold-toes','open-lockers'] as StepId[])y=must(y,s);for(const r of Object.keys(y.straps))y=must(y,'release-strap',r);y=must(y,'close-lockers');for(const m of order(y).reverse()){if(m.deck==='neck')y=must(y,'lower-neck');y=must(y,'drive-off',m.key);y=must(y,'parked-in-yard',m.key);}return y;};
 it('runs the whole job: off, used on site, back on, away',()=>{
  let y=unload();expect(y.machines.every(m=>m.place==='yard')).toBe(true);expect(Object.values(y.straps).every(s=>s==='locker')).toBe(true);
  y=must(y,'start-return');for(const m of order(y)){if(m.deck==='lower'&&y.trailer==='neckOpen')y=must(y,'raise-neck');y=must(y,'drive-on',m.key);y=must(y,'parked-on-deck',m.key);}
  y=must(y,'open-lockers');for(const r of Object.keys(y.straps))y=must(y,'fit-strap',r);y=must(y,'close-lockers');
  for(const s of ['fold-toes','raise-ramps','latch','lift-legs','depart'] as StepId[])y=must(y,s);expect(y.lorry).toBe('gone');});
 it('takes the back machine off first and puts it on last',()=>{let y=unload();const [neck,front,back]=order(y).map(m=>m.key);let z:PlantYard={...start(),trailer:'rampsDeployed'};z={...z,straps:Object.fromEntries(Object.keys(z.straps).map(k=>[k,'locker' as const]))};expect(why(z,'drive-off',front)).toMatch(/behind it/);expect(why(z,'drive-off',back)).toBeNull();y=must(y,'start-return');expect(why(y,'drive-on',back)).toMatch(/in front/);expect(why(y,'drive-on',neck)).toBeNull();});
 it('will not move a machine with one strap still on',()=>{let y:PlantYard=start();for(const s of ['set-legs','unlatch','drop-ramps','unfold-toes','open-lockers'] as StepId[])y=must(y,s);const back=order(y).at(-1)!.key;for(const s of strapsOf(y,back).slice(1))y=must(y,'release-strap',s.ring);y=must(y,'close-lockers');expect(why(y,'drive-off',back)).toMatch(/straps/);});
 it('will not leave early, half loaded or with anything down',()=>{expect(why(start(),'depart')).toMatch(/not been unloaded/);let y=unload();expect(why(y,'depart')).toMatch(/ramps and legs/);y=must(y,'raise-neck');y=must(y,'start-return');const first=order(y)[0].key;y=must(y,'lower-neck');y=must(y,'drive-on',first);y=must(y,'parked-on-deck',first);y=must(y,'raise-neck');expect(why(y,'fold-toes')).toMatch(/every machine/);});
 it('will not move ramps onto people, or start two machines at once',()=>{expect(why({...start(),trailer:'unlatched',laneClear:false},'drop-ramps')).toMatch(/lane/);let y=unload();y=must(y,'start-return');y=must(y,'drive-on',order(y)[0].key);expect(why(y,'raise-neck')).toMatch(/moving/);expect(why(y,'drive-on',order(y)[1].key)).toMatch(/moving/);});
 it('changes nothing when it says no, and never edits the yard it was given',()=>{const y=start(),before=JSON.stringify(y);const no=act(y,'drop-ramps');expect(no.yard).toBe(y);expect(no.refused).toBeTruthy();act(y,'set-legs');expect(JSON.stringify(y)).toBe(before);const off=unload(),was=JSON.stringify(off),back=act(act(off,'start-return').yard,'drive-on',order(off)[0].key).yard;expect(back.machines.some(m=>m.place==='driving')).toBe(true);expect(JSON.stringify(off)).toBe(was);});
 it('gives a plain reason for every refusal',()=>{for(const s of STEPS)for(const t of states){const w=why({...start(),trailer:t},s.id);if(w!==null)expect(w,s.id+' '+t).toMatch(/^[A-Z].*\.$/);}});
});
describe('Plant Drop moving parts',()=>{
 it('starts and ends every step exactly on a checked pose',()=>{for(const s of STEPS)if(s.from&&s.to){expect(jointsDuring(s.from,s.to,0)).toEqual(JOINTS[s.from]);expect(jointsDuring(s.from,s.to,1)).toEqual(JOINTS[s.to]);const j=jointsDuring(s.from,s.to,.4);expect(j.Ramp_L).toBe(j.Ramp_R);}});
 it('keeps the lift rams a believable length',()=>{for(let a=90;a>=-17;a-=1){const {length}=ramAim(a);expect(length).toBeGreaterThan(.4);expect(length).toBeLessThan(.9);}});
 it('stretches only the strap webbing',()=>{const s=strapPose([1.105,.928,-9],[.6,1.3,-8.4]);expect(s.length).toBeGreaterThan(.355);expect(s.webbing).toBeCloseTo((s.length-.355)/.645,9);expect(s.endB).toBeCloseTo(s.length-1,9);});
});
