import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableJob,freshSave,type CableSave} from '../src/cable/cable-job';
import {ENDS,TRUNK,TRUNK_BODY,siteSolids} from '../src/cable/cable-plan';
import {WayAhead,comeRound,goalOf,otherGoal} from '../src/cable/cable-way';
import {walkable} from '../src/changeover/stage-walk';
import {pusherSpot} from '../src/changeover/riser-motion';
import {overlaps,wrapAngle} from '../src/plant/forklift-motion';
import {pedestrianClear,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
/** Somebody who does nothing but walk at the yellow pointer. */
const DT=1/60;type Pt={x:number;z:number};const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
type Hands='touch'|'keys';
const place=(j:CableJob,p:Pt)=>{j.me.stop();j.me.x=p.x;j.me.z=p.z;return j;};
/** The job as it is when `at` first comes true, with the crew having done everything up to there. */
const reach=(at:(j:CableJob)=>boolean,end:'stage'|'foh'='stage')=>{const j=new CableJob((end==='stage'?/* The crew park it there themselves. */{...freshSave(),phase:'push'}:{...freshSave(),phase:'work',start:end,trunk:{...ENDS[end],heading:-2.6},lid:1}) as CableSave),a=new CableAssist();for(let t=0;t<300&&!at(j);t+=DT){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];}expect(at(j)).toBe(true);return structuredClone(j.s);};
/** Walks at the pointer until the button for it comes up. `straight` is the old pointer, that always lay on the thing itself. */
const follow=(j:CableJob,hands:Hands,verb:RegExp,straight=false,other=false)=>{
 const way=new WayAhead();let yaw=0,t=0,still=0,most=0,swaps=0,walked=0,first=0,was:Pt|null=null,lead=other?way.look(j,0,otherGoal(j)):way.look(j,0);const start=lead?.left??0,seen:(Pt&{t:number})[]=[];if(lead)yaw=Math.atan2(lead.x-j.me.x,lead.z-j.me.z);
 for(;t<120;t+=DT){
  const r=j.ready();if(r&&verb.test(r.verb))return {ok:true,t,most,swaps,walked,start,plans:way.plans,at:{x:j.me.x,z:j.me.z}};
  lead=other?way.look(j,DT,otherGoal(j)):way.look(j,DT);const g=straight?goalOf(j):lead;if(!g)break;if(!first++)was={x:g.x,z:g.z};
  if(gap(was!,g)>.6){/* Back to where it was not three seconds ago. */if(seen.some(o=>t-o.t<3&&gap(o,g)<.6))swaps++;seen.push({...was!,t});}was={x:g.x,z:g.z};
  const to=Math.atan2(g.x-j.me.x,g.z-j.me.z);yaw=comeRound(yaw,to,2.2,DT);/* Keys: only ever straight on, through the camera, which comes round by itself. */const a=hands==='keys'?yaw:to,b={x:j.me.x,z:j.me.z};
  j.step(DT,{want:{x:Math.sin(a),z:Math.cos(a)}} as never);j.events=[];const d=gap(b,j.me);walked+=d;still=d<.0015?still+DT:0;most=Math.max(most,still);if(most>4)break;}
 return {ok:false,t,most,swaps,walked,start,plans:way.plans,at:{x:j.me.x,z:j.me.z}};
};
const FOH:readonly [number,number,number][]=[[-1.409,1.266,-2.562],[-1.6,1.16,-2.5],[-.9,2.2,-2.6],[-1.2,2.6,-3],[-1.2,1.6,3.1]];
/** Spots all over the site that a person can stand in and get out of; always the same ones. */
const spots=(n:number,j:CableJob,room=.3)=>{const out:Pt[]=[];let r=11;const rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648,w=j.around('me');while(out.length<n){const p={x:-10+rnd()*18.6,z:-2.8+rnd()*36};if(pedestrianClear(p,w,room))out.push(p);}return out;};
const say=(name:string,l:ReturnType<typeof follow>[])=>console.log(name+': '+l.filter(o=>o.ok).length+' of '+l.length+' arrive; longest stop '+Math.max(...l.map(o=>o.most)).toFixed(2)+' s; pointer to and fro '+l.reduce((a,o)=>a+o.swaps,0)+' times; walked '+(l.reduce((a,o)=>a+o.walked,0)/l.reduce((a,o)=>a+o.start,0)).toFixed(2)+' of the distance shown; planned '+Math.max(...l.map(o=>o.plans/Math.max(.25,o.t))).toFixed(1)+' times a second at most');
const good=(l:ReturnType<typeof follow>[])=>{for(const o of l){expect(o.ok,JSON.stringify(o)).toBe(true);expect(o.most,JSON.stringify(o)).toBeLessThanOrEqual(1);expect(o.swaps,JSON.stringify(o)).toBe(0);expect(o.plans/Math.max(1,o.t),JSON.stringify(o)).toBeLessThan(6);}};
const parked=(t:readonly [number,number,number])=>{const s=freshSave() as CableSave;Object.assign(s,{phase:'work',start:'foh',lid:1,trunk:{x:t[0],z:t[1],heading:t[2]}});const j=new CableJob(s),b=pusherSpot({x:t[0],z:t[1],heading:t[2]},TRUNK_BODY);return place(j,b);};
describe('Cable Crew: the yellow pointer leads along a way that can be walked',()=>{
 for(const hands of ['touch','keys'] as const){
  it('to the ramps from where the trunk is left at front of house, by '+hands,()=>{const l=FOH.map(t=>follow(parked(t),hands,/PICK/));say('ramps from front of house, '+hands,l);good(l);},60000);
  it('to the ramps from anywhere else, by '+hands,()=>{const l=(['stage','foh'] as const).flatMap(e=>{const s={...freshSave(),phase:'work',start:e,trunk:{...ENDS[e],heading:0},lid:1} as CableSave;return spots(20,new CableJob(s)).map(p=>follow(place(new CableJob(structuredClone(s)),p),hands,/PICK/));});say('ramps from 40 places, '+hands,l);good(l);},120000);
  it('with a ramp in the arms, by '+hands,()=>{const s=reach(j=>j.mode==='walk'&&j.s.pieces.some(p=>p.at==='laid')&&!!j.source()&&j.mate.piece<0);const l=spots(20,new CableJob(structuredClone(s)),.7).map(p=>{const j=place(new CableJob(structuredClone(s)),p),k=j as unknown as {raise(i:number):void};k.raise(j.s.pieces.indexOf(j.source()!));return follow(j,hands,/PUT/);});say('with a ramp, 20 places, '+hands,l);good(l);},120000);
  for(const e of ['stage','foh'] as const)it('to the cable end at '+e+', by '+hands,()=>{const s=reach(j=>j.mode==='walk'&&!j.unlaid&&j.s.cable==='trunk'&&j.mate.piece<0,e);const l=spots(20,new CableJob(structuredClone(s))).map(p=>follow(place(new CableJob(structuredClone(s)),p),hands,/TAKE/));say('cable end at '+e+', 20 places, '+hands,l);good(l);},120000);
  for(const e of ['stage','foh'] as const)it('to the cable end before any ramps, at '+e+', by '+hands,()=>{const s=reach(j=>j.mode==='walk'&&j.s.start===e&&!!j.source(),e);const l=spots(20,new CableJob(structuredClone(s))).map(p=>follow(place(new CableJob(structuredClone(s)),p),hands,/TAKE/,false,true));say('cable end first at '+e+', 20 places, '+hands,l);good(l);},120000);
  it('to the ramp the cable goes into, by '+hands,()=>{const s=reach(j=>j.mode==='walk'&&!j.unlaid&&j.s.cable==='down'&&j.s.pieces.every(p=>p.open>.95));const l=spots(20,new CableJob(structuredClone(s))).map(p=>follow(place(new CableJob(structuredClone(s)),p),hands,/LIFT|PRESS/));say('cable in, 20 places, '+hands,l);good(l);},120000);
 }
 for(const e of ['stage','foh'] as const)it('with the cable end over the shoulder, from '+e+', and it catches on nothing',()=>{const s=reach(j=>j.mode==='walk'&&!j.unlaid&&j.s.cable==='trunk'&&j.ready()?.act==='end',e),j=place(new CableJob(structuredClone(s)),s.me??ENDS[e]);j.press();expect(j.mode).toBe('pull');const o=follow(j,'touch',/LAY/);say('pulling from '+e,[o]);console.log('snags',j.s.snags);expect(o.ok,JSON.stringify(o)).toBe(true);expect(o.most).toBeLessThanOrEqual(1);expect(j.s.snags).toBe(0);},60000);
 it('wheeling the trunk: straight at the pointer never runs it into anything',()=>{
  const solids=siteSolids(),free=(p:Pt&{heading:number})=>!solids.some(o=>overlaps({...p,yaw:p.heading,hx:TRUNK.hx+.1,hz:TRUNK.hz+.1},{...o,yaw:o.yaw??0}));let r=5;const rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648,from:(Pt&{heading:number})[]=[{x:TRUNK.x,z:TRUNK.z,heading:TRUNK.heading}];while(from.length<13){const p={x:-9+rnd()*16,z:3+rnd()*28,heading:rnd()*6};if(free(p)&&pedestrianClear({x:p.x-Math.sin(p.heading)*1.1,z:p.z-Math.cos(p.heading)*1.1},walkable(solids),.4)&&pedestrianClear(p,walkable(solids),1.3))from.push(p);}
  const l=from.map(p=>{const j=new CableJob({...freshSave(),phase:'push',trunk:p} as CableSave),way=new WayAhead();let t=0,bumps=0,still=0,most=0;for(;t<90&&!j.atEnd();t+=DT){const g=way.look(j,DT)!,off=wrapAngle(Math.atan2(g.x-j.pose.x,g.z-j.pose.z)-j.pose.heading),b={x:j.pose.x,z:j.pose.z};j.step(DT,{want:{x:0,z:0},push:{throttle:Math.abs(off)<.7?.95:.1,steer:-Math.max(-1,Math.min(1,off*1.8)),side:0}} as never);bumps+=j.events.filter(e=>e.cue==='bump').length;j.events=[];still=j.grip&&gap(b,j.pose)<.0008&&Math.abs(off)<.3?still+DT:0;most=Math.max(most,still);}return {t,bumps,most,end:j.atEnd(),from:p,at:{...j.pose}};});
  console.log('trunk: '+l.filter(o=>o.end).length+' of '+l.length+' arrive, '+l.reduce((a,o)=>a+o.bumps,0)+' bumps, longest stop '+Math.max(...l.map(o=>o.most)).toFixed(2)+' s');for(const o of l){expect(o.end,JSON.stringify(o)).toBeTruthy();expect(o.most,JSON.stringify(o)).toBeLessThanOrEqual(1);expect(o.bumps,JSON.stringify(o)).toBe(0);}},120000);
 for(const hands of ['touch','keys'] as const)it('from the opening, with the forklift still about, by '+hands,()=>{
  const j=new CableJob({...freshSave(),phase:'push'},true),way=new WayAhead();let t=0;for(;t<60&&!(j.atEnd()&&j.ready());t+=DT){const g=way.look(j,DT)!,off=wrapAngle(Math.atan2(g.x-j.pose.x,g.z-j.pose.z)-j.pose.heading),stop=!!j.atEnd();j.step(DT,{want:{x:0,z:0},push:{throttle:stop?0:Math.abs(off)<.7?.95:.1,steer:stop?0:-Math.max(-1,Math.min(1,off*1.8)),side:0}} as never);j.events=[];}
  expect(j.ready()?.act).toBe('park');j.press();const o=follow(j,hands,/PICK/);console.log('opening, '+hands+': parked after '+t.toFixed(1)+' s, forklift '+(j.drop?'still there':'gone'));say('then to the ramps, '+hands,[o]);good([o]);},60000);
 it('takes next to no time to work out',()=>{const l=spots(40,parked(FOH[0])).map(p=>{const j=place(parked(FOH[0]),p),way=new WayAhead(),t=performance.now();way.look(j,0);return performance.now()-t;}).sort((a,b)=>a-b);console.log('one plan: '+l[20].toFixed(2)+' ms in the middle, '+l[38].toFixed(2)+' ms at the top');expect(l[20]).toBeLessThan(8);});
 it('the old pointer, straight at the thing itself, does leave people stood against the delay tower',()=>{const l=FOH.map(t=>follow(parked(t),'touch',/PICK/,true));say('old pointer',l);expect(l.filter(o=>!o.ok).length).toBeGreaterThanOrEqual(3);},60000);
 it('is always somewhere the player can walk straight to',()=>{const j=parked(FOH[0]),way=new WayAhead();for(let t=0;t<30&&!j.ready();t+=DT){const g=way.look(j,DT)!;if(!g.last)expect(pedestrianSegmentClear(j.me,g,walkable(siteSolids()),.26)).toBe(true);const n=gap(j.me,g);j.step(DT,{want:{x:(g.x-j.me.x)/n,z:(g.z-j.me.z)/n}} as never);j.events=[];}expect(j.ready()?.act).toBe('ramp');});
});
