import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import * as T from 'three';
import {RestockHints} from '../src/site-service/restock-advice';
import {RestockShift} from '../src/site-service/restock-shift';
import {ManualForklift} from '../src/plant/manual-forklift';
import {F25} from '../src/plant/forklift-motion';
import {SEAT_EYE} from '../src/plant/seat-eye';
import {CrewTurn} from '../src/plant/crew-turn';
import {RestockYard} from '../src/site-service/restock-yard';
import {HOME} from '../src/site-service/restock-crew';
import {END_ON,LOW_LIFT,PICK_Z,carryLegs} from '../src/site-service/restock-plan';
import {DriveControls} from '../src/plant/drive-controls';
import {ReverseView} from '../src/plant/reverse-view';
import {LeanOut} from '../src/plant/lean-out';
import {Guide} from '../src/site-service/restock-yard';
import {DT,play} from './restock-play';
import {BLIND,blindBehind,dropFor} from '../src/site-service/restock-plan';

beforeEach(()=>{vi.stubGlobal('window',new EventTarget());vi.stubGlobal('document',new EventTarget());});
afterEach(()=>{vi.unstubAllGlobals();});
/** The real shared controls, worked by the key and touch events a player makes. */
function player(){
 const send=(to:EventTarget,type:string,data:object)=>to.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
 const plain={classList:{add(){},remove(){},toggle(){}}},part={...plain,children:[plain,plain],style:{setProperty(){}},dataset:{},setAttribute(){},querySelector:()=>null,setPointerCapture(){},getBoundingClientRect:()=>({top:0,height:100})};
 let act='';
 const button={...part,get dataset(){return {ptHold:act};},closest:(q:string)=>q==='.pt-lift'&&(act==='up'||act==='down')?part:null};
 const root=Object.assign(new EventTarget(),{classList:{contains:()=>false},closest:(q:string)=>q==='[data-pt-hold]'?button:null,querySelector:(q:string)=>q==='.pt-lift'?part:null});
 const controls=new DriveControls(root as never,new EventTarget() as never,new EventTarget() as never,new AbortController().signal,{driving:()=>true,manual(){},press(){},escape(){},leaving(){}});
 const key=(type:string,k:string)=>send(window,type,{key:k,code:'Key'+k.toUpperCase()});
 return {controls,down:(k:string)=>key('keydown',k),up:(k:string)=>key('keyup',k),
  touch:(name:string)=>{act=name;send(root,'pointerdown',{pointerId:7,pointerType:'touch',clientX:0,clientY:name==='down'?75:25});},
  lift:()=>send(window,'pointerup',{pointerId:7})};
}

