/** How much of the job one picture is worth. Crew, lorries, waits and whatever the
 * player steers take as long on a slow phone as on a quick one: the job runs on the
 * real time since the last picture, in small steps, so nobody is carried through
 * something solid. The stick is held where it was last seen for every small step.
 * A picture may only catch up so much, and less at the wheel than for the crew:
 * nobody can steer what they do not see. */
export const PICTURE={step:.05,/** a picture slower than this is a hitch, not a slow phone */longest:.75,/** the same with the player steering: four pictures a second */steering:.25,/** away in another app, or asleep: start again gently */away:2} as const;
export function pictureTime(raw:number,steering=false):number{
 if(!Number.isFinite(raw)||raw<=0)return 0;
 return Math.min(raw>PICTURE.away?PICTURE.step:steering?PICTURE.steering:PICTURE.longest,raw);
}
/** Runs a picture's worth of the job in small steps and tells how much that was.
 * `steering` is asked again at each step. A step that gives false ends it. */
export function inSteps(raw:number,step:(dt:number)=>boolean|void,steering?:()=>boolean):number{
 const total=pictureTime(raw);let gone=0;
 while(total-gone>1e-6){const left=(steering?.()?Math.min(total,PICTURE.steering):total)-gone;if(left<=1e-6)break;const d=Math.min(PICTURE.step,left);gone+=d;if(step(d)===false)break;}
 return gone;
}
