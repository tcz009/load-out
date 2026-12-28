import type {ManagerJob} from './manager';
import type {Person} from './simulation';
export type BroomPoint=readonly [number,number,number];
export type BroomPose={sweeping:boolean;head:BroomPoint;top:BroomPoint;mainHand:BroomPoint;otherHand:BroomPoint;headYaw:number};
export const isCleaner=(p:Person)=>p.role==='Cleaning lead'||p.role==='Cleaning attendant';
/** Local-space visual pose. The brush glides across the virtual ground; hands
 * follow the actual handle so the broom isn't a loose prop. No physics. */
export function cleaningBroomPose(p:Person,job:ManagerJob|undefined,time:number,reduced=false):BroomPose{
 const patrolSweep=!job&&p.path.length===0&&p.dwell>0&&p.task==='Checking litter round';
 const sweeping=p.clean?p.clean.kind==='sweep'&&!p.path.length&&p.dwell>0:(!!job&&job.status==='on-site'&&job.role==='Cleaning lead')||patrolSweep;
 const sweep=reduced?0:Math.sin(time*5.5),walking=!reduced&&p.path.length>0?Math.sin(time*8):0;
 const head:BroomPoint=sweeping?[.33+sweep*.28,.125,.58+.06*(1-Math.abs(sweep))]:[.39,.24+walking*.018,.14+walking*.035];
 const top:BroomPoint=sweeping?[.08+sweep*.07,1.28,.16]:[.39,1.36,.10];
 const grip=(ratio:number):BroomPoint=>[head[0]+(top[0]-head[0])*ratio,head[1]+(top[1]-head[1])*ratio,head[2]+(top[2]-head[2])*ratio];
 return {sweeping,head,top,mainHand:grip(sweeping?.72:.68),otherHand:grip(.96),headYaw:sweeping?sweep*.28:0};
}
