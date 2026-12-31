import {describe,expect,it} from 'vitest';
import {CableJob,SLOT_YAW,freshSave,type CableSave} from '../src/cable/cable-job';
import {ENDS,PIECE,PIECES,STACK,slotSpot,wideWay,type EndId} from '../src/cable/cable-plan';
import {WayAhead} from '../src/cable/cable-way';
import {CREW_STEP} from '../src/plant/crew-turn';
import {pedestrianClear} from '../src/render/pedestrian-nav';
/** The second person has a ramp in their arms and the player is in the way of
 * it, standing there or walking into it. Nobody may be left standing for good:
 * the crew wait a moment, and then they go round. */
type P={x:number;z:number};const gap=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const laid=(j:CableJob)=>j.s.pieces.filter(p=>p.at==='laid').length;
/** Steps the job as the screen does at so many pictures a second. */
/** `until`: they let go of the stick after that. */
const play=(j:CableJob,secs:number,fps:number,want:()=>P,stop:()=>boolean=()=>false,until=Infinity)=>{let t=0;for(;t<secs&&!stop();t+=1/fps){const w=t<until?want():{x:0,z:0};for(let left=1/fps;left>1e-4;){const d=Math.min(CREW_STEP,left);j.step(d,{want:w});left-=d;watch(j,d);}asked||=j.events.some(e=>e.cue==='no');j.events=[];}return t;};
/** the crew have asked the player to make room */let asked=false;let near=9;/** the longest the second person has stood stock still with a ramp in their arms */let stood=0,since=0,was={x:0,z:0,h:0};
/** A ramp is never put through the other person, however they get out of one another's way. */
function watch(j:CableJob,dt:number){const w=j.mate.walk;since=j.held('mate')&&Math.hypot(w.x-was.x,w.z-was.z)<.0008&&Math.abs(w.heading-was.h)<.0015?since+dt:0;stood=Math.max(stood,since);was={x:w.x,z:w.z,h:w.heading};for(const [who,o] of [['mate',j.me],['me',j.mate.walk]] as const){const h=j.held(who);if(!h)continue;const c=Math.cos(h.yaw),n=Math.sin(h.yaw),x=o.x-h.x,z=o.z-h.z;near=Math.min(near,Math.hypot(Math.max(0,Math.abs(x*c-z*n)-PIECE.len/2),Math.max(0,Math.abs(x*n+z*c)-PIECE.wide/2))-.2);}}
/** Stood in the way of every ramp that could come next, on its place or on the last steps to it: then the crew can only ask. */
const inTheWay=(j:CableJob)=>{const down=new Set(j.s.pieces.filter(p=>p.at==='laid').map(p=>p.slot)),open=[0,1,2,3].filter(k=>!down.has(k)&&(k===0||k===3||down.has(k-1)||down.has(k+1)));return open.every(k=>{const q=slotSpot(j.s.cx,k);return j.me.x>q.x-.8&&j.me.x<q.x+3.5&&Math.abs(j.me.z-q.z)<PIECE.len/2+.4;});};
const still=()=>({x:0,z:0}),to=(j:CableJob,g:P|null)=>{if(!g)return still();const d=gap(j.me,g)||1;return {x:(g.x-j.me.x)/d,z:(g.z-j.me.z)/d};};
/** The yard with some ramps down, and the cable already out if it went first. */
function yard(start:EndId,down:readonly number[],cable=false,me:P={x:4,z:30}):CableJob{
 const s=freshSave() as CableSave;s.phase='work';s.start=start;s.lid=1;s.trunk={x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6};
 if(cable){const pts=[ENDS[start],...wideWay(start,s.cx),ENDS[start==='foh'?'stage':'foh']],out:P[]=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(1,Math.round(gap(a,b)/.3));for(let k=0;k<n;k++)out.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n});}s.cable='down';s.pts=out;}
 /* From the end of the list: the pallet is taken from the top. */down.forEach((slot,i)=>{const q=slotSpot(s.cx,slot);s.pieces[PIECES-1-i]={at:'laid',x:q.x,z:q.z,yaw:SLOT_YAW,slot,open:1,in:false,shut:false};});s.me=me;return new CableJob(s);}