const HOME_AT=PICK_Z+HOME;
// Use the real update, input, camera and collision code without mounting WebGL or playing audio.
function delivery(z=HOME_AT,height=.236){
 // The lorry in and the first pallet at the edge of its lowered lift. The forks are right home at HOME_AT.
 const yard=new RestockYard(),{motion,crew}=yard;motion.pose.z=z;motion.pose.fork=height;Object.assign(crew.lorry,{offset:0,hinge:0,doors:1,lift:LOW_LIFT,here:true});Object.assign(crew.pallets[0],{x:0,y:LOW_LIFT,z:PICK_Z,where:'lift'});yard.offer(0);
 const camera=new T.PerspectiveCamera(48,390/844,.08,120);
 const fork=Object.assign(Object.create(ManualForklift.prototype),{sync(){},sound(){},seated:true,seatedActor:{root:{},reachingOut:0,setFirstPerson(){}}});
 const hands=player();
 const shift=Object.assign(Object.create(RestockShift.prototype),{
  controls:hands.controls,creep:false,yard,turn:new CrewTurn(),loops:new Map(),finale:null,still:0,watch:0,phaseAge:0,crewRest:0,asked:0,staged:0,skipper:{},quality:{frame(){}},site3d:{frame(){}},root:{dataset:{}},draw(){},hum(){},
  back:new ReverseView(),out:new LeanOut(),guide:new Guide(),marks:{draw(){}},middle:new T.Vector3(),camera,fork,hints:new RestockHints(),time:2,carryView:0,view:'chase',stageIndex:0,
  room:{stores:{truck:{}},pallets:{'pop-1':{at:{in:'slot'}}},jobs:{one:{picked:true}}},job:'one',
  renderer:{render(){}},audio:{playYard(){}},chat:{at(){}},publish(){}
 });
 shift.phaseTo('pickup','Line up');
 const tick=(frames=1)=>{for(let i=0;i<frames;i++)shift.update(1/60)};
 return {shift,motion,tick,camera,hands};
}
it('clears a real obstruction when reversing away',()=>{
 const {shift,tick,hands}=delivery(4);Object.assign(shift.yard.crew.pallets[1],{x:0,y:0,z:.6,where:'bay'});
 const hint=()=>shift.hints.text(shift.time,shift.note,shift.waitingEntry,false);
 hands.down('w');tick(60);expect(hint()).toContain('in the way');
 hands.up('w');hands.down('s');tick(12);expect(hint()).not.toContain('in the way');
});
for(const control of ['keyboard','touch'])it('keeps '+control+' lift through pickup until release',()=>{
 const {shift,tick,motion,hands}=delivery();
 if(control==='keyboard')hands.down('r');else hands.touch('up');
 tick(45);expect(motion.carrying).toBe(true);expect(motion.pose.fork).toBeGreaterThan(.40);
 hands.up('r');hands.lift();const h=motion.pose.fork;tick(10);expect(motion.pose.fork).toBe(h);
 hands.down('r');expect(shift.readInput().lift).toBe(1);shift.phaseTo('clear');expect(shift.readInput().lift).toBe(0);
});
for(const loaded of [false,true])it.each([
 {key:'z',button:'shift-left',sign:1},
 {key:'c',button:'shift-right',sign:-1},
])((loaded?'loaded':'empty')+' F25 moves $button relative to the driver',({key,button,sign})=>{
 for(const touch of [false,true]){
  const {shift,motion,tick,hands}=delivery(loaded?HOME_AT:4.6);
  if(loaded){hands.down('r');tick(45);hands.up('r');}
  expect(motion.carrying).toBe(loaded);
  const startX=shift.cargo.x;
  if(touch)hands.touch(button);else hands.down(key);
  tick(10);
  // This fixture faces -Z, so driver-left (+shift) moves a held pallet toward -X.
  expect.soft(motion.pose.shift*sign,touch?button:key).toBeGreaterThan(0);
  expect(shift.cargo.x-startX).toBeCloseTo(loaded?-motion.pose.shift:0,6);
  hands.up(key);hands.lift();
  const held=motion.pose.shift;tick(10);
  expect(motion.pose.shift).toBe(held);
 }
});
for(const view of ['cab','forks'])it('frames '+view+' working points between portrait overlays',()=>{
 for(const z of [3.7,2.5,HOME_AT]){
  const {shift,camera,tick}=delivery(z);shift.view=view;tick();camera.updateMatrixWorld();
  const inside=(side:number,ahead:number,y:number)=>{
   const q=new T.Vector3(-side,y,z-ahead).project(camera);
   expect(Math.abs(q.x),JSON.stringify({view,z,side,ahead,q})).toBeLessThan(.97);
   expect(q.y).toBeGreaterThan(-.61);expect(q.y).toBeLessThan(.53);expect(Math.abs(q.z)).toBeLessThan(1);
  };
  // From the seat the wheel and the dash are in front of the pocket mouths, so the cab view has the tips; the forks view has both.
  for(const side of [-END_ON.tineAt,END_ON.tineAt])for(const ahead of view==='cab'?[F25.tip]:[F25.face,F25.tip])inside(side,ahead,.236);
  // This machine faces -Z: its eye is in the seat, not out beside the wheel.
  if(view==='cab')expect(camera.position.distanceTo(new T.Vector3(0,SEAT_EYE.y,z-SEAT_EYE.ahead)),'eye in the seat at '+z).toBeLessThan(.2);
 }
});
it('hands the wheel back with a message when the crew are lost, and their button works again',()=>{
 const {shift,tick,motion}=delivery(4.6);shift.turn.press('crew-whole');shift.assist={lost:true,next:()=>({throttle:0,steer:0,lift:0})};
 tick();expect(shift.turn.on).toBe(false);expect(shift.hints.text(shift.time,shift.note,shift.waitingEntry,false)).toBe('The crew cannot find a clear way from here. Move a little and ask again.');
 // The player has the machine, and the crew can be asked again.
 expect(shift.canDrive).toBe(true);expect(shift.turn.press('crew-whole')).not.toBe(null);for(let i=0;i<60*25&&!motion.carrying;i++)tick();expect(motion.carrying).toBe(true);
});

