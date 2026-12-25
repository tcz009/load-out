import {CONTRACTS,readProgress as readCrewProgress,unlocked as contractUnlocked,type Progress as CrewProgress,type TrackContract} from '../crew-contracts/contracts';
import {TICKETS,readPlantProgress,normaliseProgress,type Progress as PlantProgress,type Stage,type TicketId} from '../plant/training';

export const CONTRACT_REWARDS=[100,175,250] as const;
export const TICKET_REWARDS={practice:0,assessment:150,contract:250} as const;
export const MAX_CAREER_AWARD=CONTRACTS.reduce((sum,c)=>sum+CONTRACT_REWARDS[c.level],0)+TICKETS.length*(TICKET_REWARDS.assessment+TICKET_REWARDS.contract);
export type CareerAward={id:string;category:'crew'|'plant';label:string;credits:number};
export function contractAward(c:TrackContract){return CONTRACT_REWARDS[c.level];}
export function ticketAward(stage:Stage){return TICKET_REWARDS[stage];}
/** Permanent first-clear awards are projections of existing completion
 * records, not a second mutable balance. Replays only improve game records. */
export function careerAwards(crew: CrewProgress,plant: PlantProgress):CareerAward[]{
 const verified:CrewProgress={},awards:CareerAward[]=[];
 for(const c of CONTRACTS){
  const r=crew[c.id];
  if(!r||!contractUnlocked(c,verified)||!Number.isInteger(r.score)||r.score<1||r.score>3||!Number.isInteger(r.attempts)||r.attempts<1||r.attempts>1_000_000||!Number.isInteger(r.bestMoves)||r.bestMoves<1||r.bestMoves>1_000_000)continue;
  verified[c.id]=r;awards.push({id:'crew:'+c.id,category:'crew',label:c.track+' · '+c.title,credits:contractAward(c)});
 }
 const normalized=normaliseProgress(plant);
 for(const t of TICKETS)for(const stage of ['assessment','contract'] as const){
  if(!normalized[t.id]?.[stage])continue;
  awards.push({id:'plant:'+t.id+':'+stage,category:'plant',label:t.name+' · '+(stage==='assessment'?'Game ticket':'Advanced shift'),credits:ticketAward(stage)});
 }
 return awards;
}
export const careerAwardCredits=(awards:readonly CareerAward[])=>awards.reduce((n,a)=>n+a.credits,0);
export function readCareerAwards(storage:Pick<Storage,'getItem'>=localStorage){
 return careerAwards(readCrewProgress(storage),readPlantProgress(storage));
}
export function earnedContract(awards:readonly CareerAward[],id:string){return awards.some(a=>a.id==='crew:'+id);}
export function earnedTicket(awards:readonly CareerAward[],id:TicketId,stage:Stage){return awards.some(a=>a.id==='plant:'+id+':'+stage);}
