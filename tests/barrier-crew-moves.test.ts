import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {kitModel} from '../src/truss/kit-models';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import type {PedestrianSolid} from '../src/render/pedestrian-nav';
import {MET_K,MetStillageCrew,metSolid,type MetSlot} from '../src/barrier/met-stillage';
import {PitSectionCrew,PIT_DOLLY,boltCount,jointEnd,type PitSlot} from '../src/barrier/pit-section-crew';

const E=Math.PI/2,DT=1/30,audio={playYard:async()=>{}} as never;
/** The real drawings, read from the shift itself so the two can never drift apart. */
const source=['barrier-shift','barrier-lines'].map(f=>readFileSync(new URL('../src/barrier/'+f+'.ts',import.meta.url),'utf8')).join('\n');
const MET:MetSlot[]=[...[2.9,.625,-1.65].map(z=>({x:1.45,z,yaw:E})),{x:2.575,z:-2.8,yaw:0},...[-1.65,.625,2.9].map(z=>({x:3.7,z,yaw:-E}))];
const FRONT:PitSlot[]=[-1.5,-.5,.5,1.5].map(x=>({x,z:-1.4,yaw:0})),SIDES:PitSlot[]=[[.3],[1.3],[2.3]].map(([z])=>({x:2.65,z,yaw:-E})),LEFT:PitSlot[]=[.3,1.3].map(z=>({x:-2.65,z,yaw:E}));
const seg=(a:T.Vector3,b:T.Vector3)=>[a,b] as const;type Seg=ReturnType<typeof seg>;
/** Shortest distance between two straight pieces. */
function gap([p,q]:Seg,[r,s]:Seg){
 const d1=q.clone().sub(p),d2=s.clone().sub(r),w=p.clone().sub(r),a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(w),c=d1.dot(w),b=d1.dot(d2),den=a*e-b*b,cl=(n:number)=>Math.max(0,Math.min(1,n));
 let u=den>1e-9?cl((b*f-c*e)/den):0,v=e>1e-9?(b*u+f)/e:0;if(v<0){v=0;u=a>1e-9?cl(-c/a):0;}else if(v>1){v=1;u=a>1e-9?cl((b-c)/a):0;}
 return p.clone().addScaledVector(d1,u).distanceTo(r.clone().addScaledVector(d2,v));
}
/** Centre lines of a Met's frame and foot tubes, from the approved model's own drawing. */
const FRAME=[[-1.108,.026,0],[-1.108,1.153,0],[1.108,1.153,0],[1.108,.026,0]],FOOT=[[-1.113,.026,0],[-.84,.026,-.104],[.84,.026,-.104],[1.113,.026,0],[0,.026,.62],[-1.113,.026,0]];
const bars=(g:T.Object3D):Seg[]=>{g.updateMatrixWorld(true);const at=(p:number[])=>g.localToWorld(new T.Vector3(p[0],p[1]-.62,p[2]).multiplyScalar(MET_K));return [FRAME,FOOT].flatMap(l=>l.slice(1).map((p,i)=>seg(at(l[i]),at(p))));};
/** Shins, thighs and boots as posed. */
function legs(root:T.Object3D):Seg[]{root.updateMatrixWorld(true);const out:Seg[]=[];for(const m of root.children.slice(1)){const i=(root.children.indexOf(m)-1)%6;if(i===2||i===3)out.push(seg(m.localToWorld(new T.Vector3(0,-.5,0)),m.localToWorld(new T.Vector3(0,.5,0))));if(i===4)out.push(seg(m.localToWorld(new T.Vector3(0,0,-.05)),m.localToWorld(new T.Vector3(0,0,.12))));}return out;}
const spine=(root:T.Object3D)=>{const t=root.children[0];return seg(t.localToWorld(new T.Vector3(0,.95,0)),t.localToWorld(new T.Vector3(0,1.62,0)));};

