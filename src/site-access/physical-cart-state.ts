/** Fictional 3D utility-cart challenge, not actual operating or manual-handling guidance.
 * Full model bounds and driver/space proofs in the isolated acceptance handoff. */
import {at,penetration,wrapAngle} from '../plant/forklift-motion';
import {proportionalDriveSpeed} from '../forklift/drive-input';
import {CRATES,HANDOFF,parked,tableSolid,waitPose,validStock,type Pose,type Stock,type CrateId} from './site-access-handoff';
export const WORK={depot:{x:0,z:-13,heading:0},signs:{x:8,z:12,heading:0},clamps:{x:-8,z:12,heading:0}} as const;
export type WorkId=keyof typeof WORK;
export type CartPose=Pose&{speed:number;steer:number;roll:number};
export type Input={throttle:number;steer:number;creep?:boolean};
export type CartSolid={id:string;x:number;z:number;hx:number;hz:number;yaw:number};
export const CART={wheelbase:1.82,rear:-.91,halfX:.915,halfZ:1.648,centerZ:-.048,axleRadius:.33,ground:.01155} as const;
export const APRON={halfX:15,minZ:-19,maxZ:19} as const;
export const OBSTACLE:CartSolid={id:'blocked kit compound',x:0,z:2,hx:1.6,hz:2,yaw:0};
export const SOLIDS:readonly CartSolid[]=[OBSTACLE,...Object.entries(WORK).flatMap(([id,w])=>{const t=tableSolid(w),p=waitPose(w);return [{...t,id:id+' stock table',hx:.45},{id:id+' waiting crew',x:p.x,z:p.z,hx:.35,hz:.35,yaw:0}];})];
export const freshCart=():CartPose=>({...WORK.depot,speed:0,steer:0,roll:0});
export const freshStock=():Stock=>({signs:'depot',clamps:'depot'});
export const stockOnBed=(s:Stock)=>CRATES.find(id=>s[id]==='bed')??null;
export const siteCount=(s:Stock)=>CRATES.filter(id=>s[id]==='site').length;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b));
export function cartContact(p:Pose,solids=SOLIDS):string|null{
 const a={...at(p,0,CART.centerZ),hx:CART.halfX,hz:CART.halfZ,yaw:p.heading};
 const hx=Math.abs(Math.cos(a.yaw))*a.hx+Math.abs(Math.sin(a.yaw))*a.hz,hz=Math.abs(Math.sin(a.yaw))*a.hx+Math.abs(Math.cos(a.yaw))*a.hz;
 if(Math.abs(a.x)+hx>APRON.halfX||a.z-hz<APRON.minZ||a.z+hz>APRON.maxZ)return 'yard boundary';
 return solids.find(s=>penetration(a,s)>0)?.id??null;
}
/** Front-steered wheels on the measured 1.82m virtual wheelbase. Fixed small integration
 * slices keep body and loaded bed swept through the same conservative footprint. */
export class CartDrive{
 pose:CartPose;blocked:string|null=null;distance=0;
 constructor(p=freshCart()){this.pose={...p};}
 stop(){this.pose.speed=0;this.pose.steer=0;}
 step(u:Input,elapsed:number){let travel=0;this.blocked=null;let left=finite(elapsed)?clamp(elapsed,0,.05):0;
 const throttle=finite(u.throttle)?clamp(u.throttle,-1,1):0,steer=finite(u.steer)?clamp(u.steer,-1,1):0;
 while(left>1e-8){const dt=Math.min(1/120,left),p=this.pose;left-=dt;
  const s=p.steer+(steer-p.steer)*Math.min(1,dt*7);
  const speed=proportionalDriveSpeed(p.speed,throttle,dt,1.8,4,u.creep?1:3.3,u.creep?.8:2,!!u.creep);
  const rear=at(p,0,CART.rear),dyaw=speed*dt/CART.wheelbase*Math.tan(s*.57),mid=p.heading+dyaw/2,heading=wrapAngle(p.heading+dyaw);
  const r={x:rear.x+Math.sin(mid)*speed*dt,z:rear.z+Math.cos(mid)*speed*dt,heading};
  const q={...at(r,0,-CART.rear),heading,speed,steer:s,roll:p.roll+speed*dt/CART.axleRadius};
  const contact=cartContact(q);if(contact){this.pose={...p,speed:0,steer:s};this.blocked=contact;break;}
  travel+=Math.hypot(q.x-p.x,q.z-p.z);this.pose=q;
 }
 this.distance+=travel;return travel;
 }
}
export type Snapshot={version:1;cart:CartPose;stock:Stock;distance:number;mistakes:number;complete:boolean};
export const SAVE_KEY='loadout.site-access.physical.delivery.v1';
export function validSnapshot(v:unknown):v is Snapshot{
 if(!v||typeof v!=='object')return false;
 const s=v as Snapshot,p=s.cart;
 return s.version===1&&!!p&&['x','z','heading','speed','steer','roll'].every(k=>finite(p[k as keyof CartPose]))&&Math.abs(p.heading)<=Math.PI&&p.speed===0&&Math.abs(p.steer)<=1&&Math.abs(p.roll)<1e8&&!cartContact(p)&&validStock(s.stock)&&!CRATES.some(id=>s.stock[id]==='crew')&&finite(s.distance)&&s.distance>=Math.max(0,siteCount(s.stock)*48-24)&&s.distance<1e7&&Number.isInteger(s.mistakes)&&s.mistakes>=0&&s.mistakes<1e5&&typeof s.complete==='boolean'&&(!s.complete||terminal(s.stock,p)&&s.distance>=96);
}
export function readPhysicalSave(storage:Pick<Storage,'getItem'>=localStorage):Snapshot|null{try{const raw=JSON.parse(storage.getItem(SAVE_KEY)||'null');return validSnapshot(raw)?raw:null;}catch{return null;}}
export function writePhysicalSave(s:Snapshot,storage:Pick<Storage,'setItem'>=localStorage){if(!validSnapshot(s))return false;try{storage.setItem(SAVE_KEY,JSON.stringify(s));return true;}catch{return false;}}
export const terminal=(stock:Stock,p:CartPose)=>siteCount(stock)===CRATES.length&&!stockOnBed(stock)&&parked(p,WORK.depot);
export const resultStars=(mistakes:number)=>mistakes===0?3:mistakes<=3?2:1;
export type Transfer={kind:'load'|'unload';id:CrateId;work:WorkId};
export function transferAllowed(stock:Stock,p:CartPose,t:Transfer):string|null{
 if(!CRATES.includes(t.id)||!WORK[t.work])return 'Unknown game cargo or bay.';
 if(!parked(p,WORK[t.work]))return 'Stop fully inside the marked game bay, facing the arrow.';
 if(t.kind==='load'){if(t.work!=='depot')return 'Collect kit at the depot.';if(stockOnBed(stock))return 'One crate fits the cart.';if(stock[t.id]!=='depot')return 'That crate is no longer at the depot.';}
 else if(t.kind==='unload'){if(stockOnBed(stock)!==t.id)return 'That crate is not on this cart.';if(t.work!==t.id)return 'Wrong bay. Match the crate label to its destination.';}
 else return 'Unknown transfer.';
 return null;
}