it('keeps the eye in the seat and the hands in the picture at every fork height',()=>{
 for(const aspect of [390/844,844/390])for(let f=.1;f<=2;f+=.1){const {shift,camera,motion}=delivery(4.6,f);let hidden=false;Object.assign(shift.fork,{setOperatorVisible(on:boolean){if(!on)hidden=true;}});camera.aspect=aspect;shift.view='cab';shift.look(0);
  expect(motion.pose.fork).toBeCloseTo(f);expect(camera.position.distanceTo(new T.Vector3(0,SEAT_EYE.y,4.6-SEAT_EYE.ahead)),aspect.toFixed(2)+' at '+f.toFixed(1)).toBeLessThan(.2);expect(hidden,'hands put away').toBe(false);}
});
/** Real seconds from START until the lorry is in and open, on a phone that shows this many pictures a second. */
function arrival(pictures:number){
 const {shift}=delivery(),yard=new RestockYard(),raw=1/pictures;Object.assign(shift.fork,{stop(){},setOperatorVisible(){}});Object.assign(shift,{yard,crewDid:(e:{do:string})=>{if(e.do==='open')shift.phaseTo('ready');},keepGoing(){},hand(){}});
 yard.crew.call();shift.phaseTo('opening');let t=0;for(;shift.phase!=='ready'&&t<600;t+=raw)shift.update(Math.min(.05,raw),raw);return t;
}
it('after START the lorry comes in as quickly on a slow phone as on a fast one',()=>{
 const fast=arrival(60);expect(fast).toBeGreaterThan(10);expect(fast).toBeLessThan(30);
 for(const pictures of [20,10,5,2])expect(Math.abs(arrival(pictures)-fast),pictures+' pictures a second').toBeLessThan(1.5);
});
it('and the player’s own driving stays gentle there',()=>{
 const {shift,motion,hands}=delivery(4);shift.still=0;hands.down('s');shift.update(.05,.5);const z=motion.pose.z;shift.update(.05,.5);expect(Math.abs(motion.pose.z-z)).toBeLessThan(.12);hands.up('s');
});
// The lorry shuts up while the last pallet is still on its way to the bar: a long drive now.
for(const phase of ['carry','clear','store'])it('has the lorry shut once and not again while the last pallet is in '+phase,()=>{
 const {shift}=delivery(-1);const orders:object[]=[];shift.yard.motion.pose.x=-15;shift.yard.hand();Object.assign(shift.yard.crew.pallets[0],{x:-17,where:'bay'});
 Object.assign(shift,{phase,stageIndex:3,asked:3,doorsJob:'',order:(o:object)=>{orders.push(o);return 'doors-1';},arriveOrder:()=>true});
 shift.room={stores:{truck:{doors:'loading'}},pallets:{'pop-4':{at:{in:'floor'}}},jobs:{}};
 shift.keepGoing();expect(orders).toHaveLength(1);shift.keepGoing();expect(orders).toHaveLength(1);
 // Colin has shut it, and the driver is not there yet.
 shift.room.stores.truck.doors='driving';shift.doorsJob='';shift.keepGoing();expect(orders).toHaveLength(1);
});
for(const view of ['chase','cab'])it('looks the way it is going when the pallet is backed across the site, in '+view+' view',()=>{
 const {shift,tick,motion,hands,camera}=delivery();shift.view=view;hands.down('r');tick(60);hands.up('r');expect(motion.carrying).toBe(true);shift.view=view;shift.phase='carry';
 const facing=()=>{shift.look(1/60);const d=new T.Vector3();camera.getWorldDirection(d);return d.z*Math.cos(motion.pose.heading)+d.x*Math.sin(motion.pose.heading);};
 expect(facing()).toBeGreaterThan(0);hands.down('s');for(let i=0;i<300;i++){tick();shift.look(1/60);}expect(shift.back.on).toBe(true);expect(facing()).toBeLessThan(-.5);
});
// The real pictures along the real way, the pallet on, both ways up and in both views.
for(const [name,aspect] of [['upright',390/844],['sideways',844/390]] as const)for(const view of ['cab','chase'])it('has the arrow in the picture all the way to the bar, bends as well: '+name+' '+view,()=>{
 const {shift,camera,motion}=delivery();let drawn:{x:number;z:number}|null=null,all=0,out=0;Object.assign(shift,{view,phase:'carry',carryView:1,marks:{draw:(w:typeof drawn)=>{drawn=w;}}});camera.aspect=aspect;motion.carrying=true;
 const [back]=carryLegs(0)[0];shift.back.on=true;shift.back.look(1,true);let gone=0;
 back.path.forEach((p,i)=>{if(!i||i>=back.path.length-1)return;const a=back.path[i-1],b=back.path[i+1],h=Math.atan2(b.x-a.x,b.z-a.z)+Math.PI;gone+=Math.hypot(p.x-a.x,p.z-a.z);if(gone<3)return;Object.assign(motion.pose,{x:p.x-Math.sin(h)*F25.frontAxle,z:p.z-Math.cos(h)*F25.frontAxle,heading:h,fork:.3,speed:-1});
  shift.back.on=true;shift.look(1/60);all++;const v=drawn&&new T.Vector3(drawn.x,.05,drawn.z).project(camera);if(!v||v.z>1||Math.abs(v.x)>.9||v.y<-.5||v.y>.7)out++;});
 console.log(name,view,'out of the picture',out,'of',all);expect(all).toBeGreaterThan(50);expect(out/all).toBeLessThan(.12);
});