beforeAll(async()=>{
 kitModel('review-met-barrier');const kit=(globalThis as unknown as {__loadoutKitModels:Map<string,T.Group>}).__loadoutKitModels;
 for(const id of ['review-met-barrier','review-met-stillage']){const b=readFileSync(new URL('../public/assets/blueprint-kit/models/'+id+'.glb',import.meta.url)),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'');kit.set(id,g.scene);}
 for(const id of ['pit-dolly-empty','stage-hardware-tin','truss-spigot-pin']){const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.3,.3,.3).translate(0,.15,0)));kit.set(id,g);}
 const pen=new Proxy({},{get:(_,k)=>/Gradient$/.test(String(k))?()=>({addColorStop(){}}):/ImageData$/.test(String(k))?(w=1,h=1)=>({data:new Uint8ClampedArray(4*w*h)}):()=>undefined,set:()=>true});vi.stubGlobal('document',{createElement:()=>({width:64,height:64,getContext:()=>pen})});
});
describe('Met barriers, off the side of the stillage and carried in',()=>{
 for(const count of [4,5,7])it(count+' go out and come home with no leg, body or bar passing through another',()=>{
  const crew=makeMojoCrew('crew',1),actor=crew.actors[0],people=new PedestrianActors(),slots=MET.slice(0,count),fitted:number[]=[];let error=0,worst={leg:9,body:9,bar:9,near:9},at:Record<string,string>={},stage='',met:MetStillageCrew;
  const solids=():PedestrianSolid[]=>[...met.solids(),...fitted.map(i=>metSolid('up-'+i,slots[i])),{id:'post',x:1.18,z:-5.05,halfX:.15,halfZ:.15},{id:'leaves',x:-.5,z:-5.05,halfX:1.58,halfZ:.07},...(count===4?[2.7,3.9]:[2.575]).flatMap(x=>[-.55,1.15].map(z=>({id:'case'+x+z,x,z,halfX:.405,halfZ:.405})))];
  met=new MetStillageCrew({scene:new T.Scene(),audio,actor,move:(a,to,s,b)=>people.move(a.root,to,s,b),solids,beat:s=>{stage=s;},grip:(e,c)=>{error=Math.max(error,e);worst.near=Math.min(worst.near,c);},held:()=>{},still:()=>false},slots);
  people.move(actor.root,met.rest(),solids(),0,true);const home=met.barriers.map(b=>[...b.position.toArray(),b.rotation.x,b.rotation.y]);
  const move=(i:number,back:boolean)=>{
   if(back)fitted.pop();const run=back?met.strike(i):met.build(i),fixed=met.barriers.filter((_,k)=>k!==i).flatMap(bars);let t=0;
   while(!met.advance(run,DT)){t+=DT;expect(t).toBeLessThan(25);
    const held=bars(met.barriers[i]),all=[...held,...fixed],note=(k:'leg'|'body'|'bar',v:number)=>{if(v<worst[k]){worst[k]=v;at[k]=`${v.toFixed(3)} ${back?'home':'out'} ${i} ${stage} ${t.toFixed(2)} at ${actor.root.position.x.toFixed(2)},${actor.root.position.z.toFixed(2)}`;}};
    for(const l of legs(actor.root))for(const b of all)note('leg',gap(l,b));const s=spine(actor.root);for(const b of all)note('body',gap(s,b));for(const h of held)for(const b of fixed)note('bar',gap(h,b));
    expect(Math.min(...held.flat().map(p=>p.y)),'through the floor '+stage).toBeGreaterThan(.015);
   }
   if(!back)fitted.push(i);return t;
  };
  const out=slots.map((_,i)=>move(i,false));slots.forEach((s,i)=>{const b=met.barriers[i];expect(b.position.x).toBeCloseTo(s.x,5);expect(b.position.z).toBeCloseTo(s.z,5);expect(b.rotation.x).toBeCloseTo(0,5);});
  const back=[...slots.keys()].reverse().map(i=>move(i,true));met.barriers.forEach((b,i)=>[...b.position.toArray(),b.rotation.x,b.rotation.y].forEach((v,k)=>expect(v).toBeCloseTo(home[i][k],5)));
  console.info(count,'out',out.map(t=>t.toFixed(1)).join(' '),'home',back.map(t=>t.toFixed(1)).join(' '),JSON.stringify(at),'near',worst.near.toFixed(2),'grip',error.toFixed(4));
  expect(error).toBeLessThan(.01);expect(people.violations).toBe(0);expect(worst.leg,JSON.stringify(at)).toBeGreaterThan(.075);expect(worst.body,JSON.stringify(at)).toBeGreaterThan(.16);expect(worst.bar,JSON.stringify(at)).toBeGreaterThan(.045);expect(worst.near).toBeGreaterThan(.3);
 },60000);
});
describe('Front of Stage, off the dolly and bolted up',()=>{
 it('bolts only where two sections meet',()=>{expect(FRONT.map((_,i)=>jointEnd(FRONT,i))).toEqual([0,-1,-1,-1]);const all=[...FRONT,...SIDES,...LEFT];expect(boltCount([...FRONT,...SIDES.slice(0,2)])).toBe(4);expect(boltCount(all)).toBe(6);expect(jointEnd(all,8)).toBe(1);});
 for(const slots of [FRONT,[...FRONT,...SIDES.slice(0,2)],[...FRONT,...SIDES,...LEFT]])it(slots.length+' sections, tin and bolts all go out and all come home',()=>{
  const crew=makeMojoCrew('crew',2),people=new PedestrianActors(),fitted:number[]=[];let pit:PitSectionCrew,reach=0,swung=0,spun=0,stage='',bad='';
  const solids=():PedestrianSolid[]=>[...pit.solids(),{id:'stage',x:0,z:-3.93,halfX:2.6,halfZ:1.275},...fitted.map(i=>({id:'up-'+i,x:slots[i].x,z:slots[i].z,halfX:.5,halfZ:.09,yaw:slots[i].yaw}))];
  pit=new PitSectionCrew({scene:new T.Scene(),audio,actors:crew.actors,move:(a,to,s,b)=>people.move(a.root,to,s,b),solids,beat:s=>{stage=s;},still:()=>false},slots);crew.actors.forEach((a,i)=>people.move(a.root,pit.rest(i),solids(),0,true));
  const home=pit.sections.map(g=>[...g.position.toArray(),g.rotation.y] as number[]),bolts=pit.bolts;
  const move=(i:number,back:boolean)=>{if(back)fitted.pop();const run=back?pit.strike(i,true):pit.build(i);let t=0;const was=crew.actors.map(a=>({p:a.root.position.clone(),yaw:a.root.rotation.y})),g0=pit.sections[i],gate={x:g0.position.x,z:g0.position.z,yaw:g0.rotation.y};while(!pit.advance(run,DT)){t+=DT;
    // With a barrier in their hands and not on the way anywhere, they turn it or change ends: no faster than people do.
    {const g=pit.sections[i],stays=Math.hypot(g.position.x-gate.x,g.position.z-gate.z)<1e-4,carrying=/Carry/.test(stage)&&g.position.y>.3;Object.assign(gate,{x:g.position.x,z:g.position.z,yaw:g.rotation.y});crew.actors.forEach((a,k)=>{const w=was[k],d=a.root.rotation.y-w.yaw;if(stays&&carrying&&t>DT*2){swung=Math.max(swung,Math.hypot(a.root.position.x-w.p.x,a.root.position.z-w.p.z)/DT);spun=Math.max(spun,Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/DT*180/Math.PI);}w.p.copy(a.root.position);w.yaw=a.root.rotation.y;});}
    // Nobody can hold a section out by one end: off the floor and clear of the stack, there is one person each side of it.
    {const g=pit.sections[i],y=g.rotation.y,c=Math.cos(y),n=Math.sin(y),rest=g.position.y<.02||g.position.y<=home[i][1]+.03&&Math.hypot(g.position.x-PIT_DOLLY.x,g.position.z-PIT_DOLLY.z)<1.05;
     if(!rest)crew.actors.forEach((a,k)=>{const dx=a.root.position.x-g.position.x,dz=a.root.position.z-g.position.z,side=dx*c-dz*n;expect(side*(k?1:-1),stage+' '+i+' held by one end, person '+k+' at '+t.toFixed(1)+' s').toBeGreaterThan(.6);});}
    if(t>40)throw new Error('stuck: '+stage+' '+crew.actors.map(a=>a.root.position.toArray().map(n=>n.toFixed(2)).join()).join(' | '));
    for(const a of crew.actors){a.hands.forEach((h,k)=>{const d=a.shoulders[k].distanceTo(h.position);if(d>reach){reach=d;bad=stage+' '+i+' '+t.toFixed(1);}});for(const s of solids().filter(s=>s.id!=='hardware-tin')){const dx=a.root.position.x-s.x,dz=a.root.position.z-s.z,c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0);expect(Math.abs(dx*c-dz*n)>s.halfX+.1||Math.abs(dx*n+dz*c)>s.halfZ+.1,stage+' '+i+' through '+s.id).toBe(true);}}}if(!back)fitted.push(i);return t;};
  const out=slots.map((_,i)=>move(i,false));expect(pit.bolts).toBe(0);expect(pit.tinOnDolly).toBe(false);slots.forEach((s,i)=>expect(pit.sections[i].position.toArray()).toEqual([s.x,0,s.z]));
  const back=[...slots.keys()].reverse().map(i=>move(i,true));expect(pit.bolts).toBe(bolts);expect(pit.tinOnDolly).toBe(true);pit.sections.forEach((g,i)=>[...g.position.toArray(),g.rotation.y].forEach((v,k)=>expect(v).toBeCloseTo(home[i][k],5)));
  console.info(slots.length,'out',out.map(t=>t.toFixed(1)).join(' '),'home',back.map(t=>t.toFixed(1)).join(' '),'longest reach',reach.toFixed(2),bad,'swung',swung.toFixed(2),'m/s, turned',spun.toFixed(0),'degrees a second');expect(people.violations).toBe(0);expect(swung,'metres a second round with a barrier').toBeLessThan(1.8);expect(spun,'degrees a second with a barrier').toBeLessThan(240);expect(reach,bad).toBeLessThan(.9);
 },60000);
 it('matches the drawings in the shift',()=>{for(const t of ["[-1.5,-.5,.5,1.5].map(x=>slot('mojo',x,-1.4,0,1))","slot('mojo',2.65,.3,-Math.PI/2,1),slot('mojo',2.65,1.3,-Math.PI/2,1)","slot('mojo',2.65,2.3,-Math.PI/2,1),slot('mojo',-2.65,.3,Math.PI/2,1),slot('mojo',-2.65,1.3,Math.PI/2,1)","[2.9,.625,-1.65].map(z=>slot('met',1.45,z,Math.PI/2,2.25)),slot('met',2.575,-2.8,0,2.25)","slot('met',3.7,.625,-Math.PI/2,2.25),slot('met',3.7,2.9,-Math.PI/2,2.25)"])expect(source).toContain(t);expect(PIT_DOLLY.yaw).toBe(-E);});
});
