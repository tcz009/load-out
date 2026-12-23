/** Fictional game progression. These puzzles do not teach actual site safety or vehicle operation. */
export const SITE_SHIFT_IDS=['induction','delivery','clearance','chippy-build','chippy-strike'] as const;
export type SiteShiftId=typeof SITE_SHIFT_IDS[number];
const KEY='loadout.site-shifts.v1';
export type ShiftResults=Partial<Record<SiteShiftId,number>>;
export function readSiteShifts(storage:Pick<Storage,'getItem'>=localStorage):ShiftResults{
 try{const raw=JSON.parse(storage.getItem(KEY)||'{}');return Object.fromEntries(SITE_SHIFT_IDS.filter(id=>typeof raw?.[id]==='number'&&Number.isFinite(raw[id])&&raw[id]>=1&&raw[id]<=3).map(id=>[id,Math.floor(raw[id])]));}catch{return {};}
}
export function recordSiteShift(id:SiteShiftId,stars:number,storage:Pick<Storage,'getItem'|'setItem'>=localStorage){
 try{const result=readSiteShifts(storage);result[id]=Math.max(result[id]??0,Math.max(1,Math.min(3,Math.floor(stars))));storage.setItem(KEY,JSON.stringify(result));}catch{/* browser persistence optional */}
}
export function siteShiftAvailable(id:SiteShiftId,result:ShiftResults,alreadyInducted=false){
 switch(id){case 'delivery':return alreadyInducted||!!result.induction;case 'clearance':return !!result.delivery;case 'chippy-strike':return !!result['chippy-build'];default:return true;}
}
export const SITE_SHIFTS=[
 {id:'induction',title:'Set the Site',rank:'01 · Induction',detail:'Build the access compound and check the utility route.'},
 {id:'delivery',title:'The Delivery Round',rank:'02 · Mate',detail:'Choose cargo, navigate a blocked route, deliver to the right bay and return.'},
 {id:'clearance',title:'Last Route Check',rank:'03 · Crew lead',detail:'Recover obstructing kit, keep the route usable and return everything to the depot.'},
 {id:'chippy-build',title:'Pop-up Get-In',rank:'01 · Chippy crew',detail:'Build a plywood kiosk, check the public aisle and open the pop-up.'},
 {id:'chippy-strike',title:'Night Strike',rank:'02 · Chippy crew',detail:'Strip a completed kiosk in the right order, pack the truck and reopen the mall.'},
] as const;

export type Cell={x:number;z:number};
export type Cargo='signs'|'clamps'|'stillage'|'ramp';
export type AccessJob='delivery'|'clearance';
export const CELL_COUNT=5,ROW_COUNT=7;
export const DEPOT:Cell={x:2,z:0};
export const SITE_LOAD:Record<Cargo,{label:string;bay:Cell}>={signs:{label:'Exit signs',bay:{x:4,z:5}},clamps:{label:'Fence clamps',bay:{x:0,z:5}},stillage:{label:'Empty stillage',bay:{x:2,z:3}},ramp:{label:'Ramp trolley',bay:{x:0,z:4}}};
const FIXED:Cell[]=[{x:0,z:2},{x:1,z:2},{x:4,z:4}];
const OBSTRUCTION:Cell={x:2,z:3};
const eq=(a:Cell,b:Cell)=>a.x===b.x&&a.z===b.z;
const adjacent=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)===1;
export type AccessState={job:AccessJob;cell:Cell;cargo:Cargo|null;returned:Cargo[];moves:number;mistakes:number;message:string;complete:boolean};
export function startAccess(job:AccessJob):AccessState{return{job,cell:{...DEPOT},cargo:null,returned:[],moves:0,mistakes:0,message:job==='delivery'?'Load one crate at the depot, take it to its matching bay, then return.':'Recover abandoned items from the grid, return each to the depot and check the cleared route.',complete:false};}
export const workItems=(job:AccessJob):Cargo[]=>job==='delivery'?['signs','clamps']:['stillage','ramp'];
export function blockedCell(s:AccessState,c:Cell){
 return FIXED.some(p=>eq(p,c)) || (s.job==='delivery'&&eq(c,OBSTRUCTION)) || (s.job==='clearance'&&workItems(s.job).some(item=>item!==s.cargo&&!s.returned.includes(item)&&eq(c,SITE_LOAD[item].bay)));
}
function failure(s:AccessState,message:string){return {...s,mistakes:s.mistakes+1,message};}
function completeIfReady(next:AccessState):AccessState{
 if(next.returned.length===workItems(next.job).length&&eq(next.cell,DEPOT)&&!next.cargo)return {...next,complete:true,message:'All kit accounted for. Depot clear and signed off.'};
 return next;
}
export function driveAccess(s:AccessState,dx:number,dz:number):AccessState{
 if(s.complete)return s;
 if(Math.abs(dx)+Math.abs(dz)!==1||!Number.isInteger(dx)||!Number.isInteger(dz))return s;
 const cell={x:s.cell.x+dx,z:s.cell.z+dz};
 if(cell.x<0||cell.x>=CELL_COUNT||cell.z<0||cell.z>=ROW_COUNT)return failure(s,'End of the lane. Turn back.');
 if(blockedCell(s,cell))return failure(s,'That lane is blocked. Choose another route, or recover the kit first.');
 return completeIfReady({...s,cell,moves:s.moves+1,message:'Keep to the marked routes.'});
}
export function loadAccess(s:AccessState,item:Cargo):AccessState{
 if(s.complete)return s;
 if(!workItems(s.job).includes(item)||s.returned.includes(item))return failure(s,'That item is not on this manifest.');
 if(s.cargo)return failure(s,'Only one load fits the cart. Finish this run first.');
 if(s.job==='delivery'&&!eq(s.cell,DEPOT))return failure(s,'The crates are at the depot.');
 if(s.job==='clearance'&&!adjacent(s.cell,SITE_LOAD[item].bay))return failure(s,'Stop in a free cell beside that item before recovering it.');
 return {...s,cargo:item,message:'Loaded '+SITE_LOAD[item].label+'.'};
}
export function unloadAccess(s:AccessState):AccessState{
 if(s.complete)return s;
 if(!s.cargo)return failure(s,'No kit on the cart.');
 const bay=s.job==='delivery'?SITE_LOAD[s.cargo].bay:DEPOT;
 if(!eq(s.cell,bay))return failure(s,s.job==='delivery'?'Wrong bay. Match the cargo label to the bay.':'Return the kit to the depot.');
 return completeIfReady({...s,returned:[...s.returned,s.cargo],cargo:null,message:'Kit checked in.'});
}
export function accessStars(s:AccessState){return s.mistakes===0?3:s.mistakes<=3?2:1;}
