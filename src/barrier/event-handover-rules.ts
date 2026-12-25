/** Shared fictional event-game sequence. Every input is derived from actual
 * animated puzzle state; callers must not use decorative meshes as proof. */
export type EventHandoverState={
 stackDelivered:boolean; fixedRunsComplete:boolean; lastTruckAway:boolean;
 vehicleGateClosed:boolean; primaryParked:boolean; helperParked:boolean;
 plantIdle:boolean; finalPedComplete:boolean; allShowKitReady:boolean;
};
export function eventHandoverStep(s:EventHandoverState){
 if(!s.stackDelivered)return 'deliver-ped-stack';
 if(!s.fixedRunsComplete)return 'fit-ped-runs';
 if(!s.lastTruckAway||!s.vehicleGateClosed)return 'wait-for-rigid';
 if(!s.primaryParked||!s.helperParked||!s.plantIdle)return 'park-plant';
 if(!s.finalPedComplete)return 'fit-final-ped';
 if(!s.allShowKitReady)return 'finish-show-kit';
 return 'open-show';
}
export function eventCanSealCrossings(s:EventHandoverState){
 return s.stackDelivered&&s.fixedRunsComplete&&s.lastTruckAway&&s.vehicleGateClosed&&s.primaryParked&&s.helperParked&&s.plantIdle;
}
export function eventCanOpen(s:EventHandoverState){return eventHandoverStep(s)==='open-show';}
export function eventCanReleasePlant(s:{audienceClear:boolean;cleaningComplete:boolean;pedCrossingsOpen:boolean}){
 return s.audienceClear&&s.cleaningComplete&&s.pedCrossingsOpen;
}
