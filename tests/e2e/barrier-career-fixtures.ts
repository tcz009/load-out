import type {Page} from '@playwright/test';
import {BARRIER_MISSIONS} from '../../src/barrier/barrier-career';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
import {FINAL_MOJO_KEY} from '../../src/barrier/capstone-plan';

// Test-only prerequisite fixture for targeted mechanics, not proof the
// preceding jobs were played. A single requested target is never marked
// complete; with multiple targets an earlier target may be a prerequisite.
export async function seedBarrierPrerequisites(page:Page,...targets:string[]){
 const ids=new Set<string>();
 const collect=(id:string)=>{for(const req of BARRIER_MISSIONS.find(m=>m.id===id)?.requires??[]){if(!ids.has(req)){ids.add(req);collect(req);}}};
 targets.forEach(collect);
 const missions=BARRIER_MISSIONS.filter(m=>ids.has(m.id));
 await page.addInitScript(({missions,compactKey,finalKey})=>{
  let compact:string[]=[];try{compact=JSON.parse(localStorage.getItem(compactKey)||'[]');}catch{/* empty fixture */}
  for(const m of missions){
   if(m.kind==='compact'){if(!compact.includes(m.id))compact.push(m.id);}
   else if(m.kind==='logistics')localStorage.setItem('loadout.barrier-logistics.v1.'+m.id+'.complete','true');
   else if(m.kind==='artic')localStorage.setItem('loadout.artic-unload.v1.'+m.id+'.complete','true');
   else if(m.kind==='mojo-final')localStorage.setItem(finalKey,'true');
  }
  if(compact.length)localStorage.setItem(compactKey,JSON.stringify(compact));
 },{missions,compactKey:BARRIER_PROGRESS_KEY,finalKey:FINAL_MOJO_KEY});
}
