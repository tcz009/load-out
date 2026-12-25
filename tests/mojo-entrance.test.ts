import {expect,test} from 'vitest';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {entranceMotion,entrancePoseAt} from '../src/festival/entrance-motion';
import {createLiving,restoreLiving,stepLiving,assignLiving,admissionCounts,MAX_TICKS} from '../src/living-festival/simulation';
import {newDraft,type CreativeDraft} from '../src/venues/creative-plan';
const draft=():CreativeDraft=>({...newDraft('park',42,true),projectId:'gate-test',items:[
 {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},{key:2,assetId:'set-pit',x:0,z:-2,angle:0,height:0},{key:3,assetId:'set-power',x:15,z:0,angle:0,height:0},
 {key:4,assetId:'entry-lineup-gate',x:-14,z:10,angle:0,height:0},
 {key:5,assetId:'entry-turnstile',x:-9,z:10,angle:0,height:0},
]});
function nodes(id:string){const glb=readFileSync('public/assets/festival-entrance-kit/models/'+id+'.glb');return JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString()).nodes as {name:string;children?:number[]}[];}
test('native gate meshes contain physically separate pivots and distinct actual poses',()=>{
 const line=nodes('entry-lineup-gate'),turn=nodes('entry-turnstile');
 for(const name of ['LineupFrontLeaf','LineupRearLeaf'])expect(line.find(n=>n.name===name)?.children?.length).toBeGreaterThan(0);
 expect(turn.find(n=>n.name==='TurnstileRotor')?.children?.length).toBeGreaterThan(0);
 const g=new Group();for(const name of ['LineupFrontLeaf','LineupRearLeaf','TurnstileRotor']){const p=new Group();p.name=name;g.add(p);}
 const motion=entranceMotion(g);motion.set({front:1,rear:0,rotor:Math.PI/2});expect(motion.angles()).toEqual({front:1,rear:0,rotor:Math.PI/2});
 const pose=entrancePoseAt({passes:1,lastPassTick:20,direction:'in'},23);expect(pose.front).toBeGreaterThan(.3);expect(pose.rear).toBeCloseTo(0);expect(pose.rotor).toBeGreaterThan(0);
 expect(entrancePoseAt({passes:1,lastPassTick:20,direction:'in'},80).rotor).toBe(Math.PI/2);
});
test('manager opens gates, virtual guests traverse the installed lanes and exit; replay is deterministic',()=>{
 const d=draft(),s=createLiving(d,true)!;expect(s.admission?.gates.map(g=>g.id)).toEqual(['4:0','5:0']);expect(admissionCounts(s)).toEqual({total:12,waiting:12,inside:0,exited:0});
 for(let i=0;i<8;i++)stepLiving(s);expect(s.admission?.enabled).toBe(false);expect(admissionCounts(s).inside).toBe(0);
 expect(assignLiving(s,'gate-open','person-1')).toMatch(/Wrong department/);expect(assignLiving(s,'gate-open','person-3')).toBe('');
 let pass=false,snapshot;
 for(let t=s.ticks;t<MAX_TICKS;t++){
  stepLiving(s);
  if(s.people.some(p=>p.gatePass))pass=true;
  if(t===460)snapshot={version:2,signature:s.signature,ticks:s.ticks,speed:2,commands:structuredClone(s.manager!.commands),admission:true};
  const active=s.people.filter(p=>!p.departed&&!p.withdrawn);expect(new Set(active.map(p=>p.cell.x+','+p.cell.z)).size).toBe(active.length);
 }
 expect(s.manager!.jobs.find(j=>j.id==='gate-open')?.status).toBe('complete');expect(pass).toBe(true);expect(admissionCounts(s)).toEqual({total:12,waiting:0,inside:0,exited:12});
 expect(s.admission!.gates.reduce((n,g)=>n+g.passes,0)).toBe(24);
 const replay=restoreLiving(d,snapshot!)!;for(let t=replay.state.ticks;t<MAX_TICKS;t++)stepLiving(replay.state);expect(replay.state.admission).toEqual(s.admission);expect(replay.state.people).toEqual(s.people);
 // Earlier saves without the opt-in keep the original old six-call behaviour.
 const old=restoreLiving(d,{version:2,signature:s.signature,ticks:8,speed:1,commands:[]})!;expect(old.state.admission).toBeUndefined();expect(old.state.manager!.jobs).toHaveLength(6);
});
