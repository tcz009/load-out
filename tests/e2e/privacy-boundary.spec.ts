import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('normal app and representative crew modes keep asset and game data on the same origin',async({page,context},info)=>{
 test.setTimeout(240000);
 const base=new URL(info.project.use.baseURL as string).origin;
 const external:string[]=[];let requests=0,writes=0;
 // Never transmit a possible unexpected external request. Fail only with
 // origin/method, not query values or user data.
 context.on('request',req=>{
  const url=new URL(req.url());if(url.origin!==base)return;
  requests++;if(!['GET','HEAD','OPTIONS'].includes(req.method()))writes++;
 });
 await context.route(url=>['http:','https:','ws:','wss:'].includes(url.protocol)&&url.origin!==base,async route=>{
  const req=route.request();external.push(req.method()+' '+new URL(req.url()).origin);await route.abort();
 });
 await boot(page);
 const modes=[
  ['open-plant-yard','[data-plant-ui=exit]'],
  ['open-telehandler','[data-tel-action=exit]'],
  ['open-forklift-frenzy','[data-ff=exit]'],
  ['open-truss-master','[data-testid=truss-exit]'],
  ['open-own-event','[data-ce-action=exit]'],
  ['open-tour-day','[data-tour-action=exit]'],
  ['open-operations-index','[data-ops=exit]'],
 ] as const;
 for(const [action,exit] of modes){
  if(action==='open-operations-index'){if(!await page.locator('[data-action=open-operations-index]').isVisible())await page.locator('[data-action=nav-workshop]').first().click();await page.locator('[data-action=open-operations-index]').click();}
  else await openWorkshopJob(page,action);
  const close=page.locator(exit);await expect(close).toBeVisible({timeout:45000});
  await page.waitForTimeout(300);
  await close.click();await expect(close).toHaveCount(0);
  console.log('Audited entry '+action);
 }
 console.log(`Same-origin requests: ${requests}; unexpected origins: ${external.length}; writes: ${writes}`);
 expect(requests).toBeGreaterThan(10);
 expect(external).toEqual([]);expect(writes).toBe(0);
 expect(await context.cookies()).toEqual([]);
});
