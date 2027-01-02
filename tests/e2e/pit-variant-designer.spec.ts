import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';
test.use({serviceWorkers:'block'});
test('individual new kit comes from real GLBs, joints snap and a bent pit run reopens',async({page},info)=>{
 test.setTimeout(180_000);await page.emulateMedia({reducedMotion:'reduce'});
 const loaded=new Set<string>();page.on('response',res=>{if(res.ok()&&res.url().includes('/assets/blueprint-kit/models/'))loaded.add(res.url().split('/').pop()!.split('?')[0]);});
 await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.locator('[data-testid=creative-event]');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await root.locator('[data-ce-action=instant]').click();
 const pick=async(id:string)=>{await root.locator('[data-ce=search]').fill(id);await root.locator('[data-ce-action=pick][data-id="'+id+'"]').click();};
 const coord=async(x:number,z:number)=>{await root.locator('[data-ce=x]').fill(String(x));await root.locator('[data-ce=x]').press('Tab');await root.locator('[data-ce=z]').fill(String(z));await root.locator('[data-ce=z]').press('Tab');};
 const confirm=async()=>{await root.locator('[data-ce-action=confirm-target]').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:60000});};
 await pick('pit-straight-1m');await coord(0,0);await confirm();await expect(root).toHaveAttribute('data-items','1');
 await pick('pit-angle-45');await root.locator('[data-ce=angle]').fill('337.5');await root.locator('[data-ce=angle]').press('Tab');await coord(.95,.15);
 await root.locator('[data-ce-action=joint-snap]').click();await confirm();await expect(root).toHaveAttribute('data-items','2');
 await pick('pit-gate-2m');await coord(3,2);await confirm();await expect(root).toHaveAttribute('data-items','3');
 await expect.poll(()=>['pit-straight-1m.glb','pit-angle-45.glb','pit-gate-2m.glb'].every(id=>loaded.has(id))).toBe(true);
 await root.locator('[data-ce-action=overhead]').click();await page.screenshot({path:info.outputPath('individual-pit-layout.png')});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-event.v1')||'{}').items);
 const before=await read();expect(before[1].angle).toBe(337.5);expect(before[1].x).not.toBe(.95);
 await page.reload();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-items','3',{timeout:90000});expect(await read()).toEqual(before);
});

test('room Drawing School places and saves chrome belt kit',async({page},info)=>{
 test.setTimeout(150_000);await boot(page);await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-room-gala').click();await page.getByTestId('truss-studio-toggle').click();await page.getByTestId('truss-studio-drawing').click();
 const desk=page.getByTestId('truss-drawing-school');await page.getByTestId('drawing-kit').selectOption('queue-belt-chrome-red');
 await page.getByTestId('drawing-x').fill('4');await page.getByTestId('drawing-z').fill('5');await expect(page.getByTestId('drawing-turn')).toHaveText('Turn 0.00°');await page.getByTestId('drawing-turn').click();await expect(page.getByTestId('drawing-turn')).toHaveText('Turn 2.81°');await page.getByTestId('drawing-place').click();await expect(desk.locator('.ds-caption')).toContainText('Chrome queue belt run');
 await page.getByTestId('drawing-save').click();await page.getByTestId('drawing-close').click();await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadoutKitModels?.has('queue-belt-chrome-red'))),{timeout:15000}).toBe(true);
 const p=await page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.find((p:any)=>p.componentId==='queue-belt-chrome-red'));expect(p.orientation).toBe(1);expect(p.anchor).toEqual([8,0,10]);
 await page.screenshot({path:info.outputPath('queue-room.png')});
});

test('new Mojo game presets select distinct native models in Own Your Event and survive reopening',async({page},info)=>{
 test.setTimeout(180_000);await page.emulateMedia({reducedMotion:'reduce'});
 const loaded=new Set<string>();page.on('response',res=>{if(res.ok()&&res.url().includes('/assets/blueprint-kit/models/'))loaded.add(res.url().split('/').pop()!.split('?')[0]);});
 await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.locator('[data-testid=creative-event]');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await root.locator('[data-ce-action=instant]').click();
 const rows=[['pit-g3-black-1m',0,0],['pit-g3-black-half',.75,0],['pit-snake-runner',-3,2],['pit-vario-30',0,3],['pit-flex-reverse-60',3,3]] as const;
 for(const [index,[id,x,z]] of rows.entries()){
  await root.locator('[data-ce=search]').fill(id);await root.locator('[data-ce-action=pick][data-id="'+id+'"]').click();
  for(const [axis,coordinate] of [['x',x],['z',z]] as const){await root.locator('[data-ce='+axis+']').fill(String(coordinate));await root.locator('[data-ce='+axis+']').press('Tab');}
  await root.locator('[data-ce-action=confirm-target]').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:60000});await expect(root).toHaveAttribute('data-items',String(index+1));
 }
 await expect.poll(()=>rows.every(([id])=>loaded.has(id+'.glb'))).toBe(true);
 await root.locator('[data-ce-action=overhead]').click();await page.screenshot({path:info.outputPath('new-mojo-game-presets.png')});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-event.v1')||'{}').items);
 const before=await read();expect(before.map((i:any)=>i.assetId)).toEqual(rows.map(r=>r[0]));
 await page.reload();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-items','5',{timeout:90000});expect(await read()).toEqual(before);
});
