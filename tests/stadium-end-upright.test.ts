import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import {CREW_SKINS,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {EndAssist} from '../src/stadium/end-assist';
import {CREW,EndCast} from '../src/stadium/end-cast';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {PIECES} from '../src/stadium/end-plan';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** "Terry walks crouched": the real job with the real bodies, and how high everybody's hips are at every step of it,
 * against their own hips walking straight on with nothing in their hands. */
const V=()=>new T.Vector3(),DT=1/30,models:CrewTemplate[]=[];
beforeAll(async()=>{for(const who of CREW)models.push(readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS[who],import.meta.url))),'')));});
/** The people of the job without its kit, its lorry or a screen: who they are and how they are posed is the job's own. */
function people(){
 const crews=[0,1,2].map(()=>makeMojoCrew('crew',2)),actors=crews.flatMap(c=>c.actors),cast=Object.create(EndCast.prototype);Object.assign(cast,{actors,gait:new CrewWalk(),smooth:new Map()});cast.dressed({getCrewPlaybackState:()=>null,readCrewClip:async()=>null},models);
 const skins=CREW.map(w=>(cast as EndCast).skin(w)!),hips=(k:number)=>{const s=skins[k];s.root.updateMatrixWorld(true);return (s.root.getObjectByName('thighL')!.getWorldPosition(V()).y+s.root.getObjectByName('thighR')!.getWorldPosition(V()).y)/2;};
 return {actors,skins,hips,cast,done(){skins.forEach(s=>s.dispose());crews.forEach(c=>c.dispose());}};
}
/** Everybody's hips, on average, walking straight on at the pace they carry at, and how far that is below standing. */
function walking(way=1){const p=people(),out=p.actors.map((a,k)=>{for(let i=0;i<40;i++){p.cast.hold(DT,a,null,0,0);p.skins[k].update(DT);}const stood=p.hips(k);let sum=0,n=0,most=0;for(let i=0;i<240;i++){a.root.position.set(0,0,way*i*1.45*DT);p.cast.hold(DT,a,null,0,0);p.skins[k].update(DT);if(i>90){const h=p.hips(k);sum+=h;n++;most=Math.max(most,stood-h);}}return {hips:sum/n,drop:stood-sum/n,most};});p.done();return out;}
function shift(help:boolean,to:number){
 const own=walking(),p=people(),j=new EndJob({...freshSave(),phase:'work'}),as=new EndAssist(),last:{x:number;z:number}[]=[],seen=new Map<string,{n:number;drop:number}>();let hand=0,deep=0,deepAt='';
 while(j.s.phase==='work'&&j.s.time<to){
  if(help){const o=as.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}else j.step(DT,{});j.events=[];let n=0;
  for(const pair of j.pairs)for(const [i,w] of pair.who.entries()){
   const k=n++,a=p.actors[k],s=p.skins[k],was=last[k];p.cast.person(DT,a,w,pair,i,j,j.s.time);s.update(DT);last[k]={x:w.x,z:w.z};if(!was||Math.hypot(w.x-was.x,w.z-was.z)/DT<.5)continue;
   const held=pair.job==='carry';if(!held&&!['fetch','idle','clear'].includes(pair.job))continue;
   const drop=own[k].hips-p.hips(k),what=CREW[k]+' '+(held?PIECES[pair.piece].kind:'empty handed'),q=seen.get(what)??{n:0,drop:0};q.n++;q.drop+=drop;seen.set(what,q);
   /* set off from low down, they come up over the first step: that is not a walk */if((s as unknown as {sink:number}).sink<.06&&drop>deep){deep=drop;deepAt=what+' at '+j.s.time.toFixed(1);}
   if(held&&pair.t>.5){a.root.updateMatrixWorld(true);for(const [h,side] of (['R','L'] as const).entries())hand=Math.max(hand,s.fist(side,V()).distanceTo(a.hands[h].getWorldPosition(V())));}
  }
 }
 p.done();return {seen:[...seen].filter(([,q])=>q.n>20).map(([what,q])=>({what,low:q.drop/q.n})),hand,deep,deepAt};
}
describe('Stadium, the end with no crane: everybody walks upright',()=>{
 it('straight on and straight back, nobody goes lower than Jake and the rigger do',()=>{
  const on=walking(),back=walking(-1),two=[CREW.indexOf('jake'),CREW.indexOf('rigger')],mean=Math.max(...two.map(k=>on[k].drop)),most=Math.max(...two.map(k=>on[k].most));if(process.env.SLIDE)console.log(CREW.map((w,k)=>w+' on '+(100*on[k].drop).toFixed(1)+' most '+(100*on[k].most).toFixed(1)+', back '+(100*back[k].drop).toFixed(1)+' most '+(100*back[k].most).toFixed(1)).join('\n'));
  CREW.forEach((who,k)=>{expect(on[k].drop,who+' walking on').toBeLessThan(mean+.01);expect(on[k].most,who+' walking on, lowest').toBeLessThan(most+.015);expect(back[k].drop,who+' walking back').toBeLessThan(mean+.02);expect(back[k].most,who+' walking back, lowest').toBeLessThan(most+.03);});
 });
 for(const help of [true,false])it(help?'with the automatic help':'with the player stood still',()=>{
  const r=shift(help,150);if(process.env.SLIDE)console.log(r);expect(r.seen.length).toBeGreaterThan(10);
  // Jake and the rigger, over a whole shift with its corners and its setting off, come out within a centimetre of their own straight walk. Maya's arms are short for a row of seats.
  for(const q of r.seen)expect(q.low,q.what+', lower than their own walk').toBeLessThan(/maya seats/.test(q.what)?.035:.02);
  expect(r.deep,'lowest at any one moment: '+r.deepAt).toBeLessThan(.25);expect(r.hand,'a fist off what it holds').toBeLessThan(.02);
 });
});
