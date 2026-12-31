import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,expect,it} from 'vitest';
import type {AudioEngine} from '../src/game/audio';
import {CREW_PLACES} from '../src/game/crew-chat';
import {CREW_VOICE_LINES} from '../src/game/crew-speakers';
import type {Floor} from '../src/render/arrivals/beats';
import {CREW_SKINS,readCrewTemplate} from '../src/render/crew-skin';
import {CART,FIXED,palletShape} from '../src/site-service/restock-crew';
import {RESTOCK_PEOPLE,RestockCast,type RestockSkins} from '../src/site-service/restock-cast';
import {RestockYard} from '../src/site-service/restock-yard';
import {BOTTLE,BarOpens,makeBottle} from '../src/site-service/restock-finish';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {DT,bodyShape,deep,play} from './restock-play';
/** The finished people themselves, through the whole job: where their hands and boots really are. */
let people:RestockSkins;
beforeAll(async()=>{people=await Promise.all(RESTOCK_PEOPLE.map(async id=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS[id],import.meta.url))),''))));},60000);
const playStart=()=>new RestockYard();
const quiet={getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as unknown as AudioEngine;
type Inside={feet:Record<'L'|'R',{down:boolean}>;targets:Record<'L'|'R',{at:T.Vector3}>;phase:number};
const say=(...a:unknown[])=>process.stderr.write(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n');

it('keeps both hands on the bar of the pallet truck, boots still on the ground and nobody spinning, all job long',()=>{
 const worst={hand:0,slide:0};let cast:RestockCast|null=null,where='';const last=new Map<string,T.Vector3>(),was=new Map<string,number>();let held=0,planted=0;const firm=new Map<string,number>();
 play(f=>{
  const crew=f.yard.crew;cast??=new RestockCast(new T.Scene(),new T.Group(),crew,quiet,people);cast.step(DT,crew.lorry.offset);
  for(const m of crew.people){
   const skin=cast.skins.skin(m.id)!,in_=skin as unknown as Inside,moved=was.get(m.id)!==undefined;was.set(m.id,1);if(m.cab){last.delete(m.id+'L');last.delete(m.id+'R');continue;}
   const c=crew.carts[m.id==='colin'?0:crew.rosaAt];
   firm.set(m.id,m.grip>=1?(firm.get(m.id)??0)+DT:0);
   // Half a second to close them: the figure eases on to it.
   if((m.id==='colin'||m.id==='rosa')&&moved&&firm.get(m.id)!>.5)for(const [s,x] of [['L',1],['R',-1]] as const){
    const k=Math.cos(c.yaw),n=Math.sin(c.yaw),grip=[-1,1].map(q=>new T.Vector3(c.x+q*CART.handle.x*k+CART.handle.z*n,c.y+CART.handle.y-Math.sin(c.pitch)*CART.handle.z,c.z-q*CART.handle.x*n+CART.handle.z*k)),fist=skin.fist(s,new T.Vector3()),d=new T.Line3(grip[0],grip[1]).closestPointToPoint(fist,true,new T.Vector3()).distanceTo(fist);held++;if(d>worst.hand){worst.hand=d;where=m.id+s+x+' '+f.t.toFixed(1)+' '+f.phase;}}
   for(const s of ['L','R'] as const){const p=in_.phase+(s==='L'?0:.5),u=((p%1)+1)%1,flat=in_.feet[s].down&&u>.12&&u<.38&&!skin.riding&&!(crew.lifting&&m.id==='colin'),at=in_.targets[s].at,o=last.get(m.id+s);if(flat&&o){worst.slide=Math.max(worst.slide,Math.hypot(at.x-o.x,at.z-o.z)/DT);planted++;}if(flat)last.set(m.id+s,at.clone());else last.delete(m.id+s);}
  }
 });
 cast!.dispose();say('whole job',worst,'worst hand',where,'looks at hands',held,'at boots',planted);
 expect(held).toBeGreaterThan(5000);expect(planted).toBeGreaterThan(1000);expect(worst.hand).toBeLessThan(.06);expect(worst.slide).toBeLessThan(.12);
},170000);

/** With the crew speed button at 4, drawn once for every four steps of the job: the worst a hand is off the bar, and in how many looks it is over half a millimetre off. */
function atFour(body:number){
 let n=0,worst=0,off=0,cast:RestockCast|null=null;const firm=new Map<string,number>();
 play(f=>{
  const crew=f.yard.crew;cast??=new RestockCast(new T.Scene(),new T.Group(),crew,quiet,people);for(const m of crew.mates)firm.set(m.id,m.grip>=1?(firm.get(m.id)??0)+DT:0);if(++n%4)return;cast.step(DT*body,crew.lorry.offset,undefined,0,DT);
  for(const m of crew.mates){if(m.cab||m.id==='terry'||firm.get(m.id)!<=.5)continue;const c=crew.carts[m.id==='colin'?0:crew.rosaAt],k=Math.cos(c.yaw),q=Math.sin(c.yaw),bar=[-1,1].map(w=>new T.Vector3(c.x+w*CART.handle.x*k+CART.handle.z*q,c.y+CART.handle.y-Math.sin(c.pitch)*CART.handle.z,c.z-w*CART.handle.x*q+CART.handle.z*k));
   for(const s of ['L','R'] as const){const fist=cast.skins.skin(m.id)!.fist(s,new T.Vector3());const d=new T.Line3(bar[0],bar[1]).closestPointToPoint(fist,true,new T.Vector3()).distanceTo(fist);worst=Math.max(worst,d);if(d>.0005)off++;}}
 });cast!.dispose();return {worst,off};
}
it('keeps their hands on the bar at 4 times the speed, and would have caught bodies left on the clock',()=>{
 const real=atFour(4),half=atFour(2),quarter=atFour(1);say('hands off the bar at 4 times the speed: real',real,'bodies at half',half,'at a quarter',quarter);
 /* Measured 31 December: the real thing 1.2 mm, in one single look of the whole job (Colin turning by the lorry, since Colin walks with shorter
  * steps); bodies at half the job's speed 5.6 mm and 25 looks; at a quarter 9.5 mm and 176 looks. So 4.7 times as far off at least, and 25 times as often. */
 expect(real.worst).toBeLessThan(.003);expect(real.off).toBeLessThan(4);
 for(const slow of [half,quarter]){expect(slow.worst).toBeGreaterThan(.003);expect(slow.worst).toBeGreaterThan(real.worst*3);expect(slow.off).toBeGreaterThan(real.off*8);}
},170000);

it('ends with Rosa at the bar: round the stock, a bottle off the counter, their own line and a thumb up',()=>{
 const {yard}=play(()=>{}),crew=yard.crew,cast=new RestockCast(new T.Scene(),new T.Group(),crew,quiet,people);cast.step(DT,16);
 const bottle=makeBottle(),said:string[]=[];let t=0,from=NaN;const floor:Floor={say(l){said.push(l);from=t;return true;},state(){const active=t-from<3;return {busy:false,active,currentEvent:active?said[0]:null} as ReturnType<Floor['state']>;},hush(){from=NaN;}};
 const root=cast.rosa.root;cast.ending=true;const end=new BarOpens(cast.rosa,{x:root.position.x,z:root.position.z,yaw:root.rotation.y},bottle,()=>cast.skins.skin('rosa'),floor,false),skin=cast.skins.skin('rosa')!,in_=skin as unknown as Inside;
 const solids=[...FIXED,...crew.pallets.map(palletShape)],worst={turn:0,pace:0,hand:0,slide:0,jump:0};let at='',last=root.position.clone(),yaw=root.rotation.y,bot=bottle.position.clone();const foot=new Map<string,T.Vector3>();end.turn.start();
 while(!end.done){
  t+=DT;if(t>30)throw Error('never ends: '+end.turn.stage);end.turn.update(DT);cast.step(DT,16);root.updateMatrixWorld(true);
  const p=root.position,me=bodyShape({id:'rosa',x:p.x,y:0,z:p.z,yaw:0,cab:false}),d=root.rotation.y-yaw;for(const s of solids)expect(deep(me,s),'through '+s.id).toBeLessThan(.012);
  worst.turn=Math.max(worst.turn,Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/DT);worst.pace=Math.max(worst.pace,Math.hypot(p.x-last.x,p.z-last.z)/DT);worst.jump=Math.max(worst.jump,bottle.position.distanceTo(bot)/DT);yaw=root.rotation.y;last=p.clone();bot=bottle.position.clone();
  if(skin.grips.L.weight>=1){const d=skin.fist('L',new T.Vector3()).distanceTo(bottle.position);if(d>worst.hand){worst.hand=d;at=end.turn.stage+' '+t.toFixed(2);}}
  for(const [n,s] of ['L','R'].entries()){const u=(((in_.phase+n*.5)%1)+1)%1,k=s as 'L'|'R',flat=in_.feet[k].down&&u>.12&&u<.38,at=in_.targets[k].at,o=foot.get(s);if(flat&&o)worst.slide=Math.max(worst.slide,Math.hypot(at.x-o.x,at.z-o.z)/DT);if(flat)foot.set(s,at.clone());else foot.delete(s);}
 }
 say('ending',worst,at,'seconds',t.toFixed(1),'to the counter',end.way.seconds.toFixed(1));expect(said).toEqual(['rosa-start']);expect(CREW_VOICE_LINES['rosa-start'].words).toMatch(/bar open/i);
 // It is this job's own: no other job says it at the end.
 expect(Object.entries(CREW_PLACES).filter(([id,c])=>id!=='restock'&&Object.values((c as {lines:object}).lines).includes('rosa-start'))).toEqual([]);
 expect(worst.turn).toBeLessThan(2.6);expect(worst.pace).toBeLessThan(1.6);expect(worst.hand).toBeLessThan(.07);expect(worst.slide).toBeLessThan(.12);expect(worst.jump).toBeLessThan(2.2);expect(skin.thumbsUp).toBeGreaterThan(.9);expect(BOTTLE.h).toBeLessThan(.3);cast.dispose();
},60000);

it('moves the mouth of whoever is heard and nobody else: Mick is only on the radio',()=>{
 for(const speaker of ['mick','colin','rosa'] as const){
  let t=0;const id=speaker+'-start',audio={getCrewPlaybackState:()=>({token:1,speaker,event:id,url:'x',caption:CREW_VOICE_LINES[id].words,duration:3,currentTime:t,amplitude:.5}),readCrewClip:async()=>null} as unknown as AudioEngine,{crew}=playStart(),cast=new RestockCast(new T.Scene(),new T.Group(),crew,audio,people),open:Record<string,number>={};
  for(let i=0;i<150;i++){t+=DT;crew.step(DT);cast.step(DT,0);for(const p of RESTOCK_PEOPLE)open[p]=Math.max(open[p]??0,cast.skins.skin(p)!.mouth.open);}
  for(const p of RESTOCK_PEOPLE)if(p===speaker)expect(open[p],p).toBeGreaterThan(.2);else expect(open[p],p+' while '+speaker+' talks').toBeLessThan(.02);cast.dispose();
 }
});
