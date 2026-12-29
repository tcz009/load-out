import './crew-bar.css';
/** The same three buttons in every job: the crew do the next move, the crew do
 * the whole job, and how fast they go. The speed only ever counts while the crew
 * have it: with the player's hands on something the job runs at normal speed. */
export const CREW_SPEEDS=[1,2,3,4] as const;
export type CrewSpeed=typeof CREW_SPEEDS[number];
const KEY='loadout.crew-speed.v1';
export function crewSpeed():CrewSpeed{try{const n=Number(localStorage.getItem(KEY));return CREW_SPEEDS.find(s=>s===n)??1;}catch{return 1;}}
export function nextCrewSpeed():CrewSpeed{const n=CREW_SPEEDS[(CREW_SPEEDS.indexOf(crewSpeed())+1)%CREW_SPEEDS.length];try{localStorage.setItem(KEY,String(n));}catch{/* this visit only */}return n;}
/** `moving`: the crew are on one move now. `whole`: they have the whole job. */
export type CrewBar={moving:boolean;whole:boolean;ready:boolean;attr?:string};
export function crewBar({moving,whole,ready,attr='data-rv'}:CrewBar):string{
 const off=ready?'':' disabled',speed=crewSpeed();
 return '<div class="crew-bar" role="group" aria-label="Crew"><button type="button" '+attr+'="crew-next"'+(moving||whole?' disabled':off)+'><b>'+(moving&&!whole?'On it':'Next move')+'</b><small>crew does one</small></button>'
  +'<button type="button" '+attr+'="crew-whole" aria-pressed="'+whole+'"'+off+'><b>'+(whole?'I’ll do it':'Whole job')+'</b><small>'+(whole?'take over':'crew does it all')+'</small></button>'
  +'<button type="button" '+attr+'="crew-speed" aria-label="Crew speed '+speed+' times"'+off+'><b>'+speed+'×</b><small>crew speed</small></button></div>';
}
