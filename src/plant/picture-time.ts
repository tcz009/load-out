/** How much of the job one picture is worth. Crew, lorries and waits take as long
 * on a slow phone as on a quick one: the job runs on the real time since the last
 * picture, in small steps so nobody is carried through something solid. While the
 * player steers, a slow picture still counts for one small step, as it always has:
 * nobody can steer what they do not see. */
export const PICTURE={step:.05,/** a picture slower than this is a hitch, not a slow phone */longest:.75,/** away in another app: start again gently */away:2} as const;
export function pictureTime(raw:number,steering=false):number{
 if(!Number.isFinite(raw)||raw<=0)return 0;
 return Math.min(raw>PICTURE.away||steering?PICTURE.step:PICTURE.longest,raw);
}
/** Runs a picture's worth of the job in small steps and tells how much that was.
 * `steering` is asked again at each step. A step that gives false ends it. */
export function inSteps(raw:number,step:(dt:number)=>boolean|void,steering?:()=>boolean):number{
 const total=pictureTime(raw);let gone=0;
 while(total-gone>1e-6){if(steering?.()&&gone>=PICTURE.step-1e-6)break;const d=Math.min(PICTURE.step,total-gone);gone+=d;if(step(d)===false)break;}
 return gone;
}
