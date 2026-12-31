import {beforeEach,describe,expect,it,vi} from 'vitest';
import {beginOwn,tryBar} from '../src/hoists/own-bar';
import {landing} from '../src/plant/lamp-focus';
import {BAR,redraw} from '../src/truss/flown-bar';
import {createDesign,type DesignDef} from '../src/truss/studio';
import {blueprintSet} from '../src/venues/blueprint-rigs';
import * as T from 'three';
import {FIRST_STAGE,emptyStage,firstStage,lightsPoints,lightsShot} from '../src/venues/first-stage';
import {newLogistics,queueOrder} from '../src/venues/creative-logistics';
import {CREATIVE_BY_ID,bill,followStage,installPhase,itemPartCount,listBlueprints,listProjects,newDraft,normalDraft,partsFor,placementIssue,readProject,roofSlots,saveDraft,showIssues,slotOf,snapToSlot,type CreativeItem} from '../src/venues/creative-plan';
import {startShow} from '../src/venues/creative-show';
import {ELBOW,FRONT,onSite,stageLamp,standing} from '../src/venues/rig-slots';
import {FIELD_LAYOUT,MAIN} from '../src/festival/festival-layout';
const bar=(change?:(d:DesignDef)=>DesignDef)=>{const d=createDesign({id:'mine',...tryBar()});d.flown!.lamps.forEach(l=>{l.hung={slip:.05,x:.02,z:-.01};});d.flown!.built={stars:3,mine:true,print:beginOwn(d).print,at:1};return change?change(d):d;};
const listed=(d:DesignDef)=>listBlueprints([d])[0].id;
const item=(assetId:string,key:number,o:Partial<CreativeItem>={}):CreativeItem=>({key,assetId,x:0,z:-16,angle:0,height:0,...o});
beforeEach(()=>{const m=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}});});
describe('the first look at the stage in the player\'s lights',()=>{
 it('has the whole front of it in, deck to bar, from the crowd\'s side, whichever way the stage is turned',()=>{for(const angle of [0,90,180,270])for(const aspect of [390/470,520/330]){
  const stage={x:2,z:-16,angle,height:0},s=lightsShot(stage,aspect,45),c=new T.PerspectiveCamera(45,aspect,.1,360);c.position.copy(s.eye);c.lookAt(s.target);c.updateMatrixWorld();
  for(const p of lightsPoints(stage)){const n=p.clone().project(c);expect(Math.abs(n.x),angle+' '+aspect).toBeLessThan(.97);expect(Math.abs(n.y)).toBeLessThan(.85);}
  const a=angle*Math.PI/180,front=(s.eye.x-2)*Math.sin(a)+(s.eye.z+16)*Math.cos(a);expect(front).toBeGreaterThan(18);expect(front).toBeLessThan(42);expect(s.eye.y).toBeGreaterThan(3);
 }});
});
describe('the roof slot',()=>{
 it('is right below the front truss of the stage that is there, and above its deck',()=>{const roof=FIELD_LAYOUT.stage.flatMap(t=>t.parts).filter(p=>p.id==='festival-truss-4m'&&Math.abs(p.p[1]-MAIN.roof)<.01);expect(roof.some(p=>Math.abs(p.p[2]-MAIN.z-FRONT.z)<.01)).toBe(true);expect(MAIN.roof).toBe(10.45);const kit=FIELD_LAYOUT.backline.flatMap(t=>t.parts).map(p=>p.p[1]);expect(kit.some(y=>Math.abs(y-FRONT.deck)<.01)).toBe(true);});
 it('takes a bar at every turn of the stage, once, and refuses it anywhere else',()=>{const id=listed(bar());for(const angle of [0,90,180,270]){const stage=item('set-headline',1,{x:2,z:0,angle}),d={...newDraft('field',7),items:[stage]},b=snapToSlot(d.items,item(id,2));expect(b).toMatchObject({slot:'front',angle,height:9});expect(placementIssue(d,b,1e6)).toBe('');expect(Math.hypot(b.x-2,b.z)).toBeCloseTo(5.6);
  for(const bad of [{...b,slot:undefined},{...b,height:0},{...b,x:b.x+1},{...b,angle:angle+90}])expect(placementIssue(d,bad,1e6)).toContain('roof of a headline stage');expect(placementIssue({...d,items:[stage,b]},{...b,key:3},1e6)).toContain('already');expect(placementIssue({...d,items:[]},b,1e6)).toContain('Put the stage up first');}
  expect(roofSlots([item('set-lounge',1),item('set-scaffold-platform',2)])).toEqual([]);});
 it('moves with its stage and goes back with it, and leaves other bars alone',()=>{const id=listed(bar()),a=item('set-headline',1,{x:-20}),c=item('set-headline',2,{x:20}),b=snapToSlot([a],item(id,3,{x:-20})),e=snapToSlot([c],item(id,4,{x:20})),now={...a,z:-10,angle:90},went=followStage([a,c,b,e],a,now);expect(slotOf([now],went.items.find(i=>i.key===3)!)?.stage).toBe(now);expect(went.items.find(i=>i.key===4)).toEqual(e);const gone=followStage([a,c,b,e],a,null);expect(gone.items.map(i=>i.key)).toEqual([2,4]);expect(gone.bars.map(i=>i.key)).toEqual([3]);});
});
describe('the bar as kit',()=>{
 it('is six lengths, five joints and three lights, each light carrying its colour, pool and hang',()=>{const d=bar(),s=blueprintSet(d)!;expect(s).toMatchObject({hang:true,overlay:true,stage:false});expect(s.parts).toHaveLength(14);expect(s.parts.filter(p=>p.lamp).map(p=>p.lamp)).toEqual(d.flown!.lamps);const xs=s.parts.filter(p=>p.id.startsWith('box-')).map(p=>p.p[0]);expect(Math.min(...xs)).toBeCloseTo(-BAR.size/2);expect(Math.max(...xs)).toBeCloseTo(7);expect(CREATIVE_BY_ID[listed(d)].tags).toContain('lighting');});
 it('goes to the riggers and waits for the stage, as the PA does',()=>{const s=newLogistics(),id=listed(bar()),stage=item('set-headline',1);queueOrder(s,stage);queueOrder(s,item('set-pa-screens',2));queueOrder(s,snapToSlot([stage],item(id,3)));expect(s.jobs.map(j=>[j.dept,j.dependsOn])).toEqual([['rigging',[]],['production',[1]],['rigging',[1]]]);expect(installPhase(s.jobs[2].item,0)).toContain('Hang');});
 it('comes with PA and screens that are the production kit without its lights',()=>{const all=bill([item('set-production',1)]).counts,some=bill([item('set-pa-screens',1)]).counts;expect(all['festival-light-profile']).toBe(9);const {'festival-light-profile':_,...rest}=all;expect(some).toEqual(rest);for(let i=0;i<itemPartCount(item('set-pa-screens',1));i++)expect(installPhase(item('set-pa-screens',1),i)).not.toBe('Install kit');});
});
describe('from the drawing to the lit stage',()=>{
 it('comes down where it was drawn, whichever way the stage is turned',()=>{for(const angle of [0,90,180,270]){const d=bar(d=>{d.flown!.lamps.forEach(l=>{l.hung={slip:-.1,x:0,z:0};});return d;}),stage=item('set-headline',1,{x:3,z:4,angle}),b=snapToSlot([stage],item(listed(d),2));
  for(const p of partsFor(b).filter(p=>p.lamp)){const s=stageLamp(p.lamp!),here=onSite({x:s.x,z:s.z},stage),pool=onSite(s.pool,stage),want=onSite(p.lamp!.target,stage);expect(p.p[0]).toBeCloseTo(here.x,5);expect(p.p[1]).toBeCloseTo(s.y,5);expect(p.p[2]).toBeCloseTo(here.z,5);expect(Math.hypot(pool.x-want.x,pool.z-want.z)).toBeLessThan(.02);expect(landing({id:0,x:s.x,y:s.y,z:s.z,deck:FRONT.deck,mark:s.pool,off:{pan:0,tilt:0},slip:0},s.aim).z).toBeCloseTo(s.pool.z);}}});
 it('stands the performers in the drawn pools, never on top of each other',()=>{const t=[{x:-3,z:1},{x:0,z:0},{x:3,z:1}];expect(standing(t)).toEqual(t);for(const same of [[{x:1,z:1},{x:1,z:1},{x:1,z:1}],[{x:0,z:0},{x:.2,z:.1},{x:.4,z:0}]]){const s=standing(same);for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)expect(Math.hypot(s[i].x-s[j].x,s[i].z-s[j].z)).toBeGreaterThan(ELBOW-.01);for(const p of s)expect(Math.hypot(p.x-same[0].x,p.z-same[0].z)).toBeLessThan(1.6);}});
});
describe('my first stage',()=>{
 it('wants nothing but lights before the bar goes in, and nothing at all after',()=>{const e=normalDraft(emptyStage());expect(e.items).toHaveLength(4);expect(showIssues(e)).toEqual(['Add lighting.']);const d=firstStage(bar(),null);expect(d.items).toHaveLength(5);expect(showIssues(d)).toEqual([]);expect(startShow(d,bill(d.items).total,false)).toBeTruthy();});
 it('is saved and read back with the bar in its roof, whatever order it was saved in',()=>{const d=firstStage(bar(),null);expect(saveDraft(d)).toBe(true);const back=readProject(FIRST_STAGE)!;expect(back.items).toEqual(d.items);const lamps=partsFor(back.items[4]).flatMap(p=>p.lamp??[]);expect(lamps.map(l=>l.hung?.slip)).toEqual([.05,.05,.05]);expect(normalDraft({...JSON.parse(JSON.stringify(d)),items:[...d.items].reverse(),blueprints:[bar()]}).items).toHaveLength(5);});
 it('stays one project however often it is gone back to, and swaps only the bar',()=>{const mine={...newDraft('field',3),name:'Mine'};saveDraft(mine);for(let i=0;i<10;i++)saveDraft(firstStage(bar(d=>({...d,name:'Bar '+i}))));const all=listProjects();expect(all.filter(p=>p.projectId===FIRST_STAGE)).toHaveLength(1);expect(all.some(p=>p.projectId===mine.projectId)).toBe(true);
  const kept=readProject(FIRST_STAGE)!;kept.items.push(item('seating-folding-chair',40,{x:20,z:20}));kept.running=true;saveDraft(kept);const next=firstStage(bar(d=>redraw(d,d.flown!.lamps.map(l=>({...l,colour:2 as const})))));expect(next.running).toBe(false);expect(next.items.some(i=>i.key===40)).toBe(true);expect(next.items.filter(i=>i.slot)).toHaveLength(1);});
});
