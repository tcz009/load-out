import type {Page} from '@playwright/test';
/** For tests that are not about the driving: stands the forklift at the next load, square on with the forks in, or over the bed at the first
 * free place from the middle out. The game's own rules then decide whether the big button picks up and puts down. */
export const atNextLoad=(page:Page)=>page.evaluate(()=>{const f=(window as any).__loadout.forklift,c=f.cargos.find((v:any)=>v.state==='yard'),box=f.solids().find((b:any)=>b.id===c.uid);
 Object.assign(f.fork,{x:c.origin[0],z:c.origin[1]-box.hd-f.getDebugState().machine.face+.2,heading:0,speed:0,steer:0,lift:0,tilt:0,shift:0});});
export const overFreeBed=(page:Page)=>page.evaluate(()=>{const f=(window as any).__loadout.forklift,t=f.trucks[f.carry.truck];
 for(let i=0;i<90;i++){const z=Math.ceil(i/2)*.1*(i%2?1:-1);Object.assign(f.fork,{x:t.x-t.state.W*.25-.2-f.getDebugState().machine.face,z,heading:Math.PI/2,speed:0,steer:0,lift:.7,tilt:0,shift:0});
  const s=f.spot();if(s&&'place' in s.put&&s.put.place.pos[1]===0&&Math.abs(s.put.place.z-f.carriedBox().z)<.06){/* exactly over it, or a load beside another comes down on its edge */f.fork.z+=s.put.place.z-f.carriedBox().z;return true;}}return false;});
/** The same, but over the place nearest one end of the bed, on top of what is there already if it fits: as lopsided as the game allows. */
export const overBedEnd=(page:Page)=>page.evaluate(()=>{const f=(window as any).__loadout.forklift,t=f.trucks[f.carry.truck],x=t.x-t.state.W*.25-.2-f.getDebugState().machine.face;let best:any=null;
 const stand=(z:number)=>Object.assign(f.fork,{x,z,heading:Math.PI/2,speed:0,steer:0,lift:.7,tilt:0,shift:0});
 for(let z=-t.state.D*.25;z<=t.state.D*.25;z+=.1){stand(z);const s=f.spot();if(!s||!('place' in s.put))continue;
  const p=s.put.place,[,up,along]=p.pos;if(!best||along<best.along||along===best.along&&up<best.up)best={along,up,z:z+p.z-f.carriedBox().z};}
 if(best)stand(best.z);return Boolean(best);});
