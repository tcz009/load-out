import {test,expect,type Locator,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
const wide={width:844,height:390},tall={width:390,height:844};
async function visibleOnScreen(page:Page,element:Locator){
 const r=await element.boundingBox();expect(r).not.toBeNull();const size=page.viewportSize()!;
 expect(r!.x).toBeGreaterThanOrEqual(-1);expect(r!.y).toBeGreaterThanOrEqual(-1);
 expect(r!.x+r!.width).toBeLessThanOrEqual(size.width+1);expect(r!.y+r!.height).toBeLessThanOrEqual(size.height+1);
 // Verify center is actually hit-testable, not beneath another HUD card.
 expect(await element.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!hit&&(e===hit||e.contains(hit))})).toBe(true);
}
async function separate(a:Locator,b:Locator){const x=await a.boundingBox(),y=await b.boundingBox();expect(x&&y).toBeTruthy();expect(x!.x+x!.width<=y!.x+1||y!.x+y!.width<=x!.x+1||x!.y+x!.height<=y!.y+1||y!.y+y!.height<=x!.y+1).toBe(true);}
test('landscape forklift fills the screen, keeps its controls apart and retains the shift on rotation',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await page.locator('.ff-level[data-index="0"]').click();
 const sample=()=>page.evaluate(()=>{const f=(window as any).__loadout.forklift;return {x:f.fork.x,z:f.fork.z,lift:f.fork.lift,speed:f.fork.speed,level:f.levelIndex}});
 await page.setViewportSize(wide);await page.waitForTimeout(350);
 const stick=page.locator('.ff-stick'),canvas=page.locator('.ff-canvas'),mast=page.locator('.ff-hydraulics'),obj=page.locator('.ff-objective');
 await visibleOnScreen(page,stick);await visibleOnScreen(page,page.getByRole('button',{name:'Raise forks'}));await visibleOnScreen(page,page.getByRole('button',{name:'Pause shift'}));await visibleOnScreen(page,page.locator('#ff-primary'));
 // The yard fills the screen; the controls float over it without covering each other.
 const yard=(await canvas.boundingBox())!;expect(yard.width).toBeGreaterThanOrEqual(wide.width-1);expect(yard.height).toBeGreaterThanOrEqual(wide.height-1);
 const dock=page.locator('.ff-action-dock'),tools=page.locator('.ff-secondary'),pad=page.locator('.ff-drive-zone');
 for(const [a,b] of [[pad,obj],[pad,dock],[mast,dock],[mast,tools],[obj,tools],[pad,mast]] as const)await separate(a,b);
 const before=await sample();await page.keyboard.down('w');try{await expect.poll(async()=>Math.abs((await sample()).speed)).toBeGreaterThan(.1)}finally{await page.keyboard.up('w')}
 await expect.poll(async()=>Math.abs((await sample()).speed)).toBe(0);
 const moved=await sample();expect(Math.hypot(moved.x-before.x,moved.z-before.z)).toBeGreaterThan(0);
 await page.setViewportSize(tall);await page.waitForTimeout(300);const after=await sample();expect(after.level).toBe(before.level);expect(after.x).toBeCloseTo(moved.x,4);expect(after.z).toBeCloseTo(moved.z,4);
});
test('landscape telehandler controls are all reachable, rotation preserves pose',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-telehandler');const root=page.locator('.tele-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 await root.locator('[data-tel-action=go]').click();await page.setViewportSize(wide);await page.waitForTimeout(350);
 for(const el of [root.locator('.pt-stick'),root.getByRole('button',{name:'Raise boom'}),root.getByRole('button',{name:'Retract boom'}),root.getByRole('button',{name:'Pause telehandler'})]) await visibleOnScreen(page,el);
 const before=await root.getAttribute('data-pose');await page.keyboard.down('w');await expect(root).not.toHaveAttribute('data-pose',before!);await page.keyboard.up('w');await expect(root).toHaveAttribute('data-drive',/^-?0\.000,/);await page.waitForTimeout(1200);const moved=await root.getAttribute('data-pose');
 await page.setViewportSize(tall);await page.waitForTimeout(300);expect((await root.getAttribute('data-pose'))!.split(',').filter((_,i)=>i!==1)).toEqual(moved!.split(',').filter((_,i)=>i!==1));
});
test('landscape drawing desk places and measures with no page scrolling; rotation preserves parts',async({page})=>{
 await boot(page);await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-room-gala').click();await page.getByTestId('truss-studio-toggle').click();await page.getByTestId('truss-studio-drawing').click();const root=page.getByTestId('truss-drawing-school');
 await page.setViewportSize(wide);await page.waitForTimeout(300);await expect(root).toBeVisible();
 const paper=root.locator('.ds-paper'),controls=root.locator('.ds-controls'),summary=root.locator('.ds-summary');await separate(paper,controls);await separate(paper,summary);
 expect(await root.evaluate(e=>e.scrollHeight<=e.clientHeight+1)).toBe(true);
 await visibleOnScreen(page,root.getByTestId('drawing-kit'));await visibleOnScreen(page,root.getByTestId('drawing-measure'));await visibleOnScreen(page,root.getByTestId('drawing-save'));await visibleOnScreen(page,root.getByTestId('drawing-more'));
 await root.getByTestId('drawing-kit').selectOption('room-banquet-table');
 const plan=root.getByTestId('drawing-plan');async function point(x:number,z:number){await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>r())));const p=await plan.evaluate((svg,xy)=>{const el=svg as unknown as SVGSVGElement;const rect=el.getBoundingClientRect(),vb=el.viewBox.baseVal,k=Math.min(rect.width/vb.width,rect.height/vb.height);return {x:rect.left+(rect.width-vb.width*k)/2+(xy.x-vb.x)*k,y:rect.top+(rect.height-vb.height*k)/2+(xy.z-vb.y)*k}},{x,z});await page.mouse.click(p.x,p.y);}
 await point(13,10);const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);await expect.poll(count).toBe(1);
 await root.getByTestId('drawing-measure').click();await point(10,10);await point(16,10);await expect(root.locator('.ds-caption')).toContainText('3.00 m');
 await page.setViewportSize(tall);await page.waitForTimeout(300);expect(await count()).toBe(1);await expect(root).toBeVisible();
});
