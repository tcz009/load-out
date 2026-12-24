import type {LogisticsPhase} from '../barrier/logistics-plan';
import {activeFault,repairStatus,type TourState} from '../touring/tour-day';

const prefix='gaffer.v3.ops.';
export function barrierOperationsCue(id:string,phase:LogisticsPhase):string|null {
 const shield=id==='shield-stillage';
 const event:Partial<Record<LogisticsPhase,string>>={
   delivery:shield?'shield.brief':'mojo.brief',
   pair:shield?'shield.delivery':'mojo.delivery',
   build:'mojo.bolts',
   collect:'mojo.empty',
   inspect:shield?'shield.handover':'mojo.handover',
   'strike-delivery':shield?'shield.strike':'mojo.strike',
 };
 return event[phase]?prefix+event[phase]:null;
}
export function tourOperationsCue(s:TourState):string|null {
 if(s.phase==='minor-pack')return prefix+'festival.changeover';
 if(s.phase==='complete')return prefix+'festival.dispatch';
 const fault=activeFault(s);
 if(fault&&repairStatus(s)==='reported')return prefix+(fault.id==='speaker'?'festival.speaker':'festival.power');
 return null;
}
