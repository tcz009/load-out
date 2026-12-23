/** A deliberately abstract game board. Neither tickets nor simulated controls
 * represent real training, operator authorisation, lift limits or methods. */
export const TICKET_IDS=['height','forklift','telehandler','scissor','cherry','crane'] as const;
export type TicketId=typeof TICKET_IDS[number];
export const STAGES=['practice','assessment','contract'] as const;
export type Stage=typeof STAGES[number];
export type Pose={x:number;z:number;height:number;reach:number;heading:number};
export type GoalKind='check'|'pickup'|'drop'|'service'|'park';
export type Goal={label:string;kind:GoalKind;pose:Pose;signal?:boolean};
export type Cell={x:number;z:number};
export type Course={id:TicketId;stage:Stage;title:string;brief:string;start:Pose;goals:Goal[];blocked:Cell[];limit:number};
type RecordEntry={bestMistakes:number;plays:number};
export type Progress=Partial<Record<TicketId,Partial<Record<Stage,RecordEntry>>>>;
type Ticket={id:TicketId;name:string;summary:string;pre?:TicketId;reach:boolean;lift:boolean;drive:boolean;image?:string};
export const TICKETS:Ticket[]=[
 {id:'height',name:'Working at height',summary:'Navigate the marked route, ascend guarded game inspection levels and return to the ground station.',reach:false,lift:true,drive:true,image:'site-mobile-tower'},
 {id:'forklift',name:'Forklift',summary:'Pick and land case loads, travel in the marked yard and finish in your parking bay.',reach:false,lift:true,drive:true},
 {id:'telehandler',name:'Telehandler',summary:'Align the machine with raised target bays, then reach and place the load.',reach:true,lift:true,drive:true},
 {id:'scissor',name:'Scissor lift',summary:'Position the platform, align with raised inspection markers and return to ground.',pre:'height',reach:false,lift:true,drive:true,image:'site-scissor-lift'},
 {id:'cherry',name:'Cherry picker',summary:'Reach work points above the ground using the basket and game controls.',pre:'height',reach:true,lift:true,drive:true,image:'v3-boom-lift'},
 {id:'crane',name:'Mobile crane',summary:'Control a fictional hook, swing between marked bays and place the load.',reach:true,lift:true,drive:false,image:'v3-heavy-mobile-crane'},
];
export const ticketDef=(id:TicketId)=>TICKETS.find(t=>t.id===id)!;
const pose=(x=0,z=2,height=0,reach=0,heading=0):Pose=>({x,z,height,reach,heading});
const goal=(label:string,kind:GoalKind,p:Pose,signal=false):Goal=>({label,kind,pose:p,signal});
export function courseFor(id:TicketId,stage:Stage):Course{
 const n=STAGES.indexOf(stage),hard=n>0,advanced=n===2;
 const blocked:Cell[]=hard?[{x:0,z:0},{x:1,z:0},{x:-2,z:1},...(advanced?[{x:1,z:2},{x:-1,z:0}]:[])]:[];
 const base={id,stage,start:pose(0,3),blocked,limit:stage==='practice'?Infinity:2};
 const park=goal('Finish at the marked return bay','park',base.start);
 switch(id){
  case 'height':return {...base,title:['Site familiarisation','Height access assessment','Arena inspection route'][n],brief:'Walk to the marked tower, use the fictional level controls and check the raised targets. Return the game marker to ground between towers. Red squares are closed.',goals:[goal('Check the entry board','check',pose(-1,2)),goal('Inspect the guarded platform marker','service',pose(-3,0,hard?2:1),hard),...(hard?[goal('Check the raised landing marker','service',pose(-3,-2,2),advanced),goal('Report at the upper access marker','check',pose(2,-2,advanced?3:2),advanced)]:[]),park]};
  case 'forklift':return {...base,title:['Case loading practice','Forklift practical assessment','Tight festival loading bay'][n],brief:'Move the forks to the yellow target, collect the case and land it at the raised delivery point. Lower the fork marker before travelling. Red squares are closed.',goals:[goal('Collect the case','pickup',pose(-1,2)),goal('Land the case on the marked deck','drop',pose(hard?3:1,-1,hard?2:1),hard),...(advanced?[goal('Collect the second case','pickup',pose(-3,-2)),goal('Set it at the second loading bay','drop',pose(3,2,1),true)]:[]),park]};
  case 'telehandler':return {...base,title:['Reach practice','Telehandler practical assessment','Second-floor FOH delivery'][n],brief:'Collect a game case, move to the approach pad and match the raised tool target. Retract and lower before moving again.',goals:[goal('Collect the equipment rack','pickup',pose(-1,2)),goal('Reach into the raised FOH bay','drop',pose(hard?2:1,-2,hard?3:2,hard?2:1,1),hard),...(advanced?[goal('Collect the lighting case','pickup',pose(-3,-1)),goal('Reach the second FOH bay','drop',pose(-3,-3,2,2,1),true)]:[]),park]};
  case 'scissor':return {...base,title:['Platform familiarisation','Scissor lift practical assessment','Indoor truss inspection'][n],brief:'Move the stowed platform to each inspection pad and raise the game deck to its marker. Lower it before relocation.',goals:[goal('Reach the first inspection marker','service',pose(-1,1,2)),goal('Inspect the next overhead marker','service',pose(3,-2,hard?3:1),hard),...(advanced?[goal('Inspect the last overhead panel','service',pose(-3,-2,3),true)]:[]),park]};
  case 'cherry':return {...base,title:['Basket familiarisation','Cherry picker practical assessment','Festival roof lighting checks'][n],brief:'Align the platform with each overhead marker using height, reach and turn. A red hold marker must be cleared before the check.',goals:[goal('Reach the first roof marker','service',pose(-1,2,1,1,3)),goal('Reach the second roof marker','service',pose(2,-2,hard?3:2,hard?2:1,1),hard),...(advanced?[goal('Reach the far side marker','service',pose(-3,-2,3,2,0),true)]:[]),park]};
  case 'crane':{
   const start=pose(0,0);
   return {...base,start,blocked:[],title:['Hook familiarisation','Crane practical assessment','Main-stage scenic lift'][n],brief:'Stay on the stationary game base. Rotate, extend and raise the abstract hook marker; attach and land loads in the exact target bays.',goals:[goal('Collect the scenic test load','pickup',pose(0,0,0,1,3)),goal('Set the test load on the landing pad','drop',pose(0,0,hard?2:1,2,1),hard),...(advanced?[goal('Collect the second scenic load','pickup',pose(0,0,0,2,2)),goal('Land the load at stage level','drop',pose(0,0,3,2,0),true)]:[]),goal('Return the hook to its rest marker','park',start)]};
  }
 }
}
export const stagesDone=(p:Progress,id:TicketId)=>STAGES.filter(s=>p[id]?.[s]).length;
export function stageAllowed(p:Progress,id:TicketId,stage:Stage):boolean{
 const ticket=ticketDef(id);
 if(ticket.pre&&!p[ticket.pre]?.assessment)return false;
 return stage==='practice'||stage==='assessment'&&Boolean(p[id]?.practice)||stage==='contract'&&Boolean(p[id]?.assessment);
}
const SAVE='loadout.plant-tickets.v1';
export function normaliseProgress(raw:unknown):Progress{
 const out:Progress={};if(!raw||typeof raw!=='object')return out;
 // Prerequisite is normalised before access machines, and stages in order.
 for(const id of TICKET_IDS){
  for(const s of STAGES){
   const r=(raw as Progress)[id]?.[s];if(!r||!stageAllowed(out,id,s)||!Number.isInteger(r.bestMistakes)||r.bestMistakes<0||!Number.isInteger(r.plays)||r.plays<1||s!=='practice'&&r.bestMistakes>2)continue;
   (out[id]??={})[s]={bestMistakes:r.bestMistakes,plays:r.plays};
  }
 }
 return out;
}
export function readPlantProgress(storage?:Pick<Storage,'getItem'>):Progress{
 try{return normaliseProgress(JSON.parse((storage??localStorage).getItem(SAVE)||'{}'));}catch{return {};}
}
export function savePlantProgress(p:Progress,storage?:Pick<Storage,'setItem'>):boolean{
 try{(storage??localStorage).setItem(SAVE,JSON.stringify(normaliseProgress(p)));return true;}catch{return false;}
}
export function recordPlantProgress(p:Progress,course:Course,run:Run):Progress{
 if(run.index!==course.goals.length||run.mistakes>course.limit||!stageAllowed(p,course.id,course.stage))return p;
 const old=p[course.id]?.[course.stage];return {...p,[course.id]:{...p[course.id],[course.stage]:{plays:(old?.plays??0)+1,bestMistakes:Math.min(old?.bestMistakes??Infinity,run.mistakes)}}};
}
export type Run={pose:Pose;index:number;mistakes:number;checked:boolean;signal:boolean;carrying:boolean;message:string};
export const begin=(c:Course):Run=>({pose:{...c.start},index:0,mistakes:0,checked:false,signal:false,carrying:false,message:'Inspect the game station to begin.'});
export type Action='check'|'confirm'|'clear'|'left'|'right'|'forward'|'back'|'raise'|'lower'|'extend'|'retract'|'turn-left'|'turn-right';
const equal=(a:Pose,b:Pose)=>a.x===b.x&&a.z===b.z&&a.height===b.height&&a.reach===b.reach&&(a.reach===0||a.heading===b.heading);
const wrong=(r:Run,message:string):Run=>({...r,mistakes:r.mistakes+1,message});
export const toolPoint=(p:Pose)=>({x:p.x+([0,1,0,-1][p.heading]??0)*p.reach,z:p.z+([-1,0,1,0][p.heading]??0)*p.reach,height:p.height});
export function step(c:Course,r:Run,a:Action):Run{
 if(r.index>=c.goals.length)return r;
 const g=c.goals[r.index],t=ticketDef(c.id),p={...r.pose};
 if(a==='check')return r.checked?r:{...r,checked:true,message:'Station checked. Find the yellow target.'};
 if(!r.checked)return {...r,message:'Inspect the game station first.'};
 if(a==='clear'){
  if(!g.signal)return {...r,message:'No hold on this target.'};
  return {...r,signal:true,message:'Game crew signal received. Target is green.'};
 }
 if(a==='confirm'){
  if(!equal(p,g.pose))return wrong(r,'Not aligned. Match the base and tool target positions first.');
  if(g.signal&&!r.signal)return wrong(r,'Red hold marker. Request the game crew signal first.');
  if(g.kind==='pickup'&&r.carrying||g.kind==='drop'&&!r.carrying)return wrong(r,'Cargo state does not match the target.');
  const index=r.index+1;return {...r,index,signal:false,carrying:g.kind==='pickup'?true:g.kind==='drop'?false:r.carrying,message:index===c.goals.length?(r.mistakes<=c.limit?'Course complete!':'Course complete, but too many errors for a pass.'):'Good. Next target is ready.'};
 }
 if(['left','right','forward','back'].includes(a)){
  if(!t.drive)return {...r,message:'The game crane base is fixed. Use the hook controls.'};
  if(p.height||p.reach)return wrong(r,c.id==='height'?'Return the game marker to ground before moving to another station.':'Stow the game tool before repositioning.');
  p.x+=(a==='left'?-1:a==='right'?1:0);p.z+=(a==='forward'?-1:a==='back'?1:0);
  if(Math.abs(p.x)>4||Math.abs(p.z)>4||c.blocked.some(b=>b.x===p.x&&b.z===p.z))return wrong(r,'Red zone or edge of the game yard. Choose another route.');
 }else if(a==='raise'||a==='lower'){
  if(!t.lift)return r;
  if(c.id==='height'&&a==='raise'&&!c.goals.some(g=>g.pose.x===p.x&&g.pose.z===p.z&&g.pose.height>0))return wrong(r,'Use the level control only at a marked game tower.');
  p.height=Math.max(0,Math.min(3,p.height+(a==='raise'?1:-1)));
 }else if(a==='extend'||a==='retract'){
  if(!t.reach)return r;p.reach=Math.max(0,Math.min(2,p.reach+(a==='extend'?1:-1)));
 }else if(a==='turn-left'||a==='turn-right'){
  if(!t.reach)return r;p.heading=(p.heading+(a==='turn-left'?3:1))%4;
 }
 return {...r,pose:p,message:equal(p,g.pose)?'Target aligned. '+(g.signal&&!r.signal?'Wait for green.':'Confirm the marker.'):'Move to the marked target.'};
}
