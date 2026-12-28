import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {JobSound,type KitFamily} from '../game/job-sound';
import {CrewView,cube,sign} from './crew-view';
import {KIOSK_PARTS,startChippy,buildKiosk,inspectKiosk,startStrike,selectStrike,packKiosk,chippyStars,type KioskPart,type PackBay,type ChippyJob,type ChippyState} from './chippy-state';
import {recordSiteShift} from './site-progression';
const PLY=0xc39b65,NAVY=0x1e3047,ORANGE=0xe96823,STEEL=0xaab5bc;
const BAYS:{id:PackBay;label:string;position:T.Vector3}[]=[{id:'rack',label:'Barrier rack',position:new T.Vector3(-4.15,0,-3.55)},{id:'long',label:'Long kit',position:new T.Vector3(-4.15,0,-.35)},{id:'case',label:'Case bay',position:new T.Vector3(-4.15,0,2.55)}];
function chapterBarrier(g:T.Object3D,x:number,z:number,yaw=0){const panel=new T.Group();panel.position.set(x,0,z);panel.rotation.y=yaw;g.add(panel);
 for(const end of [-.91,.91]){cube(panel,[.44,.08,.56],[end,.04,0],0x242830);cube(panel,[.12,1,.15],[end,.53,0],ORANGE);}
 for(const y of [.23,.91])cube(panel,[1.94,.15,.12],[0,y,0],ORANGE);
 for(let i=0;i<10;i++)cube(panel,[.105,.61,.10],[-.82+i*.182,.55,0],ORANGE);
 for(const x of [-.58,.58])cube(panel,[.39,.117,.025],[x,.93,.075],0xf4ede0,0,.55);
 return panel;
}
function siteLadder(g:T.Object3D,x:number,z:number){
 const ladder=new T.Group();ladder.position.set(x,0,z);g.add(ladder);
 for(const side of [-1,1]){
  for(const dx of [-.23,.23]){const leg=cube(ladder,[.073,1.62,.085],[dx,.81,side*.30],0xeec33f);leg.rotation.x=side*-.23;}
  for(let i=0;i<5;i++)cube(ladder,[.51,.05,.11],[0,.23+i*.29,side*(.43-i*.065)],STEEL,.42);
 }
 cube(ladder,[.61,.09,.28],[0,1.60,0],0x394e53);return ladder;
}
function plywoodPanel(g:T.Object3D,width:number,height:number,x:number,z:number,yaw=0){
 const panel=new T.Group();panel.position.set(x,0,z);panel.rotation.y=yaw;g.add(panel);
 cube(panel,[width,height,.11],[0,height/2,0],PLY,0,.84);
 // Narrow seams and battens make separate sheets legible without oversized bevels.
 for(let dx=-width/2+.59;dx<width/2-.15;dx+=.60)cube(panel,[.015,height,.014],[dx,height/2,.061],0xa68050);
 for(const dx of [-width/2+.05,width/2-.05])cube(panel,[.055,height,.14],[dx,height/2,0],0xae874f);
 return panel;
}
function buildPart(id:KioskPart){const g=new T.Group();
 switch(id){
 case 'barriers':chapterBarrier(g,-1.23,2.32);chapterBarrier(g,.78,2.32);chapterBarrier(g,2.02,1.58,Math.PI/2);chapterBarrier(g,-2.22,1.58,Math.PI/2);break;
 case 'floor':for(let x=-1.5;x<=1.5;x+=1)for(let z=-2.05;z<=.6;z+=.88){cube(g,[.985,.045,.86],[x,.040,z],0xb7a27f);cube(g,[.94,.006,.81],[x,.066,z],0xc5b292);}break;
 case 'frame':for(const x of [-1.95,1.95])for(const z of [-2.4,.55])cube(g,[.09,2.28,.09],[x,1.22,z],0xc99e61);
 for(const z of [-2.4,.55]){cube(g,[4,.15,.12],[0,.13,z],0xae8853);cube(g,[4,.13,.11],[0,2.31,z],0xbf9859);}
 for(const x of [-1.95,1.95]){cube(g,[.12,.15,3.03],[x,.13,-.925],0xae8853);cube(g,[.12,.13,3.03],[x,2.31,-.925],0xbf9859);}break;
 case 'back':plywoodPanel(g,4.04,2.2,0,-2.4);break;
 case 'left':plywoodPanel(g,3.0,2.2,-1.96,-.925,Math.PI/2);break;
 case 'right':plywoodPanel(g,3.0,2.2,1.96,-.925,Math.PI/2);break;
 case 'counter':cube(g,[2.8,.96,.62],[0,.53,.13],PLY);cube(g,[2.92,.10,.72],[0,1.03,.13],0xe7ded0);cube(g,[2.55,.11,.12],[0,.15,.48],NAVY);for(const x of [-.91,0,.91])cube(g,[.025,.85,.01],[x,.56,.445],0xad8654);break;
 case 'fascia':cube(g,[4.55,.27,3.6],[0,2.42,-.93],NAVY);cube(g,[4.36,.04,3.38],[0,2.58,-.93],0x2c4059);for(const x of [-1.55,-.55,.55,1.55])cube(g,[.11,.03,.15],[x,2.265,.53],0xf6eed2);break;
 case 'display':sign(g,'POP-UP STUDIO','#213349','#f2e8d7',2.2,.28,[0,2.455,.885]);const blade=new T.Group();blade.position.set(1.95,1.96,.80);blade.rotation.y=Math.PI/2;cube(blade,[.62,.39,.055],[0,0,0],NAVY);sign(blade,'OPEN','#213349','#fff5d8',.59,.38,[0,0,.04]);g.add(blade);
 for(const x of [-.96,-.32,.32,.96]){cube(g,[.31,.35,.24],[x,1.25,.06],0xeff0df);cube(g,[.22,.09,.20],[x,1.47,.06],0x698fa0);}
 cube(g,[.48,.33,.09],[1.05,1.31,-.22],NAVY);break;
 }
 return g;
}
export class ChippyCrew{
 readonly root:HTMLElement;private view:CrewView;private state:ChippyState;private parts=new Map<KioskPart,T.Group>();private packs=new Map<KioskPart,T.Group>();private ladder:T.Group;private publicLight:T.Mesh;private motion?:{part:KioskPart;returning:boolean;t:number};private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,exit:()=>void,back:()=>void,private job:ChippyJob){
  this.sound=new JobSound(audio);
  this.state=startChippy(job);this.view=new CrewView(host,{title:job==='chippy-build'?'Pop-up Get-In':'Night Strike',department:'CHIPPY CREW',exit,back,width:11.9,height:10.4,className:'chippy-shift'});this.root=this.view.root;const scene=this.view.scene;scene.background=new T.Color(0x9baab6);
  // Shopping-centre setting: porcelain grid, glass rail, fascia lights and clean public aisle.
  cube(scene,[18,.09,17],[0,-.07,0],0xcad0d0,0,.31);
  for(let x=-8;x<=8;x+=.72)cube(scene,[.012,.006,15],[x,-.017,0],0x9da5aa,0,.5);
  for(let z=-7;z<=7;z+=.72)cube(scene,[17,.006,.012],[0,-.016,z],0x9da5aa,0,.5);
  cube(scene,[11.6,.015,2.05],[0,.014,3.85],0xe7e4da,0,.4);
  for(const z of [2.85,4.82])cube(scene,[11.7,.018,.045],[0,.027,z],0xc5a16a);
  sign(scene,'PUBLIC AISLE','#253a50','#fff8e1',2.25,.40,[.22,.042,4.15],true);
  for(const x of [-5.7,5.7]){cube(scene,[.42,3.12,.46],[x,1.56,-4.55],0xe3e3dc,0,.4);cube(scene,[.61,.13,.63],[x,.065,-4.55],STEEL,.6);}
  cube(scene,[11.2,.10,.13],[0,1.18,-4.65],STEEL,.72,.28);
  for(let x=-5.2;x<=5.2;x+=1.3){cube(scene,[.06,1.15,.08],[x,.59,-4.65],STEEL,.5,.25);const glass=new T.Mesh(new T.BoxGeometry(1.23,.83,.035),new T.MeshStandardMaterial({color:0xb7e0ec,transparent:true,opacity:.26,roughness:.12,metalness:.05}));glass.position.set(x+.625,.67,-4.65);scene.add(glass);}
  // Behind the glass is a lower-level shop frontage, giving the concourse depth.
  cube(scene,[11.5,2.5,.18],[0,1.15,-6.00],0x64778b);
  for(const x of [-4.2,-1.4,1.4,4.2]){cube(scene,[2.2,1.55,.07],[x,.91,-5.88],0xc4dae0,0,.26);cube(scene,[2.3,.29,.11],[x,2.05,-5.84],0x344965);for(const dx of [-1.05,1.05])cube(scene,[.055,1.58,.10],[x+dx,.91,-5.84],STEEL,.6);}
  for(const bay of BAYS){cube(scene,[1.48,.035,2.45],[bay.position.x,.035,bay.position.z],0x6b8290);sign(scene,bay.label.toUpperCase(),'#263c50','#f5e3a2',1.55,.42,[bay.position.x,.060,bay.position.z+.98],true);}
  this.ladder=siteLadder(scene,2.75,-.95);this.publicLight=cube(scene,[.22,.16,.13],[2.75,2.6,-1.7],0xffbe44);cube(scene,[.12,2.65,.12],[2.75,1.32,-1.7],STEEL,.4);
  for(const p of KIOSK_PARTS){const group=buildPart(p.id);scene.add(group);this.parts.set(p.id,group);
   const packed=new T.Group();const bay=BAYS.find(b=>b.id===p.pack)!;const i=KIOSK_PARTS.filter(q=>q.pack===p.pack).findIndex(q=>q.id===p.id);
   if(p.pack==='long'){cube(packed,[.98,.075,1.76],[0,.038,0],PLY);cube(packed,[.98,.08,.10],[0,.08,-.45],0x825f3c);}
   else if(p.pack==='case'){cube(packed,[.98,.48,1.02],[0,.24,0],0x2d3743);for(const x of [-.42,.42])cube(packed,[.06,.49,1.03],[x,.25,0],STEEL,.55);}
   else {const b=chapterBarrier(packed,0,0,Math.PI/2);b.scale.set(.62,.62,.62);}
   packed.position.copy(bay.position).add(new T.Vector3(0,p.pack==='long'?.095*i:p.pack==='case'?.50*i:0,0));scene.add(packed);this.packs.set(p.id,packed);
  }
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-action-crew]');if(!b||this.motion)return;const action=b.dataset.actionCrew!,id=b.dataset.id!;
   if(action==='fit'){const next=buildKiosk(this.state,id as KioskPart);if(next.installed.length>this.state.installed.length)this.motion={part:id as KioskPart,returning:false,t:0};this.change(next);}
   else if(action==='inspect')this.change(inspectKiosk(this.state,id as 'clear'|'blocked'));
   else if(action==='select')this.change(selectStrike(this.state,id as KioskPart));
   else if(action==='cancel')this.change({...this.state,selected:null,message:'Choose another installed piece.'});
   else if(action==='pack'){const chosen=this.state.selected,next=packKiosk(this.state,id as PackBay);if(chosen&&next.returned.length>this.state.returned.length)this.motion={part:chosen,returning:true,t:0};this.change(next);}
   else if(action==='next')this.change(startStrike(this.state));
   else if(action==='restart'){this.state=startChippy(job);this.refresh();}
  },{signal:this.view.abort.signal});this.refresh();
 }
 private change(next:ChippyState){if(next.errors>this.state.errors)this.audio.play('invalid');else if(next.phase==='open'&&this.state.phase!=='open'){recordSiteShift('chippy-build',chippyStars(next));this.audio.play('complete');}else if(next.phase==='ready'&&this.state.phase!=='ready'){recordSiteShift('chippy-strike',chippyStars(next));this.audio.play('complete');}else this.audio.play('click');this.state=next;this.refresh();}
 private refresh(){
  const s=this.state;this.root.dataset.phase=s.phase;this.root.dataset.installed=String(s.installed.length);this.root.dataset.returned=String(s.returned.length);this.root.dataset.selected=s.selected||'';this.root.dataset.errors=String(s.errors);
  this.view.label('rank',s.phase==='strike'?'NIGHT SHIFT · BREAKDOWN':'RETAIL FIT-OUT · WORKSHOP');this.view.label('plan',s.phase==='build'?'Build the retail pop-up':s.phase==='inspection'?'Choose where to store the work barriers':s.phase==='open'?'SHOP OPEN · '+chippyStars(s)+'/3 ★':s.phase==='strike'?'Sort removed kit into its return bay':'LOAD-OUT READY · '+chippyStars(s)+'/3 ★');
  this.view.label('count',s.installed.length+'/'+KIOSK_PARTS.length+' FITTED · '+s.returned.length+'/'+KIOSK_PARTS.length+' RETURNED · '+s.errors+' MISTAKES');this.view.label('message',s.message);
  for(const[id,g]of this.parts){if(this.motion?.part===id){g.visible=true;continue;}g.position.set(0,0,0);g.visible=s.installed.includes(id);
   if(id==='barriers'&&s.phase==='open')g.visible=false; // cleared public area during the retail handover; restored for night strike.
  }
  for(const[id,g]of this.packs)g.visible=(s.returned.includes(id)||id==='barriers'&&s.phase==='open')&&this.motion?.part!==id;
  this.ladder.visible=s.phase==='build'||s.phase==='strike';(this.publicLight.material as T.MeshStandardMaterial).color.set(s.phase==='open'||s.phase==='ready'?0x6ce59b:0xf9b642);
  this.view.actions.replaceChildren();this.view.resize();if(this.motion)return;
  if(s.phase==='build'){for(const p of KIOSK_PARTS)if(!s.installed.includes(p.id))this.view.button('fit',p.label,p.id);}
  else if(s.phase==='inspection'){this.view.button('inspect','Store in barrier rack','clear');this.view.button('inspect','Stack at front entrance','blocked');}
  else if(s.phase==='open'){this.view.button('next','Start night strike');this.view.button('restart','Play again');}
  else if(s.phase==='strike'){
   if(s.selected){for(const bay of BAYS)this.view.button('pack',bay.label,bay.id);this.view.button('cancel','Choose another piece');}
   else for(const p of KIOSK_PARTS)if(s.installed.includes(p.id))this.view.button('select','Remove '+p.label,p.id);
  }else this.view.button('restart','Play again');
 }
 /** Timber and ply have no recording of their own; the pallet is the nearest wood. */
 private hear(part:KioskPart){const KIT:Partial<Record<KioskPart,KitFamily>>={barriers:'barrier',floor:'rubber_ramp',display:'flight_case'};this.sound.land(KIT[part]??'pallet',.65);}
 update(dt:number){
  if(this.motion){const m=this.motion;m.t+=dt;const n=Math.min(1,m.t/(this.reduced?.07:.52)),e=n*n*(3-2*n);const g=this.parts.get(m.part)!;
   g.position.set(m.returning?-3.5*e:-3.5*(1-e),Math.sin(Math.PI*n)*.22,0);
   if(n===1){this.hear(m.part);this.motion=undefined;this.refresh();}
  }
  this.view.render();
 }
 destroy(){this.sound.dispose();this.view.destroy();}
}
