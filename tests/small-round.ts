import * as T from 'three';
import {expect} from 'vitest';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
import type {CrewCast} from '../src/render/crew-cast';
import type {CrewSkin} from '../src/render/crew-skin';
import type {YardHand} from '../src/site-service/small-crew';
import {inSteps} from '../src/plant/picture-time';
import {CrewView} from '../src/site-service/crew-view';
import {ViewWatch,covered,goodView} from './crew-view-watch';
import {PersonWatch,deepest,say} from './small-crew-watch';
/** Plays a whole small round at 60 steps a second and measures its people, its hands and its picture at every one of them. */
const V=()=>new T.Vector3(),DT=1/60;
/** A slow phone: pictures of any length up to a quarter of a second, and now and then a hitch, in the same steps the jobs take. */
export const PHONES=['quick','slow'] as const;export type Phone=typeof PHONES[number];
export function slowPictures(seed=3333){const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 return (run:Generator<void,void,number>,cast:CrewCast)=>{const raw=rnd()<.04?.5+rnd()*2.5:.02+rnd()*.25;let done=false;const gone=inSteps(raw,d=>{done=!!run.next(d).done;return !done;});cast.update(raw,undefined,0,gone);return {done,gone};};}
type Round={name:string;phone?:Phone;job:any;scene:T.Object3D;cast:CrewCast;people:{hand:YardHand;skin:CrewSkin;solids:()=>PedestrianSolid[]}[];steps:readonly string[];/** things that only move in somebody's hands */things:()=>T.Object3D[];/** moves a thing may make by itself */free?:(note:string)=>boolean;kit:()=>T.Triangle[];/** more that can get in front of the camera */scenery?:readonly T.Triangle[];blocks?:()=>any[];start?:number;longest?:number;/** who the picture is of, when not always the first */lead?:()=>number;/** how big they must be at least */least?:number;/** how far a boot may roll on in one picture, metres */slide?:number};
export function playRound(r:Round){
 const slow=r.phone==='slow'?slowPictures():null,{job,cast,people}=r,views=[390/620,844/250].map(a=>({camera:new T.PerspectiveCamera(50,a,.06,65),view:new CrewView(r.start??Math.PI/3),see:new ViewWatch(),filled:0,at:''})),see=people.map(p=>new PersonWatch(p.skin)),time:Record<string,number>={},worst:Record<string,unknown[]>={},inside:string[]=[],thrown:string[]=[],deep=people.map(()=>-9),deepAt=people.map(()=>'');let tick=0;const was=new Map<T.Object3D,T.Matrix4>();
 for(const step of r.steps){if(process.env.SOLIDS===step)for(const q of people[0].solids())say('==solid',q.id,[q.x,q.z,q.halfX,q.halfZ,q.yaw??0].map(n=>n.toFixed(2)).join(' '));const run=job.run(step);run.next();let t=0,done=false;while(!done){if(slow){const p=slow(run,cast);done=p.done;t+=p.gone;}else{done=!!run.next(DT).done;cast.update(DT);t+=DT;}r.scene.updateMatrixWorld(true);const note=step+' '+t.toFixed(1)+' '+people.map(p=>p.hand.note).join(' / ');let holding=false;
   people.forEach((p,i)=>{p.hand.fists();const on=p.hand.held?.();if(!slow)see[i].see(DT,note,p.hand.backing);if(on)for(const k of ['R','L'] as const)if(on[k]&&p.skin.grips[k].weight>=1){holding=true;const d=p.skin.fist(k,V()).distanceTo(on[k]!.at),key='hand '+i+k+' '+step+' '+p.hand.note;if(d>((worst[key]?.[0] as number)??.012)){const a=p.skin.actor.root,f=(v:T.Vector3)=>a.worldToLocal(v).toArray().map(n=>n.toFixed(2)).join(',');worst[key]=[+d.toFixed(3),+t.toFixed(2),'at '+f(on[k]!.at.clone()),'shoulder '+f(p.skin.root.getObjectByName('upper_arm'+k)!.getWorldPosition(V()))];}}
    for(const k of ['R','L'] as const)if(p.skin.grips[k].weight>=1&&p.skin.grips[k].fingers){const w=p.skin.wrist(k),key='wrist '+i+k+' '+step+' '+p.hand.note;if(w>((worst[key]?.[0] as number)??.9))worst[key]=[+w.toFixed(2),+t.toFixed(2)];}
    if(!pedestrianClear(p.hand.at,p.solids()))inside.push(i+' '+note);});
   for(const o of r.things()){const b=was.get(o);if(b&&!holding&&!r.free?.(note)){let d=0;for(let k=0;k<16;k++)d=Math.max(d,Math.abs(b.elements[k]-o.matrixWorld.elements[k]));if(d>1e-3)thrown.push(note+' '+o.name);}was.set(o,o.matrixWorld.clone());}
   if(process.env.TR){const [a,b,c]=process.env.TR.split(' ');if(step===a&&t>+b&&t<+c&&tick%6===0)for(const p of people){const k=p.skin,f=(n:string)=>k.root.getObjectByName(n)!.getWorldPosition(V());say('==tr',t.toFixed(2),p.hand.note,[p.hand.at.x,p.hand.at.z,p.skin.actor.root.rotation.y,f('hips').y,f('toeL').y,f('toeR').y].map(n=>n.toFixed(2)).join(' '),'wrist',k.grips.R.weight>=1?k.wrist('R').toFixed(2):'',k.grips.L.weight>=1?k.wrist('L').toFixed(2):'');}}
   if(slow)continue;
   job.overview=false;for(const v of views){job.camera=v.camera;job.crewView=v.view;job.cameraFrame(DT);v.see.see(DT,v.camera,people[r.lead?.()??0].skin,[],r.blocks?.()??[],note);}
   if(tick++%8===0){const kit=r.kit();people.forEach((p,i)=>{const d=deepest(p.skin,kit);if(d.deep>deep[i]){deep[i]=d.deep;deepAt[i]=d.what+' '+note;}});for(const v of views){const f=covered(v.camera,r.scenery?kit.concat(r.scenery):kit);if(f>v.filled){v.filled=f;v.at=note;}}}if(t>90)throw Error('stuck '+note);}time[step]=+t.toFixed(1);}
 const total=Object.values(time).reduce((a,b)=>a+b,0);say('== '+r.name,time,total.toFixed(0)+' s',{deep,deepAt,hands:people.map(p=>p.hand.maxHandError),reach:people.map(p=>p.hand.maxReach.toFixed(3)+' '+p.hand.reachNote)});for(const [k,v] of Object.entries(worst))say('== '+k,...v);for(const s of see)say('== ',s.all);for(const v of views)say('== '+v.camera.aspect.toFixed(2),v.see.all,'filled',v.filled.toFixed(2),v.at);if(thrown.length)say('== thrown',thrown.length,[...new Set(thrown)].slice(0,6));
 return {time,total,check(){if(slow){expect([...new Set(inside)].slice(0,4)).toEqual([]);for(const p of people){expect(p.hand.maxHandError,p.hand.reachNote).toBeLessThan(.02);expect(p.hand.nav.violations+p.hand.nav.recoveries).toBe(0);}return;}
  expect([...new Set(thrown)].slice(0,4)).toEqual([]);expect([...new Set(inside)].slice(0,4)).toEqual([]);
  people.forEach((p,i)=>{const s=see[i],n=JSON.stringify(s.all);expect(p.hand.maxHandError).toBeLessThan(.02);expect(deep[i],deepAt[i]).toBeLessThan(.01);expect(s.turn,n).toBeLessThan(240);expect(s.head,n).toBeLessThan(1.8);expect(s.away,n).toBeLessThan(40);expect(s.slide,n).toBeLessThan(r.slide??.006);expect(s.wrist,n).toBeLessThan(.9);expect(s.sunk,n).toBeLessThan(.02);expect(s.low,n).toBeLessThan(.1);expect(p.hand.nav.violations+p.hand.nav.recoveries).toBe(0);});
  for(const v of views){goodView(v.see,.25,r.least??.28);expect(v.filled,'something fills the picture: '+v.at).toBeLessThan(.2);}
 }};
}
