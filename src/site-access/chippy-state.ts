/** Deliberately simplified build/strike puzzle; not construction or lifting instructions. */
export const KIOSK_PARTS=[
 {id:'barriers',label:'Chapter 8 barriers',needs:[],pack:'rack'},
 {id:'floor',label:'Floor protection',needs:['barriers'],pack:'long'},
 {id:'frame',label:'Timber base & frame',needs:['floor'],pack:'long'},
 {id:'back',label:'Back plywood panel',needs:['frame'],pack:'long'},
 {id:'left',label:'Left plywood panel',needs:['frame'],pack:'long'},
 {id:'right',label:'Right plywood panel',needs:['frame'],pack:'long'},
 {id:'counter',label:'Retail counter',needs:['frame'],pack:'case'},
 {id:'fascia',label:'Navy fascia',needs:['back','left','right'],pack:'long'},
 {id:'display',label:'Display and sign',needs:['counter','fascia'],pack:'case'},
] as const;
export type KioskPart=typeof KIOSK_PARTS[number]['id'];
export type PackBay='rack'|'long'|'case';
export type ChippyJob='chippy-build'|'chippy-strike';
export type ChippyState={job:ChippyJob;installed:KioskPart[];returned:KioskPart[];selected:KioskPart|null;phase:'build'|'inspection'|'open'|'strike'|'ready';errors:number;message:string};
const all=KIOSK_PARTS.map(p=>p.id);
const part=(id:KioskPart)=>KIOSK_PARTS.find(p=>p.id===id)!;
export function startChippy(job:ChippyJob):ChippyState{return{job,installed:job==='chippy-strike'?[...all]:[],returned:[],selected:null,phase:job==='chippy-strike'?'strike':'build',errors:0,message:job==='chippy-strike'?'The mall is closed. Return every piece to its matching transport bay.':'Choose which piece to fit next. Build dependencies matter.'};}
function fail(s:ChippyState,message:string):ChippyState{return{...s,errors:s.errors+1,message};}
export function buildKiosk(s:ChippyState,id:KioskPart):ChippyState{
 if(s.phase!=='build'||s.installed.includes(id))return s;
 const p=part(id);const missing=p.needs.filter(dep=>!s.installed.includes(dep));
 if(missing.length)return fail(s,'Not ready: fit '+missing.map(dep=>part(dep).label).join(', ')+' first.');
 const installed=[...s.installed,id];
 return {...s,installed,phase:installed.length===all.length?'inspection':'build',message:installed.length===all.length?'Build complete. Choose the correct handover layout.':p.label+' fitted.'};
}
export function inspectKiosk(s:ChippyState,layout:'clear'|'blocked'):ChippyState{
 if(s.phase!=='inspection')return s;
 return layout==='clear'?{...s,phase:'open',message:'SHOP OPEN · Clear public aisle and finished pop-up.'}:fail(s,'That layout blocks the public aisle. Keep the marked walkway open.');
}
export function startStrike(s:ChippyState):ChippyState{return s.phase==='open'?{...s,phase:'strike',message:'Closing time. Choose a piece to remove, then its transport bay.'}:s;}
export function selectStrike(s:ChippyState,id:KioskPart):ChippyState{
 if(s.phase!=='strike'||!s.installed.includes(id))return s;
 const dependents=KIOSK_PARTS.filter(p=>s.installed.includes(p.id)&&(p.needs as readonly string[]).includes(id));
 if(dependents.length)return fail({...s,selected:null},'Still supporting '+dependents.map(p=>p.label).join(', ')+'. Remove those first.');
 return {...s,selected:id,message:'Selected '+part(id).label+'. Choose its transport bay.'};
}
export function packKiosk(s:ChippyState,bay:PackBay):ChippyState{
 if(s.phase!=='strike'||!s.selected)return s;
 const p=part(s.selected);
 if(p.pack!==bay)return fail(s,'Wrong bay for '+p.label+'. Sort the returns by the load sheet.');
 const installed=s.installed.filter(id=>id!==s.selected),returned=[...s.returned,s.selected];
 return{...s,installed,returned,selected:null,phase:installed.length?'strike':'ready',message:installed.length?p.label+' packed.':'KIOSK CLEAR · All pieces returned. Public aisle open.'};
}
export function chippyStars(s:ChippyState){return s.errors===0?3:s.errors<=3?2:1;}
