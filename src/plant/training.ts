/** The six game tickets: which there are, in what order, and what is saved. Neither
 * tickets nor controls represent real training, operator authorisation, lift
 * limits or methods. */
export const TICKET_IDS=['height','forklift','telehandler','scissor','cherry','crane'] as const;
export type TicketId=typeof TICKET_IDS[number];
export const STAGES=['practice','assessment','contract'] as const;
export type Stage=typeof STAGES[number];
/** One stage of one ticket: what it is called and how many errors still pass. What there is to drive is in each machine's own plan. */
export type Course={id:TicketId;stage:Stage;title:string;limit:number};
/** How it went: driven to the end or not, and the errors on the way. */
export type Run={done:boolean;mistakes:number};
type RecordEntry={bestMistakes:number;plays:number};
export type Progress=Partial<Record<TicketId,Partial<Record<Stage,RecordEntry>>>>;
type Ticket={id:TicketId;name:string;summary:string;pre?:TicketId;image?:string};
export const TICKETS:Ticket[]=[
 {id:'height',name:'Working at height',summary:'Push the tower under the lamp, brakes on, climb up and do it by hand.',image:'site-mobile-tower'},
 {id:'forklift',name:'Forklift',summary:'Pick the cases up, take them through the cones and set them on the mark.'},
 {id:'telehandler',name:'Telehandler',summary:'Carry a pallet up to the line and reach it over the barrier on to a deck.'},
 {id:'scissor',name:'Scissor lift',summary:'Drive under the truss, go up and aim a lamp by hand.',pre:'height',image:'site-scissor-lift'},
 {id:'cherry',name:'Cherry picker',summary:'Swing the basket up to a lamp on the roof and do it by hand.',pre:'height',image:'v3-boom-lift'},
 {id:'crane',name:'Mobile crane',summary:'Legs down, hook on, then swing the truss round on to its mark.',image:'v3-mobile-crane'},
];
export const ticketDef=(id:TicketId)=>TICKETS.find(t=>t.id===id)!;
const TITLES:Record<TicketId,readonly [string,string,string]>={
 height:['Site familiarisation','Height access assessment','Arena inspection route'],
 forklift:['Case loading practice','Forklift practical assessment','Tight festival loading bay'],
 telehandler:['Reach practice','Telehandler practical assessment','Second-floor FOH delivery'],
 scissor:['Platform familiarisation','Scissor lift practical assessment','Indoor truss inspection'],
 cherry:['Basket familiarisation','Cherry picker practical assessment','Festival roof lighting checks'],
 crane:['Hook familiarisation','Crane practical assessment','Main-stage scenic lift'],
};
/** Practice fails nobody. After that two errors still pass and the third does not. */
export const courseFor=(id:TicketId,stage:Stage):Course=>({id,stage,title:TITLES[id][STAGES.indexOf(stage)],limit:stage==='practice'?Infinity:2});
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
 if(!run.done||run.mistakes>course.limit||!stageAllowed(p,course.id,course.stage))return p;
 const old=p[course.id]?.[course.stage];return {...p,[course.id]:{...p[course.id],[course.stage]:{plays:(old?.plays??0)+1,bestMistakes:Math.min(old?.bestMistakes??Infinity,run.mistakes)}}};
}
