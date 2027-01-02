import * as T from 'three';
import {DriveControls,NEW_SHOT,driveGauge} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,crewPad} from '../plant/crew-turn';
import type {ForkInput} from '../plant/forklift-motion';
import type {ForkView} from '../plant/manual-forklift';
import {addBox} from '../forklift/forklift-rigs';
import {BAYS,GROUND_X,LORRY,STILLAGE} from './steelshield-moves';
import {PARK,type SteelDrive} from './steelshield-drive';
import type {TruckForklift} from './truck-forklift';
import './pit-team-shift.css';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const VIEWS:ForkView[]=['chase','cab','forks','top'],NAMES={chase:'CHASE',cab:'CAB',forks:'FORKS',top:'TOP'} as const;
type Host={horn():void;site():void;assist():void;/** the player has touched a control while the crew had it */manual():void;exit():void;leaving():void};
/** What the player sees and holds while driving: the shared pad, the four shared
 * views, one line of guidance and the painted marks. Knows nothing of the rules. */
export class SteelshieldWheel{
 readonly camera=new T.PerspectiveCamera(50,1,.08,160);
 private pad=document.createElement('div');private abort=new AbortController();private controls:DriveControls;private on=false;
 private mode:ForkView='chase';private eye=V(0,6,20);private target=V(0,0,0);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;private carry=0;private time=0;
 private note='';private noteTime=0;private words='';private gauge='';
 private marks=new Map<string,T.Group>();private marker:T.Mesh;private floor:T.Mesh;private fog:T.Fog;
 constructor(private root:HTMLElement,private view:HTMLElement,canvas:HTMLElement,private scene:T.Scene,host:Host){
  this.pad.className='pit-team bl-wheel';this.pad.dataset.driving='true';this.pad.hidden=true;
  this.pad.innerHTML='<header class="pt-head"><button type="button" data-pt="site">Site forks</button><button type="button" data-pt="view" aria-label="Change view">VIEW</button></header><div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'</div>'+crewPad();
  view.append(this.pad);
  new GlassControls(this.pad,{...PIT_GLASS,who:this.root},this.abort.signal);
  this.controls=new DriveControls(view,view,canvas,this.abort.signal,{driving:()=>this.on,manual:()=>{if(this.on&&this.driving?.assistOn){host.manual();this.say('You have the forklift.');}},
   press:act=>{if(!this.on)return;
    if(act==='view'){this.mode=VIEWS[(VIEWS.indexOf(this.mode)+1)%4];this.cut=true;this.controls.resetLook();}
    else if(act==='creep')this.controls.creep=!this.controls.creep;else if(act==='horn')host.horn();else if(act==='assist')host.assist();else if(act==='site')host.site();},
   // The shift itself listens for Escape while it holds the focus.
   escape:()=>{if(this.on&&!this.root.contains(document.activeElement))host.exit();},leaving:()=>host.leaving()});
  // Outlines on the ground and on the lorry bed, the parking box, and an arrow over the job in hand.
  const outline=(key:string,x:number,y:number,z:number,hx:number,hz:number,color:string)=>{const g=new T.Group();for(const s of [-1,1]){addBox(g,[hx*2+.08,.012,.08],[0,0,s*hz],color);addBox(g,[.08,.012,hz*2+.08],[s*hx,0,0],color);}g.position.set(x,y,z);g.visible=false;scene.add(g);this.marks.set(key,g);};
  BAYS.forEach((b,i)=>{outline('ground'+i,GROUND_X,.05,b.z,STILLAGE.hx+.1,STILLAGE.hz+.04,'#ffd34d');outline('lorry'+i,LORRY.x,LORRY.deckY+.012,b.z,STILLAGE.hx-.1,STILLAGE.hz,'#ffd34d');});outline('park',PARK.x,.05,PARK.z,2.3,1.25,'#7fe0ff');
  this.marker=new T.Mesh(new T.ConeGeometry(.2,.42,4),new T.MeshBasicMaterial({color:'#ffd34d'}));this.marker.rotation.x=Math.PI;this.marker.visible=false;scene.add(this.marker);
  // From down here the yard has to go on past the edge of the model.
  this.floor=new T.Mesh(new T.PlaneGeometry(240,240).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#7d8a8b',roughness:.95}));this.floor.position.y=-.16;this.floor.receiveShadow=true;this.floor.visible=false;scene.add(this.floor);
  this.fog=new T.Fog(scene.background instanceof T.Color?scene.background:0x9bb2bd,40,105);
 }
 private driving:SteelDrive|null=null;
 get active(){return this.on;}
 get driverSeat(){return this.on&&this.mode==='cab';}
 begin(d:SteelDrive){this.driving=d;this.on=true;this.pad.hidden=false;this.pad.querySelector<HTMLElement>('.pt-drive')!.hidden=false;this.root.dataset.driving='true';this.cut=true;this.carry=0;this.note='';this.controls.clear();this.controls.resetLook();this.controls.creep=false;this.floor.visible=true;this.scene.fog=this.fog;this.resize();}
 end(){if(!this.on)return;this.on=false;this.driving=null;this.pad.hidden=true;delete this.root.dataset.driving;this.controls.clear();this.floor.visible=this.marker.visible=false;this.scene.fog=null;for(const m of this.marks.values())m.visible=false;}
 read():ForkInput{return this.controls.read();}
 say(text:string,seconds=3.4){this.note=text;this.noteTime=seconds;}
 resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;
  // Upright, the levers fill the bottom of the screen: the picture sits a little higher.
  if(this.camera.aspect<.75)this.camera.setViewOffset(w,h,0,h*.055,w,h);else this.camera.clearViewOffset();this.camera.updateProjectionMatrix();}
 frame(d:SteelDrive,art:TruckForklift,dt:number){
  this.time+=dt;const seen=d.view(),p={...d.motion.pose,x:seen.x-Math.sin(seen.heading)*.78,z:seen.z-Math.cos(seen.heading)*.78,heading:seen.heading,fork:seen.fork+seen.y},narrow=this.camera.aspect<.75;
  const want=d.motion.carrying?1:0;this.carry+=clamp(want-this.carry,-1.8*dt,1.8*dt);const c=this.carry*this.carry*(3-2*this.carry);
  const v=art.view(this.mode,p,this.controls.look,c,narrow?1.24:1);
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(v.eye),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(v.eye);this.wanted.target.copy(v.target);
  const k=this.cut||this.mode!=='chase'?1:1-Math.exp(-dt*6);this.cut=false;this.eye.lerp(v.eye,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);
  const fov=v.fov*(narrow?1.22:1);if(Math.abs(this.camera.fov-fov)>.05){this.camera.fov=T.MathUtils.lerp(this.camera.fov,fov,k);this.camera.updateProjectionMatrix();}
  this.camera.updateMatrixWorld();
  const f=d.focus,t=d.target,drop=f?.kind==='drop'?(d.kind==='unload'?'ground':'lorry')+t:f?.kind==='park'?'park':'';for(const [key,m] of this.marks)m.visible=key===drop;
  this.marker.visible=!!f&&this.mode!=='cab'&&f.kind!=='drop'&&!(f.kind==='pick'&&this.near(d));if(f)this.marker.position.set(f.x,f.y+.55+.09*Math.sin(this.time*3.4),f.z+(f.kind==='mount'?.35:0));this.marker.rotation.y=this.time*1.4;
  this.noteTime-=dt;const words=this.noteTime>0&&this.note?this.note:d.guide();if(words!==this.words){this.words=words;this.pad.querySelector('.pt-step')!.textContent=words;}
  const html=driveGauge({...d.motion.pose,fork:p.fork},d.motion.trimmed,d.assistOn,this.controls.creep);if(html!==this.gauge){this.gauge=html;this.pad.querySelector('.pt-gauge')!.innerHTML=html;}
  const q=(s:string)=>this.pad.querySelector<HTMLButtonElement>('[data-pt='+s+']')!;q('creep').setAttribute('aria-pressed',String(this.controls.creep));
  const label='VIEW · '+NAMES[this.mode];if(q('view').textContent!==label)q('view').textContent=label;q('site').hidden=!d.canCallSite;
 }
 private near(d:SteelDrive){const t=d.target;if(t===null)return true;const e=d.motion.entry(d.boxes[t].at);return e.inserted>-.8&&Math.abs(e.across)<1;}
 dispose(){this.end();this.abort.abort();this.pad.remove();for(const m of [...this.marks.values(),this.marker,this.floor])m.removeFromParent();for(const m of [this.marker,this.floor]){m.geometry.dispose();(m.material as T.Material).dispose();}for(const g of this.marks.values())g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});}
}
