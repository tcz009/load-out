import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {EMPTIES_SOLUTIONS} from '../fixtures/empties-solutions';
import * as THREE from 'three';

test('Empties: real 3D touch, stacked rooms, first-out rules, three medals and resume',async({page},info)=>{
 test.setTimeout(240000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-empties');const root=page.locator('.empties-job');
 await expect(root).toBeVisible();const action=(a:string,id?:string)=>root.locator('button[data-em-action="'+a+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(action('start','wings')).toBeDisabled();await action('start','backroom').click();
 await expect(root.getByTestId('empties-canvas')).toBeVisible();
 const canvas=root.getByTestId('empties-canvas'),rect=(await canvas.boundingBox())!;
 const camera=new THREE.OrthographicCamera();const aspect=rect.width/rect.height,half=5*.78;
 camera.left=-half*Math.max(1,aspect);camera.right=half*Math.max(1,aspect);camera.top=half/Math.min(1,aspect);camera.bottom=-half/Math.min(1,aspect);
 camera.position.set(2.5+7.5,9,2+10);camera.lookAt(2.5,.6,2);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const pt=new THREE.Vector3(.5,.035,.5).project(camera);
 await action('select','lighting').click();await canvas.tap({position:{x:(pt.x+1)/2*rect.width,y:(1-pt.y)/2*rect.height}});
 await expect(action('place')).toBeEnabled();await action('place').click();
 await page.screenshot({path:info.outputPath('empties-first-case-3d.png')});
 await action('view').click();await root.getByTestId('empties-cell-2-0').click();await expect(root.getByTestId('empties-feedback')).toContainText('access lane');await expect(action('place')).toBeDisabled();
 await action('menu').click();await action('exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-empties');await expect(action('resume','backroom')).toContainText('1/10');await action('resume','backroom').click();await action('view').click();
 const play=async(moves:typeof EMPTIES_SOLUTIONS[string])=>{for(const [kind,x,z,rot] of moves){await action('select',kind).click();if(rot)await action('rotate').click();await root.getByTestId('empties-cell-'+x+'-'+z).click();await expect(action('place')).toBeEnabled();await action('place').click();}};
 await play(EMPTIES_SOLUTIONS.backroom.slice(1));await expect(action('handover')).toBeEnabled();await action('view').click();await action('handover').click();await expect(root).toHaveAttribute('data-phase','complete');await expect(root.locator('.em-result h3')).toHaveText('★★★');await page.screenshot({path:info.outputPath('empties-backroom-gold.png')});
 await action('menu').last().click();await action('start','wings').click();await action('view').click();await play(EMPTIES_SOLUTIONS.wings);await expect(action('handover')).toBeEnabled();await action('view').click();await action('handover').click();await expect(root.locator('.em-result h3')).toHaveText('★★★');await page.screenshot({path:info.outputPath('empties-wings-gold.png')});
 await action('menu').last().click();await action('start','arena').click();await action('view').click();await play(EMPTIES_SOLUTIONS.arena);await expect(action('handover')).toBeEnabled();await page.screenshot({path:info.outputPath('empties-arena-plan.png')});await action('view').click();await action('handover').click();await expect(root.locator('.em-result h3')).toHaveText('★★★');await page.screenshot({path:info.outputPath('empties-arena-gold.png')});
 await action('menu').last().click();await expect(action('start','arena')).toContainText('Replay');await action('exit').click();await expect(page.locator('#screen-workshop')).toBeVisible();expect(errors).toEqual([]);
});
