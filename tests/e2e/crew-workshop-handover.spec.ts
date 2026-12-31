import {clipTheFence,openWorkshopJob,prepareBasePedStock,putPedsAway} from './helpers';
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, action:string, root:string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await openWorkshopJob(page,action);
  const job = page.locator(root);
  await expect(job).toBeVisible({ timeout: 60_000 });
  return job;
}
test('all five Barrier Crew shifts, correct piece sequence and replay', async ({page}) => {
  test.setTimeout(420_000);
  const hub = await open(page, 'open-barrier-shift', '.bc-hub');
  for (const [id,count,finish] of [
    ['ped',4,'GATES OPEN'], ['mojo',4,'SHOW READY'], ['chapter',4,'CROSSING OPEN'],
    ['met',4,'BAY READY'], ['heras',5,'THIS SIDE IS DONE'],
  ] as const) {
    const tapped=Date.now();
    await hub.locator(`button[data-job="${id}"]`).click();
    const job=hub.locator(`.bc-shift[data-job="${id}"]`);
    await expect(job).toBeVisible({timeout:60_000}); // its art loads first, and a player waits too
    console.log('OPENING '+id+' '+(Date.now()-tapped)+' ms');
    // The peds come to the gate on the forks first, as in the shift itself.
    if(id==='ped')await prepareBasePedStock(job);
    for(let i=1;i<=count;i++){
      await job.locator('[data-bc="pick"]').click(); await job.locator('[data-bc="fit"]').click();
      await expect(job).toHaveAttribute('data-placed', String(i), {timeout:45_000});
    }
    if(id==='heras')await clipTheFence(job,1);
    await expect(job.getByText(finish,{exact:true})).toBeVisible();
    // Everything that went up comes down again: clips first, last piece first.
    if(id!=='ped'){
      await job.getByRole('button',{name:'Take it down',exact:true}).click();
      if(id==='heras'){await job.getByRole('button',{name:'Take the clips off',exact:true}).click();await expect(job).toHaveAttribute('data-clips','0',{timeout:60_000});}
      for(let i=count-1;i>=0;i--){await job.locator('[data-bc="pick"]').click({timeout:60_000});await expect(job).toHaveAttribute('data-placed',String(i),{timeout:60_000});}
      await expect(job).toHaveAttribute('data-phase','complete');
    }
    // The peds go back in their pack and off on the forks before the shift is over.
    if(id==='ped'){
      await job.getByRole('button',{name:'Begin get-out',exact:true}).click();
      await putPedsAway(job,count);
      await job.getByRole('button',{name:'Secure returned pack',exact:true}).click();await job.getByRole('button',{name:'Collect PED pack',exact:true}).click();
      await expect(job).toHaveAttribute('data-phase','complete',{timeout:60_000});
    }
    await job.getByRole('button',{name:'Play again'}).click();
    await expect(job).toHaveAttribute('data-placed','0');
    await job.getByRole('button',{name:'Back to shifts'}).click();
    await expect(hub.getByRole('heading',{name:'Pick your shift'})).toBeVisible();
  }
  await hub.getByRole('button',{name:'Back to Home'}).click();
  await expect(hub).toHaveCount(0);
});
test('Cable Crew: reject shortcut and premature test, finish cable and both ramps', async ({page}) => {
  // The first version, kept behind the new job's card until the new one is accepted.
  const fresh=await open(page,'open-cable-crew','.cable-run');await expect(fresh).toHaveAttribute('data-rendered','true',{timeout:60000});await fresh.locator('[data-sl=old]').click();const job=page.locator('.cc-shift');await expect(job).toBeVisible();
  const click=(name:string)=>job.getByRole('button',{name,exact:true}).click();
  await click('Test show');await expect(job.getByTestId('cable-comms')).toContainText('Not yet');
  await click('Start cable run');await click('Shortcut?');await expect(job).toHaveAttribute('data-routed','0');
  for(let i=1;i<=3;i++){await click('Pull to marker '+i);await expect(job).toHaveAttribute('data-routed',String(i));}
  await click('Test show');await expect(job.getByTestId('cable-comms')).toContainText('Not yet');
  for(let i=1;i<=2;i++){await click('Fit ramp '+i);await expect(job).toHaveAttribute('data-ramps',String(i));}
  await click('Power on');await expect(job).toHaveAttribute('data-phase','ready');
  await expect(job.getByText('SHOW POWERED UP',{exact:true})).toBeVisible();
  await click('Play again');await expect(job).toHaveAttribute('data-routed','0');await expect(job).toHaveAttribute('data-ramps','0');
  await click('Back to Home');await expect(job).toHaveCount(0);
});
test('LED Technician: 8 cabinets, 8 rear links, power up and optional fault repair', async ({page}) => {
  test.setTimeout(180_000);
  const job=await open(page,'open-led-technician','.lt-shift');
  const click=(name:string)=>job.getByRole('button',{name,exact:true}).click();
  await click('Cabinet A1');await expect(job).toHaveAttribute('data-built','0');
  for(const [index,id] of ['B1','B2','B3','B4','A1','A2','A3','A4'].entries()){
    await click('Cabinet '+id);await expect(job).toHaveAttribute('data-built',String(index+1));
  }
  await expect(job).toHaveAttribute('data-phase','link');
  await click('Cabinet B1');await expect(job).toHaveAttribute('data-links','0');
  for(const [index,id] of ['A1','A2','A3','A4','B4','B3','B2','B1'].entries()){
    await click('Cabinet '+id);await expect(job).toHaveAttribute('data-links',String(index+1));
  }
  await click('Power on');await expect(job).toHaveAttribute('data-phase','ready');
  await click('Fault test');await click('Run test pattern');await click('Cabinet A1');await expect(job).toHaveAttribute('data-phase','diagnose');
  await click('Cabinet B2');await click('Isolate wall');await click('Swap cabinet');
  await click('Retest wall');await click('Show ready');await expect(job).toHaveAttribute('data-phase','ready');
  await click('Build again');await expect(job).toHaveAttribute('data-built','0');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await click('Back to Home');await expect(job).toHaveCount(0);
});
