import type {Locator} from '@playwright/test';
/** Picks a view in the Main Stage job. Held upright the six views wait behind one button; sideways they are all on show. */
export async function pickView(shift:Locator,name:'camera'|'side'|'crewcam'|'stagecam'|'plan'|'fly'|'flyreset'){
 const views=shift.locator('[data-ws=views]');if(await views.isVisible()&&await views.getAttribute('aria-expanded')!=='true')await views.click();
 await shift.locator('.ws-camera [data-ws='+name+']').click();
}
