export type SpotRoutine=0|1|2|3;
export const SPOT_ROUTINES=['Main Stage','Slow Ballad','Duet Handoff','Festival Finale'] as const;
export type SpotRecord={tracking:number;intensity:number};
const KEY='loadout.followspot.routines.v1';
export function readSpotProgress(storage:Pick<Storage,'getItem'>=localStorage):Partial<Record<SpotRoutine,SpotRecord>>{try{const raw=JSON.parse(storage.getItem(KEY)||'{}'),out:Partial<Record<SpotRoutine,SpotRecord>>={};for(const n of [0,1,2,3] as const){const r=raw?.[n];if(Number.isInteger(r?.tracking)&&r.tracking>=60&&r.tracking<=100&&Number.isInteger(r?.intensity)&&r.intensity>=60&&r.intensity<=100)out[n]=r;}return out;}catch{return {};}}
export function spotUnlocked(n:SpotRoutine,progress:Partial<Record<SpotRoutine,SpotRecord>>){return n===0||!!progress[(n-1) as SpotRoutine];}
export function recordSpot(n:SpotRoutine,tracking:number,intensity:number,storage:Pick<Storage,'getItem'|'setItem'>=localStorage){const progress=readSpotProgress(storage);if(!spotUnlocked(n,progress)||!Number.isInteger(tracking)||!Number.isInteger(intensity)||tracking<60||intensity<60||tracking>100||intensity>100)return progress;const old=progress[n];if(!old||tracking+intensity>old.tracking+old.intensity)progress[n]={tracking,intensity};try{storage.setItem(KEY,JSON.stringify(progress));}catch{/* optional */}return progress;}
export type SpotPoint=[number,number,number];
const normal:SpotPoint[]=[[0,-6.4,3.2],[9.11,-6.4,3.2],[15.5,-.15,3.7],[23,4.7,2.7],[31,-2.8,3.8],[36,8.2,3.0]];
const ballad:SpotPoint[]=[[0,-2.5,3.3],[9.11,-2.5,3.3],[17,-1.5,3.7],[26,2.2,3.4],[32,1.6,3.6],[36,3.5,3.0]];
const duetGold:SpotPoint[]=[[0,-5.2,3.2],[9.11,-5.2,3.2],[15.5,-1.2,3.7],[22,-3.2,3.2],[32,-1.1,3.6],[36,-6.1,3.0]];
const duetBlue:SpotPoint[]=[[0,5.3,3.2],[9.11,5.3,3.2],[15.5,3.2,3.7],[22,1.2,3.5],[30,4.5,3.8],[36,6.1,3.0]];
const finale:SpotPoint[]=[[0,-6.1,3.3],[9.11,-6.1,3.3],[13,4.7,3.4],[17,-3.0,2.7],[21,5.7,4.1],[25,-5.6,2.9],[29,3.2,3.6],[32,-2.8,3.7],[36,8.2,3.0]];
export function spotPath(routine:SpotRoutine,secondary=false):readonly SpotPoint[]{return routine===1?ballad:routine===2?secondary?duetBlue:duetGold:routine===3?finale:normal;}
export function secondaryTarget(routine:SpotRoutine,t:number){return routine===2&&t>=20&&t<29;}
export function spotDesired(routine:SpotRoutine,t:number){if(t<9.11||t>=33.95)return 0;if(routine===3&&t>=19&&t<22)return 0;if(routine===1)return t<15.5?.5:t<32?.73:Math.max(0,.73*(1-(t-32)/1.95));return t<15.5?.5:t<32?.92:Math.max(0,.92*(1-(t-32)/1.95));}
