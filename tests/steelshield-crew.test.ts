import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {LOGISTICS_JOBS,logisticsWidth,slotYaw,type LogisticsSlot} from '../src/barrier/logistics-plan';
import {FOLDED,LIE,STACKS,crewBeats,panelHeight,type PanelPose} from '../src/barrier/steelshield-crew';
import {BAYS,GROUND_X,STILLAGE} from '../src/barrier/steelshield-moves';
const job=LOGISTICS_JOBS.find(j=>j.id==='shield-stillage')!;
/** The panel as solid sheet, sampled in world space. */
const sheet=(s:LogisticsSlot,p:PanelPose)=>{const w=logisticsWidth(s.kind)/2-.02,h=panelHeight(s.kind),q=new T.Quaternion().setFromEuler(new T.Euler(p.flat*Math.PI/2,p.yaw,0,'YXZ')),out:T.Vector3[]=[];for(let i=0;i<=8;i++)for(let j=0;j<=10;j++)out.push(new T.Vector3(-w+i*w/4,.02+j*(h-.04)/10,0).applyQuaternion(q).add(new T.Vector3(p.x,p.y,p.z)));return out;};
const inside=(v:T.Vector3,s:LogisticsSlot,half=.375,end=0)=>{const y=slotYaw(s),dx=v.x-s.x,dz=v.z-s.z,a=dx*Math.cos(y)-dz*Math.sin(y),b=dx*Math.sin(y)+dz*Math.cos(y);return Math.abs(a)<logisticsWidth(s.kind)/2+end-.03&&b>-.05&&b<half&&v.y<panelHeight(s.kind);};
/** The two runs share this corner; their feet meet there in the finished job as well. */
const corner=(v:T.Vector3)=>Math.hypot(v.x-5.9,v.z+2.9)<.6;
const layerOf=(id:string)=>STACKS.flatMap(l=>l.indexOf(id)).find(i=>i>=0)!;
describe('SteelShield pair: stillage to bay and back',()=>{
 it('gives every piece in the job exactly one place in the two stillages',()=>{expect(STACKS.flat().sort()).toEqual(job.slots.map(s=>s.id).sort());});
 for(const slot of job.slots)it(slot.id+' travels without a jump, ends upright in its bay and never drops through the ground',()=>{
  const beats=crewBeats(slot,layerOf(slot.id));let last:ReturnType<(typeof beats)[number]['at']>|null=null;
  for(const b of beats)for(let i=0;i<=40;i++){const f=b.at(i/40);
   if(last){expect(Math.hypot(f.panel.x-last.panel.x,f.panel.y-last.panel.y,f.panel.z-last.panel.z),b.name).toBeLessThan(.4);f.people.forEach((p,k)=>expect(Math.hypot(p.x-last!.people[k].x,p.z-last!.people[k].z),b.name+' person '+k).toBeLessThan(.5));}
   for(const v of sheet(slot,f.panel))expect(v.y,b.name).toBeGreaterThan(-.001);last=f;}
  const end=last!.panel;expect([end.x,end.y,end.z,end.flat,end.props]).toEqual([slot.x,0,slot.z,0,1]);expect(end.yaw).toBeCloseTo(slotYaw(slot));
  const first=beats[0].at(0).panel;expect(first.props).toBe(0);expect(first.y).toBeCloseTo(STILLAGE.base+LIE+layerOf(slot.id)*STILLAGE.step);
 });
 it('keeps hands within reach and nobody inside the panel, a stillage or the fence',()=>{
  const seen=new Set<string>();
  for(const slot of job.slots)for(const b of crewBeats(slot,layerOf(slot.id)))for(let i=0;i<=20;i++){const f=b.at(i/20);
   f.people.forEach((p,k)=>{const at=new T.Vector3(p.x,0,p.z);
    if(p.reach)for(const h of p.hands){const d=Math.hypot(h.x-p.x,h.z-p.z);if(d>.62||d<.1)seen.add([slot.id,b.name,k,'reach',d.toFixed(2)].join(' '));}
    // Below head height the sheet must not pass through a standing person.
    for(const v of sheet(slot,f.panel))if(v.y>.45&&v.y<1.5&&Math.hypot(v.x-p.x,v.z-p.z)<.2)seen.add([slot.id,b.name,k,'panel',v.y.toFixed(1)].join(' '));
    for(const bay of BAYS)if(Math.abs(at.x-GROUND_X)<STILLAGE.hx+.15&&Math.abs(at.z-bay.z)<STILLAGE.hz+.15)seen.add([slot.id,b.name,k,'stillage'].join(' '));
    for(const o of job.slots)if(o!==slot&&inside(at.clone().setY(1),o,.375+.15,.1))seen.add([slot.id,b.name,k,'fence',o.id].join(' '));});}
  expect([...seen]).toEqual([]);
 });
 it('never pushes a panel through one that is already up, in any order',()=>{
  const seen=new Set<string>();for(const slot of job.slots)for(const b of crewBeats(slot,layerOf(slot.id)))for(let i=0;i<=20;i++)for(const v of sheet(slot,b.at(i/20).panel))for(const o of job.slots)if(o!==slot&&!corner(v)&&inside(v,o))seen.add(slot.id+' '+b.name+' '+o.id);
  expect([...seen]).toEqual([]);expect(FOLDED).toBeLessThan(.3);
 });
});
