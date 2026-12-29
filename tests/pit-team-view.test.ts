import {existsSync,readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {ManualForklift} from '../src/plant/manual-forklift';
import {BAYS,FENCE_PANELS,GATE,LAYDOWN,LEAF,LEG_START,PARK,PIT_Z,SITE_SOLIDS,TRUCK,assistPlan,carryView,gateSolid,truckSupport} from '../src/barrier/pit-team-plan';
import {PitTeamShift,TALL,corners,insideYard} from '../src/barrier/pit-team-shift';
import {F25,ForkliftAssist,ForkliftMotion,STILLAGE,axle,type StillagePose} from '../src/plant/forklift-motion';
const operator=Object.assign(Object.create(ManualForklift.prototype),{operator:{actors:[{root:{visible:true}}]}});
/** The game opens the picture up on an upright screen. */
const wider=(aspect:number)=>aspect<.75?1.22:1;
/** The game's own camera, for a machine at the origin facing +Z. */
function cab(fork:number,aspect:number,which:'cab'|'forks'='cab',shift=0){
 const pose={x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork,tilt:0,shift},v=ManualForklift.prototype.view.call(operator as unknown as ManualForklift,which,pose,{yaw:0,pitch:0,zoom:1},1,aspect<.75?1.24:1);
 const c=new T.PerspectiveCamera(v.fov*wider(aspect),aspect,.05,200);c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld(true);
 const on=(x:number,y:number,z:number)=>{const p=new T.Vector3(x,y,z).applyMatrix4(c.matrixWorldInverse);if(p.z>-.05)return null;p.applyMatrix4(c.projectionMatrix);return Math.abs(p.x)<1&&Math.abs(p.y)<1?p:null;};
 return {on,eye:v.eye};
}
describe('Cab view with a load on',()=>{
 for(const [name,aspect] of [['desktop',1.6],['sideways phone',844/390],['upright phone',390/844]] as const)for(const fork of [.3,1.4])it(name+' at fork height '+fork+' shows the load and the way ahead past the mast',()=>{
  const {on,eye}=cab(fork,aspect),floor=fork-STILLAGE.slab,near=F25.face,far=F25.face+2*STILLAGE.hz;
  // Right-hand side of the load, its far wheel, and clear ground ahead beside it.
  expect(on(-STILLAGE.hx,floor+.5,(near+far)/2),'side of the load').not.toBeNull();expect(on(-STILLAGE.hx+.06,floor+.06,far-.1),'far wheel').not.toBeNull();
  for(const z of [5,8,14])expect(on(-1.6,0,z),'ground '+z+' m ahead').not.toBeNull();expect(on(-1.6,eye.y,400),'horizon').not.toBeNull();
  // The mast stands at the left edge at most, never across the load.
  let seen=0,all=0;for(let y=.2;y<2.3;y+=.1)for(const z of [1.1,1.25,1.4])for(const x of [-.45,.45]){all++;const p=on(x,y,z);if(p){seen++;expect(p.x).toBeLessThan(-.55);}}
  expect(seen/all).toBeLessThan(.4);
  // Home in the channels, the near one still shows the tine going in. An upright
  // phone is too narrow for that and the way ahead: there the FORKS view has it.
  if(aspect>1)expect(on(-.38,fork-.03,near),'near channel mouth').not.toBeNull();
 });
});
// Lifted off the ground the tines are inside the channels, out of sight from
// anywhere. What the player can be shown is the machine hard up to the channel
// mouths, the load, and the floor it is about to cross.
describe('Forks view with a load on',()=>{
 for(const [name,aspect] of [['desktop',1.6],['sideways phone',844/390],['upright phone',390/844]] as const)for(const fork of [.3,1.4])it(name+' at fork height '+fork+' shows the channel mouths, the whole load and the way ahead',()=>{
  const {on}=cab(fork,aspect,'forks'),floor=fork-STILLAGE.slab,near=F25.face,far=F25.face+2*STILLAGE.hz;
  // In the picture, and not squeezed against its edge.
  const mouth=on(-.38,fork-.03,near);expect(mouth,'near channel mouth').not.toBeNull();expect(Math.abs(mouth!.x),'near channel mouth from the edge').toBeLessThan(.85);
  for(const z of [near,far])for(const y of [.06,.9])expect(on(-STILLAGE.hx,floor+y,z),'load '+y+' '+z).not.toBeNull();
  for(const z of [4,6,10])for(const x of [0,-1.3])if(x||z>4)expect(on(x,0,z),'ground '+x+' '+z).not.toBeNull();
 });
});
describe('Forks view with a load slid across',()=>{
 for(const [name,aspect] of [['desktop',1.6],['sideways phone',844/390],['upright phone',390/844]] as const)for(const shift of [-.14,.14])it(name+' keeps the load in the same place on screen at shift '+shift,()=>{
  const still=cab(.3,aspect,'forks').on,slid=cab(.3,aspect,'forks',shift).on,floor=.3-STILLAGE.slab;
  for(const z of [F25.face,F25.face+2*STILLAGE.hz]){const a=still(-STILLAGE.hx,floor+.5,z)!,b=slid(-STILLAGE.hx+shift,floor+.5,z)!;expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeLessThan(.001);}
 });
});
describe('Following camera in the yard',()=>{
 type Pose=ForkliftMotion['pose'];
 const camera=(pose:Pose,aspect:number)=>{const v=ManualForklift.prototype.view.call(operator as unknown as ManualForklift,'chase',pose,{yaw:0,pitch:0,zoom:1},0,aspect<.75?1.24:1);insideYard(v.eye,v.target,TALL,corners(pose));return v;};
 const inside=(q:T.Vector3)=>TALL.find(b=>Math.abs(q.x-b.x)<b.hx&&Math.abs(q.z-b.z)<b.hz&&q.y<b.y1!)?.id;
 /** What stands between the lens and the body, low at the back included. */
 const between=(v:{eye:T.Vector3},pose:Pose)=>{for(const [dx,dz,y] of [[0,0,.6],[F25.half,F25.rear,.2],[-F25.half,F25.rear,.2]]){const c=Math.cos(pose.heading),n=Math.sin(pose.heading),p=new T.Vector3(pose.x+dx*c+dz*n,y,pose.z-dx*n+dz*c);for(let u=0;u<1;u+=.04){const s=inside(v.eye.clone().lerp(p,u));if(s)return s;}}return undefined;};
 /** What fills the bottom middle of the picture, where a roof once hid the drive. */
 const under=(v:{eye:T.Vector3;target:T.Vector3;fov:number},aspect:number)=>{const look=v.target.clone().sub(v.eye).normalize(),side=new T.Vector3().crossVectors(look,new T.Vector3(0,1,0)).normalize(),low=look.applyAxisAngle(side,-T.MathUtils.degToRad(v.fov*(aspect<.75?1.22:1)*.5));if(low.y<0)for(let y=v.eye.y;y>.1;y-=.1){const s=inside(v.eye.clone().addScaledVector(low,(v.eye.y-y)/-low.y));if(s)return s;}return undefined;};
 it('never has a cabin, a van or the stage in the way, wherever the forklift is driven or turned',()=>{
  const yard=new ForkliftMotion(0,0,0),bad:string[]=[];let tried=0,low=0;expect(TALL.map(s=>s.id)).toEqual(expect.arrayContaining(['crew-office-cabin','crew-welfare-cabin','festival-coffee-van','festival-burger-van','stage']));
  for(const aspect of [1.6,390/844])for(let x=-16;x<=10;x+=.5)for(let z=-17.5;z<=14;z+=.75)for(let h=0;h<6.28;h+=.26){
   const pose={x,z,heading:h,speed:0,steer:0,roll:0,fork:.15,tilt:0,shift:0};if(yard.overlap(pose,SITE_SOLIDS,null)>.02)continue;tried++;
   const v=camera(pose,aspect),s=between(v,pose);if(s)bad.push(s+' '+[x,z,h].map(k=>k.toFixed(2)));if(under(v,aspect))low++;
  }
  expect(tried).toBeGreaterThan(5000);expect(bad.slice(0,6)).toEqual([]);
  // Hard against a cabin a corner of it may show below the machine, nothing more.
  expect(low/tried).toBeLessThan(.01);
 });
 it('shows no roof under the forklift anywhere on the four drives of the job',()=>{
  const seen:string[]=[];let looked=0;
  for(const leg of ['unload','collect','bring','load'] as const){
   const m=new ForkliftMotion(PARK.x,PARK.z,PARK.yaw),solids=[...SITE_SOLIDS,...gateSolid(true)],deck=leg==='unload'||leg==='load'?[truckSupport(TRUCK.z)]:[];let s:StillagePose={...LEG_START[leg]};
   for(const part of ['fetch','deliver','park'] as const){const a=new ForkliftAssist(assistPlan(leg,part,s,axle(m.pose)));let n=0;for(;n<8400&&!a.done;n++){s=m.step(a.input(m,s,1/60),1/60,solids,deck,s).stillage!;
    if(n%12===0)for(const aspect of [1.6,390/844]){looked++;const v=camera(m.pose,aspect),b=between(v,m.pose)??under(v,aspect);if(b)seen.push([leg,part,b,m.pose.x.toFixed(1),m.pose.z.toFixed(1),m.pose.heading.toFixed(2)].join(' '));}}expect(a.done,leg+' '+part).toBe(true);}
  }
  expect(looked).toBeGreaterThan(1000);expect(seen.length+' '+seen.filter((_,i)=>i%8===0).slice(0,8).join(' | ')).toBe('0 ');
 });
});
describe('Following camera on the move',()=>{
 it('glides past cabins and roofs without a jump, however far out the player has zoomed',()=>{
  for(const zoom of [1,1.9])for(const pitch of [0,.6]){let last:T.Vector3|null=null,worst=0;
   // Backing out from the stores to beside the cabins, 2 cm at a time.
   for(let x=-3;x>=-14;x-=.02){const pose={x,z:-12.2,heading:1.571,speed:0,steer:0,roll:0,fork:.15,tilt:0,shift:0},v=ManualForklift.prototype.view.call(operator as unknown as ManualForklift,'chase',pose,{yaw:0,pitch,zoom},0,1);insideYard(v.eye,v.target,TALL,corners(pose));if(last)worst=Math.max(worst,last.distanceTo(v.eye));last=v.eye.clone();}
   expect(worst,'zoom '+zoom+' pitch '+pitch).toBeLessThan(.25);}
 });
});
describe('Cab view on the way in',()=>{
 it('keeps both fork tips in sight from the floor to deck height, and leans no faster than the forks go in',()=>{
  const see=(fork:number,carry:number,aspect:number)=>{const v=ManualForklift.prototype.view.call(operator as unknown as ManualForklift,'cab',{x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork,tilt:0,shift:0},{yaw:0,pitch:0,zoom:1},carry,aspect<.75?1.24:1),c=new T.PerspectiveCamera(v.fov*wider(aspect),aspect,.05,200);c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld(true);return {eye:v.eye,at:(x:number,y:number,z:number)=>new T.Vector3(x,y,z).project(c)};};
  for(const aspect of [1.6,844/390,390/844])for(let f=.1;f<=1.35;f+=.05){const v=see(f,0,aspect);for(const x of [-.38,.38]){const p=v.at(x,f,F25.tip);expect(Math.max(Math.abs(p.x),Math.abs(p.y)),aspect.toFixed(2)+' at '+f.toFixed(2)).toBeLessThan(1);}}
  const lean=(inserted:number)=>(PitTeamShift.prototype as any).lean.call({motion:{carrying:false,entry:()=>({across:0,yaw:0,level:0,inserted})},stillage:{}});
  expect(lean(0)).toBe(0);expect(lean(1.05)).toBe(1);for(let u=0;u<1;u+=.05)expect(lean(u+.05)-lean(u)).toBeLessThan(.06);
 });
});
describe('Bolting camera',()=>{
 const proto=PitTeamShift.prototype as any;
 for(const bay of BAYS)for(const aspect of [1.6,844/390,390/844])it('bay '+bay+' at '+aspect.toFixed(2)+' looks past the crew at the bolt and the hand on the ratchet',()=>{
  const slot={x:bay,z:PIT_Z},me=Object.assign(Object.create(proto),{camera:{aspect},controls:{look:{yaw:0,pitch:0,zoom:1}}}),v=me.boltView(slot),c=new T.PerspectiveCamera(v.fov*wider(aspect),aspect,.05,200);c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld(true);
  // Inside the pit: between the stage and the barrier line, and short of the end fence.
  expect(v.eye.x).toBeLessThan(4.7);expect(v.eye.z).toBeGreaterThan(-3.3);
  for(const [x,y,z] of [[bay-.5,.62,PIT_Z-.05],[bay-.48,.62,PIT_Z-.26]]){const q=new T.Vector3(x,y,z),p=q.clone().project(c);expect(Math.abs(p.x),'across').toBeLessThan(.6);expect(Math.abs(p.y),'up').toBeLessThan(.45);
   // Neither person's body, half a metre wide, comes between.
   for(const [px,pz] of [[-.7,-.66],[.38,.44]])expect(new T.Line3(new T.Vector3(v.eye.x,0,v.eye.z),new T.Vector3(x,0,z)).closestPointToPoint(new T.Vector3(bay+px,0,PIT_Z+pz),true,new T.Vector3()).distanceTo(new T.Vector3(bay+px,0,PIT_Z+pz)),'body '+px).toBeGreaterThan(.27);
  }
  const a=new T.Vector3(bay-.5,.62,PIT_Z-.05).project(c),b=new T.Vector3(bay-.48,.62,PIT_Z-.27).project(c);expect(Math.hypot((a.x-b.x)*aspect,a.y-b.y)/2,'ratchet length on screen').toBeGreaterThan(.05);
 });
});
describe('Pit Team carry camera',()=>{
 it('sees the section and both carriers past every fence, from the dolly to each bay',()=>{
  const walls=FENCE_PANELS.map(p=>p.along?[p.x,p.z-p.width/2,p.x,p.z+p.width/2]:[p.x-p.width/2,p.z,p.x+p.width/2,p.z]);walls.push([GATE.x,GATE.z0,GATE.x-LEAF,GATE.z0],[GATE.x,GATE.z1,GATE.x-LEAF,GATE.z1]);
  const way=(a:number[],b:number[])=>Array.from({length:14},(_,i)=>[0,1].map(k=>a[k]+(b[k]-a[k])*i/13));
  for(const bay of BAYS)for(const d of [5.6,7.2]){const path=[...way([LAYDOWN.x,LAYDOWN.z],[LAYDOWN.x,1.8]),...way([LAYDOWN.x,1.8],[bay,1.9]),...way([bay,1.9],[bay,PIT_Z]),...way([bay,PIT_Z],[bay,PIT_Z])];let hidden=0;
   path.forEach(([x,z],i)=>{
    // Carried level, then lowered to the floor in its bay.
    const h=i<42?.75:.75-.7*(i-42)/13;
    // The game's camera eases after its target, so it is a little behind.
    const [q,w]=path[Math.max(0,i-1)],[yaw,up]=carryView({x:q,z:w}),ex=q+Math.sin(yaw)*Math.cos(up)*d,ey=.85+Math.sin(up)*d,ez=w+Math.cos(yaw)*Math.cos(up)*d;
    for(const [ox,oz,y] of [[0,0,h],[-.45,0,h],[.45,0,h],[0,-.5,h],[0,.5,h],[-.6,.5,1.6],[.6,.5,1.6]]){const X=x+ox,Z=z+oz,rx=ex-X,rz=ez-Z;if(walls.some(([a,b,c,e])=>{const sx=c-a,sz=e-b,D=rx*sz-rz*sx;if(Math.abs(D)<1e-9)return false;const t=((a-X)*sz-(b-Z)*sx)/D,u=((a-X)*rz-(b-Z)*rx)/D;return t>0&&t<1&&u>=0&&u<=1&&y+(ey-y)*t<2;}))hidden++;}
   });expect(hidden,'points hidden, bay '+bay+' at '+d).toBeLessThan(4);}
 });
});
describe('Pit Team stock',()=>{
 // A model the shared loader does not carry stopped the whole job opening.
 it('uses only models the loaders really carry, and every file is there',async()=>{
  const {KIT_MODEL_URLS}=await import('../src/truss/kit-bench'),{FESTIVAL_MODEL_URLS}=await import('../src/festival/festival-kit'),{PLACES,STAGE_KIT}=await import('../src/barrier/pit-dressing-solids'),src=readFileSync('src/barrier/pit-team-shift.ts','utf8');
  const ids=[...src.match(/PIT_KIT=\[(.*?)\]/s)![1].matchAll(/'([^']+)'/g)].map(m=>m[1]),there=(url:string)=>existsSync('public/'+url.replace(/^.*?(?=assets\/)/,''));expect(ids.length).toBeGreaterThan(15);
  const fair=FESTIVAL_MODEL_URLS as Record<string,string>,kit=KIT_MODEL_URLS as Record<string,string>;
  for(const id of ids)expect(!!kit[id]&&there(kit[id]),id).toBe(true);for(const id of [...PLACES.map(p=>p[0]),...STAGE_KIT.map(p=>p[0])])expect(!!fair[id]&&there(fair[id]),id).toBe(true);
  for(const id of ['box-3','box-0.5'])expect(existsSync('public/assets/blueprint-kit/models/'+id+'.glb'),id).toBe(true);
 });
});
