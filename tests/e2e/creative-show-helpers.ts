import {expect,type Locator,type Page} from '@playwright/test';

export function operation(root:Locator,id:string){
 return root.locator('[data-ce-action="show-step"][data-id="'+id+'"]');
}

export async function finishStrike(root:Locator){
 for(let i=0;i<3&&await root.getAttribute('data-show-phase')==='strike';i++){
  await operation(root,'return-kit').click();
 }
 await expect(root).toHaveAttribute('data-show-phase','complete');
}

export async function operateAndStrike(root:Locator){
 for(const id of ['open','hold','changeover','close'])await operation(root,id).click();
 await finishStrike(root);
}

export async function ledgerState(page:Page){
 return page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-results.v1')||'{"results":[],"rewarded":[]}'));
}
