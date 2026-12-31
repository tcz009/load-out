/** How much of the job one picture is worth. Crew, lorries, waits and whatever the
 * player steers take as long on a slow phone as on a quick one: the job runs on the
 * real time since the last picture, in small steps, so nobody is carried through
 * something solid. The stick is held where it was last seen for every small step.
 * A picture may only catch up so much, and less at the wheel than for the crew:
 * nobody can steer what they do not see. */
export const PICTURE={step:.05,/** a picture slower than this is a hitch, not a slow phone */longest:.75,/** the same with the player in a car or a buggy, or on foot */steering:.25,/** and on anything with forks or a boom: at five pictures a second a pallet at the lorry bed stops 7 cm out at worst, where .25 made it 11 */machine:.15,/** away in another app, or asleep: start again gently */away:2} as const;
/** What the player has in their hands, if anything. */
export type Steering=false|'steering'|'machine';
export function pictureTime(raw:number,steering:Steering=false):number{
 if(!Number.isFinite(raw)||raw<=0)return 0;
 return Math.min(raw>PICTURE.away?PICTURE.step:steering?PICTURE[steering]:PICTURE.longest,raw);
}
/** Runs a picture's worth of the job in small steps and tells how much that was.
 * `steering` is asked again at each step. A step that gives false ends it. */
export function inSteps(raw:number,step:(dt:number)=>boolean|void,steering?:()=>Steering):number{
 const total=pictureTime(raw);let gone=0;
 while(total-gone>1e-6){const now=steering?.(),left=(now?Math.min(total,PICTURE[now]):total)-gone;if(left<=1e-6)break;const d=Math.min(PICTURE.step,left);gone+=d;if(step(d)===false)break;}
 return gone;
}
