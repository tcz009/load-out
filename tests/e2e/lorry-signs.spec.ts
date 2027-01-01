import {expect,test} from '@playwright/test';
import {CAREER_LEVELS} from '../../src/game/levels/career';
import {applyPlacementHint,boot,debugState} from './helpers';

/** The blue arrows belong to the side panel. Where a side is cut away so the player can load, they go with it, and what is hidden never takes a finger. */
const FIRST=[...new Map([...CAREER_LEVELS].reverse().map(l=>[l.vehicleId,CAREER_LEVELS.indexOf(l)+1])).entries()].sort((a,b)=>a[1]-b[1]);
test('no arrows of a cut-away side stay in the air, in any lorry, from either side',async({page})=>{
 test.setTimeout(240_000);await boot(page);expect(FIRST.length).toBe(5);
 for(const [vehicle,level] of FIRST){
  await page.evaluate(n=>(window as any).__loadout.debugStartCareer(n),level);
  await expect.poll(()=>page.evaluate(()=>{const r=(window as any).__loadout.scene.vehicleRig,s=r.getFleetState();return [r.vehicle.id,s.status];}),{timeout:45_000}).toEqual([vehicle,'glb']);
  for(const side of [1,-1]){
   const seen=await page.evaluate(async side=>{
    const sc=(window as any).__loadout.scene,rig=sc.vehicleRig,frame=()=>new Promise(r=>requestAnimationFrame(r));
    for(let i=0;i<400&&Math.sign(sc.camera.position.x-rig.W/2)!==side;i++){sc.orbitBy(18,0);await frame();}
    for(let i=0;i<20;i++)await frame();
    // Every blue corner that is drawn, and which side of the load it stands on, away from the cab.
    let air=0,kept=0;const root=rig.fleetModel.root,v=root.position.clone();root.updateWorldMatrix(true,true);
    root.traverseVisible((o:any)=>{const c=o.geometry?.getAttribute?.('color'),at=o.geometry?.getAttribute?.('position'),ix=o.geometry?.index;if(!c||!ix)return;for(let i=0;i<ix.count;i++){const k=ix.getX(i);if(!(c.getX(k)<.05&&c.getY(k)<.15&&c.getZ(k)>.5))continue;v.fromBufferAttribute(at,k).applyMatrix4(o.matrixWorld);rig.root.worldToLocal(v);if(v.z<.2||v.z>rig.D)continue;if((v.x-rig.W/2)*side>rig.W*.3)air++;else kept++;}});
    return {side:Math.sign(sc.camera.position.x-rig.W/2),air,kept};
   },side);
   console.log(vehicle,level,JSON.stringify(seen));expect(seen.side,vehicle).toBe(side);expect(seen.air,`${vehicle}, seen from side ${side}`).toBe(0);
  }
 }
});
test('a press where the hidden arrows are goes to the floor behind them',async({page})=>{
 test.setTimeout(120_000);await boot(page);const level=FIRST.find(([v])=>v==='luton')![1];
 await page.evaluate(n=>(window as any).__loadout.debugStartCareer(n),level);
 await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.scene.vehicleRig.getFleetState().status),{timeout:45_000}).toBe('glb');await page.waitForTimeout(1200);
 const at=await page.evaluate(()=>{const sc=(window as any).__loadout.scene,out:{x:number;y:number}[]=[];let hidden=0;
  sc.vehicleRig.fleetModel.root.traverse((o:any)=>{if(!/^Mark_/.test(o.name)||o.visible)return;hidden++;const v=sc.camera.position.clone(),c=o.geometry.getAttribute('position'),ix=o.geometry.index;o.updateWorldMatrix(true,false);
   for(let i=0;i<ix.count;i+=3){v.set(0,0,0);for(let k=0;k<3;k++){const j=ix.getX(i+k);v.x+=c.getX(j)/3;v.y+=c.getY(j)/3;v.z+=c.getZ(j)/3;}v.applyMatrix4(o.matrixWorld);const p=sc.projectToScreen(v),r=sc.canvas.getBoundingClientRect();out.push({x:p.x,y:p.y});if(document.elementFromPoint(p.x,p.y)!==sc.canvas)out.pop();}});
  return {hidden,spots:out.filter(p=>{const h=sc.pick(p.x,p.y);return h&&!h.uid;})};});
 expect(at.hidden,'the arrows are there, hidden').toBeGreaterThan(0);expect(at.spots.length,'there is floor behind them').toBeGreaterThan(0);const spot=at.spots[Math.floor(at.spots.length/2)]!;
 const press=async()=>{await applyPlacementHint(page);await page.mouse.move(spot.x,spot.y);await page.mouse.down();await page.mouse.move(spot.x+1,spot.y+1,{steps:2});await page.mouse.up();await page.waitForTimeout(250);const p=(await debugState(page)).play as any,got=p.placed.length?p.placed[p.placed.length-1].pos:p.ghost?.pos;if(p.placed.length){await page.keyboard.press('u');await page.waitForTimeout(200);}return got;};
 const withArrows=await press();expect(withArrows,'the press moved the kit').toBeTruthy();
 // The same press with the arrows taken right out of the scene.
 await page.evaluate(()=>{const gone:any[]=[];(window as any).__loadout.scene.vehicleRig.fleetModel.root.traverse((o:any)=>{if(/^Mark_/.test(o.name))gone.push(o);});gone.forEach(o=>o.removeFromParent());});
 expect(await press()).toEqual(withArrows);
});
