import {readFileSync,writeFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ManualForklift} from '../src/plant/manual-forklift';
import {articulateF25Controls} from '../src/plant/f25-cab-controls';
import {F25,STILLAGE,type ForkPose} from '../src/plant/forklift-motion';
/** Where the driver looks from. Written out, so moving the constant cannot move the test. */
const SEAT=new T.Vector3(0,1.86,-.24),HEAD=.2;
const SCREENS=[['desktop',1.6,1],['sideways phone',844/390,1],['upright phone',390/844,1.24],['upright phone, wide jobs',390/844,1.35]] as const;
const pose=(fork:number,over:Partial<ForkPose>={}):ForkPose=>({x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork,tilt:0,shift:0,...over});
const machine=(reachingOut=0)=>{const shown:boolean[]=[];return {shown,fork:Object.assign(Object.create(ManualForklift.prototype),{seated:true,seatedActor:{root:{visible:true},reachingOut,setFirstPerson:(on:boolean)=>shown.push(on)}}) as ManualForklift};};
const look={yaw:0,pitch:0,zoom:1};
describe('the driver\'s eye and the forks going up',()=>{
 for(const [name,,far] of SCREENS)for(const back of [0,.3,1])it(name+(back?back<1?', turning to look back':', looking back':', looking forwards')+': the head stays in the seat from the floor to full height',()=>{
  for(const reach of [0,1]){const {fork,shown}=machine(reach);let last:T.Vector3|null=null;
   for(let f=F25.minTop;f<=F25.maxTop+.001;f+=.01){const v=fork.view('cab',pose(f),look,0,far,back),from=v.eye.distanceTo(SEAT);
    // Round over the shoulder the head is .26 m further back than looking forwards.
    expect(from,'metres out of the seat with the forks at '+f.toFixed(2)).toBeLessThan(back?.36:HEAD);if(last)expect(v.eye.distanceTo(last),'moved by the forks at '+f.toFixed(2)).toBeLessThan(.002);last=v.eye.clone();}
   expect(shown.every(Boolean),'only the arms are drawn from the seat').toBe(true);}
 });
 for(const [name,,far] of SCREENS)it(name+': leaning out past a load, the head does not go up with it',()=>{
  const {fork}=machine(),low=fork.view('cab',pose(.3),look,1,far).eye;for(let f=.3;f<=F25.maxTop;f+=.05){const e=fork.view('cab',pose(f),look,1,far).eye;expect(e.distanceTo(low),'at '+f.toFixed(2)).toBeLessThan(.002);}
 });
 it('a load going up on a sideways phone does not go up behind the words along the top',()=>{
  // Two lines of Jim take the top 50 of 390. The dolly's barriers stand .35 and .75 m above its foot, half a dolly ahead of the fork heel.
  const {fork}=machine(),z=F25.face+STILLAGE.hz,high:string[]=[];let top=390;
  for(const carry of [.25,.5,.75,1])for(let f=.3;f<=1.7;f+=.1){const v=fork.view('cab',pose(f),look,carry,1),c=new T.PerspectiveCamera(v.fov,844/390,.05,200);c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld(true);
   for(const up of [.35,.75]){const y=(1-new T.Vector3(0,f-STILLAGE.slab+up,z).project(c).y)/2*390;top=Math.min(top,y);if(y<56)high.push(`lean ${carry} forks ${f.toFixed(1)}: ${y.toFixed(0)}`);}}
  if(process.env.TIPS)console.log('highest stock on the screen',top.toFixed(0));expect(high).toEqual([]);
 });
 it('the look follows the forks gently, and is back where it was when they come down',()=>{
  for(const [name,,far] of SCREENS)for(const carry of [0,1]){const {fork}=machine(),dir=(f:number)=>{const v=fork.view('cab',pose(f),look,carry,far);return v.target.clone().sub(v.eye).normalize();};let fastest=0;
   for(let f=F25.minTop;f<F25.maxTop-.01;f+=.01)fastest=Math.max(fastest,dir(f).angleTo(dir(f+.01))/.01*F25.liftSpeed);
   expect(T.MathUtils.radToDeg(fastest),name+' degrees a second at full lift').toBeLessThan(20);
   expect(T.MathUtils.radToDeg(dir(.3).angleTo(dir(.32))),name+' for a small nudge at travel height').toBeLessThan(.5);
   const before=dir(.3);dir(1.6);expect(dir(.3).angleTo(before)).toBeLessThan(1e-6);}
 });
 it('turns and leans with the machine on a slope, still in the seat',()=>{
  for(const f of [.2,1.4]){const {fork}=machine(),p=pose(f,{x:3,z:-2,heading:1.1}),lie={y:.6,pitch:.09,roll:-.04};Object.assign(fork,{lie});const e=fork.view('cab',p,look,0,1).eye,seat=SEAT.clone().applyEuler(new T.Euler(-lie.pitch,p.heading,lie.roll,'YXZ')).add(new T.Vector3(p.x,lie.y,p.z));expect(e.distanceTo(seat)).toBeLessThan(.02);}
 });
});
/** The real model, with its mast moved the way the game moves it. */
async function truck(){
 const b=readFileSync('public/assets/models/forklifts/counterbalance.glb'),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''),root=g.scene,n=(k:string)=>root.getObjectByName(k)!;articulateF25Controls(n('F25'));root.traverse(o=>{if(o instanceof T.Mesh)for(const m of [o.material].flat())m.side=T.DoubleSide;});
 const rail=n('SlideRails'),carriage=n('Carriage'),y=[rail.position.y,carriage.position.y];
 return {root,tines:n('Tines'),lift(f:number){const off=f-F25.restTop,r=Math.max(0,off)/2;rail.position.y=y[0]+r;carriage.position.y=y[1]+off-r;root.updateMatrixWorld(true);}};
}
describe('the fork tips from the seat',()=>{
 // Higher, from about .75 to 1.35 m, the carriage plate is between a seated driver and the tips, on this machine as on a real one:
 // the FORKS view, or the head out of the side, is for that. Going forward through the mast to see them is what this stops.
 it('are in the picture, and not all behind steel, at every height a pallet is picked up off the floor or a lowered tail lift',async()=>{
  const t=await truck(),ray=new T.Raycaster(),lines:string[]=[],part=(o:T.Object3D|null):boolean=>!!o&&(o===t.tines||part(o.parent));
  for(const [name,aspect,far] of SCREENS)for(let f=.1;f<=1.41;f+=.1){t.lift(f);const v=machine().fork.view('cab',pose(f),look,0,far),c=new T.PerspectiveCamera(v.fov*(aspect<.75?1.22:1),aspect,.05,200);c.position.copy(v.eye);c.lookAt(v.target);c.updateMatrixWorld(true);
   const seen:number[]=[];for(const side of [1,-1]){let hit=0,all=0;for(let z=F25.tip-.45;z<F25.tip-.02;z+=.04)for(const x of [-.03,0,.03]){all++;const q=new T.Vector3(side*.29+x,f+.004,z),s=q.clone().project(c);if(Math.abs(s.x)>.98||Math.abs(s.y)>.98)continue;const d=q.clone().sub(v.eye),l=d.length();ray.set(v.eye,d.normalize());ray.far=l+.02;const h=ray.intersectObject(t.root,true)[0];if(!h||part(h.object)||h.distance>l-.02)hit++;}seen.push(hit/all);}
   lines.push(`${name} forks ${f.toFixed(1)}: left ${(seen[0]*100).toFixed(0)}% right ${(seen[1]*100).toFixed(0)}% of the last 45 cm`);
  }
  if(process.env.TIPS)writeFileSync(process.env.TIPS,lines.join('\n')+'\n');
  for(const l of lines){if(+l.match(/forks ([\d.]+)/)![1]>.65)continue;const [a,b]=[...l.matchAll(/(\d+)%/g)].map(m=>+m[1]);expect(Math.max(a,b),l).toBeGreaterThan(20);}
 },60000);
});