// Four whole trips, looked at as they are driven: always something on the screen that says where to go.
for(const [name,aspect] of [['upright',390/844],['sideways',844/390]] as const)for(const view of ['cab','chase'])it('always tells them where to go with a pallet on: '+name+' '+view,()=>{
 const {shift,camera}=delivery();let arrow:{x:number;z:number}|null=null,bay:{x:number;z:number}|null=null;Object.assign(shift,{view,still:0,publish(){},marks:{draw:(w:typeof arrow,b:typeof bay)=>{arrow=w;bay=b;}}});camera.aspect=aspect;
 const inside=(o:{x:number;z:number}|null)=>{if(!o)return false;const v=new T.Vector3(o.x,.05,o.z).project(camera);return v.z<1&&Math.abs(v.x)<.97&&Math.abs(v.y)<.97;},/* and not under the stick or the buttons */clear=(o:{x:number;z:number}|null)=>{if(!inside(o))return false;const v=new T.Vector3(o!.x,.05,o!.z).project(camera);return aspect>1?v.y>.05||v.x>-.6&&v.x<.33:v.y>-.48;};
 let n=0,all=0,gap=0,worst=0,where='',none=0,wrong=0;play(f=>{
  const y=f.yard,p=y.motion.pose;if(f.phase!=='carry'){gap=0;return;}
  if(shift.yard!==y)shift.yard=y;shift.phase='carry';shift.stageIndex=y.index;shift.carryView=1;const tall=y.motion.carrying&&blindBehind(p.fork)>BLIND;shift.back.drive(DT,p.speed,tall,0);if(++n%4)return;
  shift.look(DT*4);all++;if(arrow){const at=arrow as {x:number;z:number;yaw:number;reverse:boolean},go=Math.cos(at.yaw-p.heading);if(at.reverse&&go>.3)wrong++;}if(clear(arrow)||inside(bay)||y.crew.sign){gap=0;return;}
  none++;gap+=DT*4;if(gap>worst){worst=gap;where=[p.x,p.z,p.heading,p.speed].map(v=>v.toFixed(2)).join();}
 });
 console.log(name,view,'nothing to go by',none,'of',all,'longest',worst.toFixed(2),'s at',where,dropFor(0).id);expect(all).toBeGreaterThan(400);expect(none).toBe(0);expect(wrong,'arrow telling them to come back while they still have to back up').toBe(0);
},120000);