/** The mate is on the way with one, as far as `at`, and the player where they are put. */
function met(j:CableJob,mate:P,heading:number,slot:number,me:P){play(j,60,60,still,()=>j.mate.job==='carry'&&j.mate.piece>=0);expect(j.mate.job).toBe('carry');play(j,.8,60,still);const w=j.mate.walk;w.stop();w.halt();w.x=mate.x;w.z=mate.z;w.heading=heading;j.mate.slot=slot;const h=w.hands(.62),p=j.s.pieces[j.mate.piece];p.x=h.x;p.z=h.z;p.yaw=heading;j.me.stop();j.me.x=me.x;j.me.z=me.z;return j;}
/** What GitHub's browsers were left with after 800 seconds, on 30 and 31 December. */
const JAMS:[P,P,number][]=[[{x:-2.673,z:22.483},{x:-1.937,z:23.601},-2.855],[{x:-2.533,z:22.32},{x:-1.971,z:23.491},-2.864],[{x:-2.283,z:22.353},{x:-1.941,z:23.588},-2.822],[{x:-2.02,z:22.382},{x:-1.91,z:23.689},-2.838]];
const GOAL={x:STACK.x,z:STACK.z};
const PLAYERS:Record<string,(j:CableJob)=>()=>P>={'stands still':()=>still,'pushes at the pallet':j=>()=>to(j,GOAL),'pushes at the second person':j=>()=>to(j,j.mate.walk),'follows the pointer':j=>{const w=new WayAhead();return ()=>to(j,w.look(j,1/60));},'walks off':()=>()=>({x:1,z:0})};
describe('Cable Crew: nobody is left standing for good with a ramp',()=>{
 for(const [k,play1] of Object.entries(PLAYERS))for(const fps of [60,12,4])it('the four jams from GitHub, the player '+k+', '+fps+' pictures a second',()=>{
  for(const slot of [0,1,2])for(const [me,mate,h] of JAMS){const j=met(yard('stage',[3]),mate,h,slot,me),had=laid(j);near=9;const t=play(j,40,fps,play1(j),()=>laid(j)>had,k==='pushes at the second person'?12:99);expect(t,k+' at '+me.x+', '+me.z+', going to place '+slot).toBeLessThan(k==='pushes at the second person'?30:18);expect(near).toBeGreaterThan(.1);}
 },60000);
 for(const [k,play1] of Object.entries(PLAYERS))it('both at the pallet for the last ramp, the player '+k,()=>{
  const j=yard('stage',[0,1,2]);j.s.pieces[2].mate=true;j.me.stop();j.me.x=-.6;j.me.z=25.06;j.me.heading=3.142;Object.assign(j.mate.walk,{x:-.145,z:25.032,heading:-1.45});near=9;
  /* The player presses the button whenever it is there, but for the one who only stands: then the second person has it. */
  let since=0;const t=play(j,40,60,play1(j),()=>{since+=1/60;if(k!=='stands still'&&since>1&&j.ready()?.act==='ramp'){since=0;j.press();}return laid(j)===4||j.mode==='carry';},k==='pushes at the second person'?10:99);expect(t,JSON.stringify([j.me.x,j.me.z,j.mate.walk.x,j.mate.walk.z,j.mate.job])).toBeLessThan(k==='stands still'?12:25);expect(near).toBeGreaterThan(.1);
 });
 for(const start of ['stage','foh'] as const)for(const cable of [false,true])it('the player stands anywhere round the way and the places, from '+start+', '+(cable?'cable':'ramps')+' first',()=>{
  const bad:string[]=[];let n=0,inWay=0,most=0,longest=0;near=9;
  for(const down of [[],[3],[0],[0,1]])for(let x=-5.6;x<=.61;x+=.62)for(let z=17.6;z<=26.3;z+=.62)for(const late of [0,1.5]){
   const j=yard(start,down,cable);play(j,60,30,still,()=>j.mate.piece>=0);if(j.mate.piece<0){bad.push('nobody fetches');continue;}play(j,late,30,still);const p={x,z};if(!pedestrianClear(p,j.around('me'))||gap(p,j.mate.walk)<1.5)continue;
   j.me.stop();j.me.x=x;j.me.z=z;stood=since=0;asked=false;const had=laid(j),t=play(j,45,30,still,()=>laid(j)>had);n++;if(!inTheWay(j)||t<45)longest=Math.max(longest,stood);const blocked=inTheWay(j);if(t<45)most=Math.max(most,t);else if(blocked){inWay++;expect(asked).toBe(true);/* And a few steps away from the ramp is all it takes. */if(play(j,25,30,()=>{const side=x<j.mate.walk.x?-1:1;return {x:Math.abs(j.me.x-x)<3?side:0,z:0};},()=>laid(j)>had)>=25)bad.push('moved off and still nothing '+x.toFixed(2)+' '+z.toFixed(2));}if(t>24&&!blocked)bad.push([start,down.join('')||'none',late,x.toFixed(2),z.toFixed(2),'mate',j.mate.walk.x.toFixed(2),j.mate.walk.z.toFixed(2),'place',j.mate.slot].join(' '));}
  console.log(start,cable?'cable first':'ramps first',n,'places, longest until the ramp is down',most.toFixed(1),'s, left standing',bad.length,'stood in the way of all of them',inWay,'longest wait',longest.toFixed(1),'nearest',near.toFixed(2));/* Setting one down counts as standing, and takes 1.17 s now, 0.05 more than it did. */expect(longest).toBeLessThan(2.65);expect(bad).toEqual([]);expect(near).toBeGreaterThan(.1);
 },600000);
 it('the player stands anywhere round the pallet before the second person has one, hands free or with a ramp',()=>{
  const bad:string[]=[];let n=0,over=0;near=9;
  for(const held of [false,true])for(const down of [[],[3],[0,1],[0,1,2]])for(let x=-2.6;x<=1.41;x+=.4)for(let z=22.3;z<=26.4;z+=.4){
   if(held&&down.length>2)continue;const j=yard('stage',down),p={x,z};if(!pedestrianClear(p,j.around('me')))continue;
   if(held){/* One off the pallet for them, and into their arms. */j.me.x=x;j.me.z=z;(j as unknown as {raise(i:number):void}).raise(j.s.pieces.indexOf(j.source()!));play(j,1.2,30,still);}else{j.me.x=x;j.me.z=z;}
   if(gap(j.me,j.mate.walk)<1.5)continue;asked=false;const had=laid(j),t=play(j,60,30,still,()=>laid(j)>had);n++;
   /* Stood on the last place, or with their own ramp over the pallet or across the only gap: then the crew have asked, and a walk with the pointer is all it takes. */
   if(t>=60&&asked){over++;let u=0;const way=new WayAhead();if(play(j,60,30,()=>to(j,way.look(j,1/30)),()=>{if((u+=1/30)>1&&j.ready()?.act==='put'){u=0;j.press();}return laid(j)>had;})<60)continue;}
   if(t>=60)bad.push([held?'ramp':'free',down.join('')||'none',x.toFixed(1),z.toFixed(1),'mate',j.mate.walk.x.toFixed(2),j.mate.walk.z.toFixed(2),j.mate.job,j.mate.slot].join(' '));}
  console.log('round the pallet',n,'places, left standing',bad.length,'right in the way',over,'nearest',near.toFixed(2));expect(bad).toEqual([]);expect(over).toBeLessThan(40);expect(near).toBeGreaterThan(.1);
 },600000);
});
