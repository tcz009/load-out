import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,type CrewSkin,readCrewTemplate} from '../src/render/crew-skin';
import {TeaCrew} from '../src/touring/story-tea';
import {BEATS,CASES,HIT,LAND,MUG,NEEDED,SEAT,SITTERS,terrysMug} from '../src/touring/story-tea-plan';
import {CREW_VOICE_LINES} from '../src/game/crew-speakers';
import {FESTIVAL_STORY_KEY,applyFestivalStory,restoreFestivalStory,storyDone} from '../src/touring/festival-story';
import {lastButton} from './story-last-button';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {CrewCast} from '../src/render/crew-cast';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
describe('tea with the crew at the end of the story',()=>{
 it('uses recordings that exist, tells one story and is over in about twenty seconds',()=>{
  expect(new Set(SITTERS.map(s=>s.who)).size).toBe(Object.keys(CREW_SKINS).length);for(const who of NEEDED)expect(SITTERS.some(s=>s.who===who)).toBe(true);
  let all=0;for(const b of BEATS){const line=b.line&&b.by!=='jim'?CREW_VOICE_LINES[b.line]:null;if(b.line&&b.by!=='jim')expect(line?.file,b.line).toBeTruthy();all+=b.line?b.lead+(b.by==='jim'?3.44:line!.seconds!)+b.tail:b.alone;}
  expect(all).toBeGreaterThan(18);expect(all).toBeLessThan(29);expect(BEATS.filter(b=>b.line).at(-1)!.by).toBe('jim');
 });
 it('comes one button after the saved story the browser tests open with',()=>{
  const file='tests/e2e/story-last-button.json',text=JSON.stringify({schema:1,commands:lastButton().commands});if(process.env.STORY_SEED)writeFileSync(file,text);expect(readFileSync(file,'utf8')).toBe(text);
  const s=restoreFestivalStory(JSON.parse(text));expect(FESTIVAL_STORY_KEY).toBe('loadout.festival-story.v1');expect(storyDone(s)).toBe(false);expect(s.tour.phase).toBe('tour-dispatch');expect(storyDone(applyFestivalStory(s,{kind:'tour',move:{kind:'advance'}}).state)).toBe(true);
 });
 it('keeps the mug still until it is hit, then over the edge and on to the grass, never through either',()=>{
  const still=terrysMug(0);expect(terrysMug(HIT)).toEqual(still);let last=still;
  for(let t=0;t<4;t+=1/120){const m=terrysMug(t),reach=Math.abs(Math.cos(m.tip))*MUG.h/2+Math.abs(Math.sin(m.tip))*MUG.r;expect(m.y-reach).toBeGreaterThan(-.012);
   if(m.z+MUG.r<CASES.front-.02)expect(m.y-reach).toBeGreaterThan(SEAT.front-.012);expect(Math.hypot(m.x-last.x,m.y-last.y,m.z-last.z)*120).toBeLessThan(5);last=m;}
  expect(terrysMug(HIT+LAND).y).toBeCloseTo(MUG.r,2);expect(last.down).toBe(true);expect(last.tip).toBeCloseTo(Math.PI/2,2);
 });
 it('sits everybody on a case with their boots down, a mug in the hand and no body through the case',async()=>{
  const models=new Map(await Promise.all(SITTERS.map(async s=>[s.who,readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[s.who])),''))] as const)));
  const cast=new CrewCast({getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as never),crew=new TeaCrew(new T.Scene(),cast,models),out:string[]=[],bad:string[]=[],p=V(),far:Record<string,T.Vector3>={};
  let i=0,time=0;for(const [n,b] of BEATS.entries()){const length=b.line?b.lead+4+b.tail:b.alone;for(let t=0;t<length;t+=1/30,i++,time+=1/30){crew.pose(1/30,b,t,length,time,b.id==='knock'?t:n>2?99:-1);cast.update(1/30);if(i%(b.id==='knock'?1:6))continue;
   for(const [who,a] of crew.people){const s:CrewSkin=a.skin;a.root.updateMatrixWorld(true);
    for(const k of ['L','R'] as const){const g=s.grips[k],off=a.root.worldToLocal(s.fist(k,V())).distanceTo(g.at);if(off>.03)bad.push(`${who} ${b.id} ${t.toFixed(1)} hand ${k} ${(off*1000).toFixed(0)} mm off`);const w=s.wrist(k);if(w>/* 48 degrees */.838)bad.push(`${who} ${b.id} ${t.toFixed(1)} wrist ${k} ${w.toFixed(2)}`);}
    const head=s.root.getObjectByName('head')!.getWorldPosition(V());if(far[who]&&head.distanceTo(far[who])*(b.id==='knock'?30:5)>1.8)bad.push(who+' head fast '+(head.distanceTo(far[who])*(b.id==='knock'?30:5)).toFixed(2));far[who]=head;
    if(i%90)continue;const seat=a.plan.row==='front'?SEAT.front:SEAT.back,edge=a.plan.row==='front'?CASES.front:CASES.join-.02;let deep=0,thigh=0,low=9,at='';
    s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far/.test(o.name+o.parent?.name))return;const n=o.geometry.getAttribute('position').count;const si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight');for(let v=0;v<n;v+=2){o.getVertexPosition(v,p);o.localToWorld(p);low=Math.min(low,p.y);const d=Math.min(seat-p.y,edge-p.z);let leg=0;for(let q=0;q<4;q++)if(/thigh/.test(o.skeleton.bones[si.getComponent(v,q)].name))leg+=sw.getComponent(v,q);if(leg>.6)thigh=Math.max(thigh,d);if(p.z>(a.plan.row==='front'?CASES.join:CASES.back)&&d>deep){deep=d;at=p.toArray().map(x=>x.toFixed(2)).join();}}});
    out.push(`${who} ${time.toFixed(0)}s in case ${(deep*1000).toFixed(0)} mm (${at}) thigh ${(thigh*1000).toFixed(0)} lowest ${low.toFixed(3)}`);if(thigh>.05)bad.push(out.at(-1)!);if(Math.abs(low-(a.plan.row==='front'?0:SEAT.front))>.03)bad.push(out.at(-1)!);
   }}}
  if(process.env.TEA)console.log(out.join('\n')+'\n'+[...crew.people].map(([w,p])=>'LAP '+w+' thick '+p.thick.toFixed(3)+' '+p.lap?.L.toArray().map(x=>x.toFixed(2)).join()).join('\n'));if(process.env.TEA)console.log(bad.filter(x=>/wrist|hand |fast/.test(x)).join('\n'));expect(bad.slice(0,60)).toEqual([]);cast.dispose();
 },120000);
});
