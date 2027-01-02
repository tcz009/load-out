import {groupForAction} from '../../src/ui/workshop-menu';
import { expect, type Locator, type Page } from '@playwright/test';

/** In the see-through jobs the three crew buttons fold into one, and the festival's own controls behind Details. A test about something else plays with them open, as a
 * player may; glass-controls.spec.ts looks at the folding itself, in every job. */
export async function crewButtonsOut(page: Page): Promise<void> {
  await page.addInitScript(() => { const out = () => { for (const e of document.querySelectorAll<HTMLElement>('.glass[data-crew-open=false]')) e.dataset.crewOpen = 'true'; for (const e of document.querySelectorAll<HTMLElement>('.ce-job[data-live=true][data-sheet=false]:not([data-lights=true])')) e.dataset.sheet = 'true'; }; new MutationObserver(out).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-crew-open', 'data-sheet', 'data-live'] }); });
}
/** While you work, the lists, counts and choices of a panel job wait behind Details. */
export async function details(job: Locator): Promise<void> {
  await expect(job).toBeVisible();
  if (!await job.locator('.glass-more').count()) return; // the big wheel keeps its list on the picture
  await expect(job).toHaveAttribute('data-live', /true|false/);
  if (await job.getAttribute('data-live') === 'true' && await job.getAttribute('data-sheet') === 'false') await job.locator('.glass-more').click();
}
export async function boot(page: Page, { folded = false } = {}): Promise<void> {
  if (!folded) await crewButtonsOut(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__loadoutReady === true, undefined, { timeout: 90_000 });
  await expect(page.locator('#screen-home')).toBeVisible();
}

export async function debugState(page: Page): Promise<any> {
  return page.evaluate(() => (window as any).__loadout.getDebugState());
}

export async function startFirstLevel(page: Page): Promise<void> {
  await boot(page);
  await page.locator('[data-action="open-next"]').click();
  await expect(page.locator('#modal-root')).toBeVisible();
  await page.locator('[data-action="confirm-start"]').click();
  await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game');
  await page.waitForTimeout(1000);
}

/** Jim walks in from beside the truck. Wait until he is standing on his mark. */
export async function jimOnHisMark(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => { const j = (window as any).__loadout.scene.jimEntryDebug; return j.visible && !['pending', 'entering'].includes(j.phase); }), { timeout: 45_000 }).toBe(true);
}

/**
 * Advance the hint tool to a revealed placement. The first press is a free
 * nudge in LevelSession modes; the second reveals a placement and marks the
 * run assisted. Tetris keeps its single-press hint behaviour.
 */
export async function applyPlacementHint(page: Page): Promise<void> {
  const before = await debugState(page);
  const presses = before.isTetris || before.hintNudgeActive ? 1 : 2;
  for (let press = 0; press < presses; press += 1) {
    await page.keyboard.press('h');
    await page.waitForTimeout(25);
  }
  const ghost = await page.evaluate(() => (window as any).__loadout.getDebugState().play?.ghost);
  if (!ghost || !ghost.ok) throw new Error(`No valid placement hint: ${JSON.stringify(ghost)}`);
}

export async function solveByHints(page: Page): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    const state = await debugState(page);
    if (!state.play || state.play.status !== 'playing') return;
    if (state.play.send.ok) return;
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(45);
  }
  throw new Error('Level was not completed by the hint loop');
}

export async function solveAllPending(page: Page): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    const state = await debugState(page);
    if (!state.play) throw new Error('No active play session');
    if (state.play.status !== 'playing') return;
    const pending = state.play.rows.reduce((sum: number, row: { pending: number }) => sum + row.pending, 0);
    if (pending === 0 && state.play.rows.reduce((sum: number, row: { hidden?: number }) => sum + (row.hidden ?? 0), 0) === 0) return;
    await applyPlacementHint(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(40);
  }
  throw new Error('Level was not completed by the all-pending hint loop');
}

/** Enter a crew department through the same navigation the player uses. */
export async function workshopJob(page: Page, action:string) {
  const target=page.locator('#screen-workshop [data-action="'+action+'"]');
  if(await target.isVisible())return target;
  const group=groupForAction(action);if(!group)throw new Error('Unknown Jobs action '+action);
  await page.locator('[data-action="nav-workshop"]').first().click();
  await page.locator('#screen-workshop [data-action="workshop-group"][data-group="'+group+'"]').click();
  await expect(target).toBeVisible();return target;
}
/** The locker is the Crew tab's second page; the wall of faces is the first. */
export async function openLocker(page: Page){await page.locator('[data-action="nav-crew"]').click();await page.locator('[data-action="crew-locker"]').click();}
export async function openWorkshopJob(page: Page,action:string){await (await workshopJob(page,action)).click();}

/** Standard PED direct-stock candidate: follow the player's explicit assisted
 * delivery and strap release, not a debug hook or bypass of scene state. */
export async function prepareBasePedStock(shift:import('@playwright/test').Locator){
  await expect(shift).toHaveAttribute('data-direct-ped-phase','delivery-ready',{timeout:60000});
  await shift.getByRole('button',{name:'Signal PED delivery',exact:true}).click();
  await expect(shift).toHaveAttribute('data-direct-ped-phase','release-ready',{timeout:60000});
  await shift.getByRole('button',{name:'Release orange strap',exact:true}).click();
  await expect(shift).toHaveAttribute('data-direct-ped-phase','work',{timeout:60000});
  await expect(shift).toHaveAttribute('data-ped-strapped','false');
}
/** Walks the finished line, finds the loose joint and does it up, as a player would. */
export async function walkTheLine(shift:import('@playwright/test').Locator){
  await expect(shift).toHaveAttribute('data-phase','inspect',{timeout:60000});
  const loose=Number(await shift.getAttribute('data-loose-joint'));expect(loose).toBeGreaterThanOrEqual(0);
  for(let k=0;k<=loose;k++){await shift.locator('[data-bc=pick]').click({timeout:60000});await expect(shift).toHaveAttribute('data-joint',String(k),{timeout:60000});await expect(shift.locator('[data-bc=fit]')).toBeVisible({timeout:60000});
    if(k<loose){await shift.locator('[data-bc=fit]').click();await expect(shift).toHaveAttribute('data-phase','inspect');await expect(shift).toContainText('That one is solid');}}
  await shift.locator('[data-bc=fit]').click();await expect(shift).toHaveAttribute('data-phase','open',{timeout:60000});
}
/** Clips last: one on every joint of a Heras fence. */
export async function clipTheFence(shift:import('@playwright/test').Locator,joints:number){
  await expect(shift).toHaveAttribute('data-phase','clips',{timeout:60000});
  for(let k=1;k<=joints;k++){await shift.locator('[data-bc=pick]').click({timeout:60000});await expect(shift).toHaveAttribute('data-clips',String(k),{timeout:60000});}
}
/** Five people put the peds back in the pack. */
export async function putPedsAway(shift:import('@playwright/test').Locator,count:number){
  await shift.getByRole('button',{name:'Put the peds away',exact:true}).click();await expect(shift).toHaveAttribute('data-crew-count','5',{timeout:60000});
  await expect(shift).toHaveAttribute('data-ped-stock-count',String(count),{timeout:300000});await expect(shift).toHaveAttribute('data-placed','0');
}
/** The buttons a finger cannot land on: off the screen, or something lies on part of them. Each is tried in the middle and towards every side. */
export const outOfReach=(page:Page,buttons:string)=>page.evaluate(q=>{const out:string[]=[];
 for(const b of [...document.querySelectorAll<HTMLButtonElement>(q)].filter(e=>!e.disabled&&e.checkVisibility({visibilityProperty:true}))){const r=b.getBoundingClientRect(),name=(b.getAttribute('aria-label')??b.textContent??'').trim().slice(0,30),box=[r.left,r.top,r.right,r.bottom].map(Math.round);
  if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight){out.push(name+' off the screen '+box);continue;}
  for(const [x,y] of [[.5,.5],[.1,.5],[.9,.5],[.5,.15],[.5,.85]] as const){const at=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);if(!at||!b.contains(at)){out.push(name+' '+box+' under '+(at?.className||at?.tagName));break;}}}
 return out;},buttons);
/** Own Your Event keeps Practice or Career, and crew or instant build, folded under one line. */
export async function openSetup(page: Page){const s=page.locator('.ce-setup');if(await s.getAttribute('open')===null)await s.locator('summary').click();}
