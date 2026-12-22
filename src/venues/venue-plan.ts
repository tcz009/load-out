/** Deterministic game-scale venue layouts. Never real event or structural plans. */
import {makeRng} from '../game/rng';
import {FIELD_LAYOUT,MAIN,LOUNGE,type Placement,type Vec} from '../festival/festival-layout';
import type {FleetCode} from '../render/fleet-glb';
export type VenueFamily='stadium'|'park'|'field'|'arena'|'expo';
export type VenueTask={id:string;phase:string;label:string;kitId:string|null;parts:Placement[];target:Vec;note:string;drive?:{code:FleetCode;cargoId:string;start:Vec;target:Vec;count:number};};
export interface VenueSpec{
 seed:number;family:VenueFamily;name:string;profile:string;width:number;length:number;standRows:number;standColor:string;stadiumShape:'four-stand'|'bowl'|'arena'|'track'|'none';stageYaw:number;stageCenter:Vec;mainStage:Vec;foh:Vec;pitZ:number;audience:Vec[];tasks:VenueTask[];dual:boolean;sideScreens:boolean;pitchSheets:number;heavyMats:number;serviceStart:Vec;serviceEnd:Vec;flooringPallets:number;
}
const names={stadium:['Riverside Stadium','East Borough Arena','The Exchange Stadium','Northbank Ground','Capital City Bowl','Harbour Park Stadium'],park:['Borough Park','Victoria Gardens','Riverside Park','Woodland Green','London Common'],field:['Meadow Weekender','River Valley Festival','The Great Field','Countryside Sessions','Golden Fields Festival'],arena:['East London Arena','Riverside Live Arena','Capital Music Hall','The Warehouse Arena','West End Arena'],expo:['East Docks Exhibition Hall','Riverfront Convention Hall','The Expo Warehouse','Capital Exhibition Centre']};
const profiles=['four-stand','bowl','arena','track'] as const;
const v=(x:number,y:number,z:number):Vec=>[x,y,z];
export function seedVenue(seed:number,family:VenueFamily):VenueSpec{
 seed=seed>>>0;if(family==='expo')return seedExpo(seed);const rng=makeRng(seed);const profile=family==='stadium'?rng.pick(profiles):family==='arena'?'arena':'none';
 const width=family==='stadium'?50+rng.int(7)*2:family==='arena'?46+rng.int(7)*2:family==='park'?56+rng.int(7)*4:76+rng.int(7)*4;
 const length=family==='stadium'?74+rng.int(8)*2:family==='arena'?60+rng.int(8)*2:family==='park'?62+rng.int(8)*4:84+rng.int(8)*4;
 const orientation=rng.int(4),yaw=[0,Math.PI,Math.PI/2,-Math.PI/2][orientation],across=orientation<2?width:length,depth=orientation<2?length:width;

 // Local stage axes: x across the rig; +z faces the public; "-z" is backstage.
 const stageOffset=-depth/2+10.5;
 const map=(x:number,y:number,z:number):Vec=>v(Math.cos(yaw)*x+Math.sin(yaw)*(z+stageOffset),y,-Math.sin(yaw)*x+Math.cos(yaw)*(z+stageOffset));
 const mapPitch=(x:number,y:number,z:number)=>map(x,y,z-stageOffset);
 const stageCenter=map(0,0,0),fohZ=Math.min(depth-16,Math.max(23,Math.floor(depth*.49))),foh=map(0,0,fohZ),pitZ=10.1;
 const sideScreens=rng.chance(.73),dual=family==='field'&&rng.chance(.60)&&across>=76&&depth>=76,layout:VenueTask[]=[];
 const add=(id:string,phase:string,label:string,kitId:string|null,parts:Placement[],target:Vec,note:string,drive?:VenueTask['drive'])=>layout.push({id,phase,label,kitId,parts,target,note,...(drive?{drive}:{})});
 const part=(id:string,x:number,y:number,z:number,size?:Vec,rotation?:Vec):Placement=>({id,p:map(x,y,z),size,rotation:[rotation?.[0]??0,(rotation?.[1]??0)+yaw,rotation?.[2]??0]});
 const orig=(p:Placement):Placement=>({...p,p:map(p.p[0]-MAIN.x,p.p[1],p.p[2]-MAIN.z),rotation:[p.rotation?.[0]??0,(p.rotation?.[1]??0)+yaw,p.rotation?.[2]??0]});
 const fromField=(group:string,index:number,exclude:string[]=[])=>FIELD_LAYOUT[group][index].parts.filter(p=>!exclude.includes(p.id)).map(orig);
 const chooseGroup=(parts:Placement[])=>parts[0]?.id??null;
 const use=(id:string,phase:string,label:string,parts:Placement[],note:string)=>{if(parts.length)add(id,phase,label,chooseGroup(parts),parts,parts[Math.floor(parts.length/2)].p,note);};
 const serviceX=across/2-3.8,startZ=depth/2-2.5-stageOffset,targetZ=startZ-4.8,serviceStart=map(serviceX,0,startZ),serviceEnd=map(serviceX,0,targetZ);
 add('briefing','Plan','Confirm the event plan',null,[],map(0,.05,fohZ),'Pick a kit batch, take it to its marked position, and build the event. Keep the access lane and pit clear.');
 // The first forklift carries exactly five heavy trackway mats. Further crew
 // deliveries are counted separately rather than multiplying a single pallet.
 const heavy:Placement[]=[];for(let i=0;i<5;i++)heavy.push(part('flooring-heavy-trackway-mat',serviceX,.005,targetZ-1.1-i*1.54,[3.22,.115,1.54]));
 add('heavy-delivery','Ground','Forklift one · service trackway','flooring-heavy-pallet-loaded',heavy,serviceEnd,'Drive the loaded F25 from the tunnel to the landing ring. This pallet holds exactly five mats.',{code:'F25',cargoId:'flooring-heavy-pallet-loaded',start:serviceStart,target:serviceEnd,count:5});
 const targetDeckWidth=family==='stadium'?across-10:Math.min(across-12,34+rng.int(5)*2);
 const floorDepth=family==='stadium'?depth-10:Math.min(depth-14,fohZ+19);
 const cols=Math.floor(targetDeckWidth/1.54),rows=Math.floor(floorDepth/1.773),floor:Placement[]=[];
 const floorZ0=-7;
 // Stadium mats protect the working pitch; open sites use only the audience/stage footprint.
 const frontZ=Math.min(depth-13-stageOffset,floorZ0+floorDepth);
 for(let r=0;r<rows;r++){const z=floorZ0+(.5+r)*1.773;if(z>frontZ)break;for(let c=0;c<cols;c++){
  const x=(c-(cols-1)/2)*1.54;if(Math.abs(x-serviceX)<2.0)continue;floor.push(part('flooring-pedestrian-sheet',x,.006,z,[1.54,.076,1.773]));
 }}
 const first=floor.splice(0,8);const delivery2Start=map(serviceX,0,startZ),delivery2Target=map(serviceX,0,targetZ);
 add('ped-delivery','Ground','Forklift two · first pitch-protection pallet','flooring-pedestrian-pallet-loaded',first,delivery2Target,'Bring in the first eight sheets on the E18. The other labelled crew pallets are already staged for the flooring zones.',{code:'E18',cargoId:'flooring-pedestrian-pallet-loaded',start:delivery2Start,target:delivery2Target,count:8});
 const floorCount=floor.length+first.length;
 // Four or six distinct flooring work zones; real individual panels are
 // animated with an explicit crew-stock count. There is no infinite pallet.
 const zones=family==='stadium'?6:4;
 for(let n=0;n<zones;n++){const a=Math.floor(floor.length*n/zones),b=Math.floor(floor.length*(n+1)/zones);const chunk=floor.slice(a,b);if(chunk.length)add('floor-zone-'+n,'Ground','Pitch protection · zone '+(n+1),'flooring-pedestrian-sheet',chunk,chunk[Math.floor(chunk.length/2)].p,'Lay '+chunk.length+' sheets from staged crew stock. The full count is recorded in the manifest.');}
 if(family==='park'||family==='field'){
  for(const side of [-1,1]){const feet:Placement[]=[],panels:Placement[]=[];for(let z=-7;z<fohZ+12;z+=3.3){
   const x=side*(across/2-2);feet.push(part('fence_foot',x,.01,z-1.5,[.65,.13,.36],[0,Math.PI/2,0]));panels.push(part('heras_fence',x,.11,z,[3.25,1.9,.06],[0,Math.PI/2,0]));}
   use('perimeter-feet-'+side,'Perimeter','Set perimeter feet',feet,'Lay each temporary fence foot along the marked perimeter.');
   use('perimeter-panels-'+side,'Perimeter','Fit perimeter fence panels',panels,'Set each mesh panel, leaving the load-in opening clear.');
  }
 }
 const liftStart=map(serviceX,0,targetZ),liftEnd=map(serviceX,0,targetZ-4.8);
 add('scaffold-delivery','Load-in','Telehandler · stage scaffold stillage','festival-stillage',[part('festival-stillage',serviceX,.1,targetZ-4.8,[2.2,1.49,1.15])],liftEnd,'Deliver the scaffold stillage to the build lane before construction.',{code:'T9',cargoId:'festival-stillage',start:liftStart,target:liftEnd,count:1});
 // Registered, individually modelled main-stage pieces. Split structural jobs
 // by actual kit group; no scaling a small truss into a different size.
 for(const [i,stageTask] of FIELD_LAYOUT.stage.entries()){
  const parts=stageTask.parts.filter(p=>!['festival-loading-dock','festival-cowshed',...(family==='arena'?['festival-roof-panel','festival-roof-rafter']:[])].includes(p.id)).map(orig);
  const buckets=new Map<string,Placement[]>();for(const p of parts){const a=buckets.get(p.id)??[];a.push(p);buckets.set(p.id,a);}
  for(const [j,[kit,items]] of [...buckets].entries())use('stage-'+i+'-'+j,'Stage',stageTask.label+' · '+kit.replace(/^festival-/,'').replaceAll('-',' '),items,'Match the kit to its planned build zone. Each component appears individually.');
 }
 const productionExcludes=['festival-foh-tower','festival-delay-tower'];
 for(let i=0;i<FIELD_LAYOUT.production.length;i++){
  if(i===1&&!sideScreens)continue;
  const parts=fromField('production',i,productionExcludes);
  if(i===0){const rows=new Map<number,Placement[]>();for(const p of parts){const row=p.screen?Math.floor(p.screen.panel/p.screen.cols):0;const list=rows.get(row)??[];list.push(p);rows.set(row,list);}
    for(const [row,items] of rows)use('led-row-'+row,'Production','LED wall · row '+(row+1),items,'Install the individual LED cabinets row by row.');
  }else use('production-'+i,'Production',FIELD_LAYOUT.production[i].label,parts,'Fit the registered production equipment in the specified zone.');
 }
 const fohParts=[part('foh-sound-desk',-1.15,.78,fohZ,undefined,[0,Math.PI,0]),part('foh-lighting-desk',1.15,.78,fohZ,undefined,[0,Math.PI,0]),part('control-audio-rack',-1.6,0,fohZ+.65),part('control-lighting-rack',1.6,0,fohZ+.65)];
 use('foh','Production','Front of house · sound, lights and control',fohParts,'Install the desk and racks at the operator position.');
 for(const [i,b] of FIELD_LAYOUT.backline.entries())use('backline-'+i,'Backline',b.label,b.parts.map(orig),'Set the band kit in the marked place on the main stage.');
 if(dual){
  // A separate smaller lounge, not a duplicated headline stage. It faces the
  // public along the same local axis and sits away from the main crowd lane.
  const loungeX=-across/2+8,loungeZ=fohZ+4;
  const lounge=(p:Placement):Placement=>({...p,p:map(loungeX+p.p[0]-LOUNGE.x,p.p[1],loungeZ+p.p[2]-LOUNGE.z),rotation:[p.rotation?.[0]??0,(p.rotation?.[1]??0)+yaw,p.rotation?.[2]??0]});
  for(const [i,task] of FIELD_LAYOUT.lounge.entries())use('lounge-'+i,'Second stage',task.label,task.parts.map(lounge),'Build the separate seated lounge and keep its access clear.');
 }
 // Actual individual cable, power and welfare modules.
 const powerX=Math.min(across/2-7,20);
 if(family==='arena')use('generator','Power','Connect indoor house distribution',[part('power-site-distro',powerX,0,-5)],'Set the game house distribution in the backstage service zone.');
 else use('generator','Power','Deliver stage generator',[part('power-generator-trailer',powerX,0,-5)],'Set the generator in the backstage service zone.');
 use('distribution','Power','Main stage and FOH distribution',[part('power-stage-distro',powerX-3,0,-4),part('power-site-distro',powerX,0,fohZ),part('power-feeder-coil',powerX-1,0,-4),part('power-main-feed-coil',powerX,0,fohZ-2)],'Position the separate game power feeds.');
 const cable:Placement[]=[];for(let z=-2;z<fohZ;z+=2.2)cable.push(part('power-cable-cover-closed',powerX-1,.01,z,undefined,[0,Math.PI/2,0]));
 use('cable-route','Power','Protect the crew cable route',cable,'Place each cable cover along the service lane.');
 use('welfare','Site','Crew welfare and access',[part('crew-welfare-cabin',powerX,0,fohZ+5),part('welfare-portable-wc',powerX+2,0,fohZ+1),part('site-fire-point',powerX-2,0,fohZ+2),part('site-direction-sign',powerX-4,0,fohZ)],'Put welfare outside the clear public lane.');
 if(family==='park'||family==='field')use('festival-village','Site','Food, bars and event facilities',[part('festival-burger-van',across/2-7,0,fohZ+12),part('festival-bar-trailer',-across/2+7,0,fohZ+14),part('festival-pagoda',8,0,fohZ+14)],'Set the public facilities outside the viewing area.');
 // Individual front-of-stage barrier units leave the pit clear and crew
 // openings positioned at the ends. Not a real event safety design.
 for(let i=0;i<4;i++){const p=part('mojo-front-barrier',-7.35+i*4.9,0,pitZ,[4.9,1.18,.93]);use('pit-'+i,'Barriers','Front-of-stage barrier · '+(i+1)+' of 4',[p],'Keep the game pit clear between the stage and the crowd line.');}
 const crowdW=Math.min(across-14,sideScreens?31:26),crowdDepth=Math.min(fohZ-2,depth-20);const audience:Vec[]=[];
 for(let z=pitZ+1.7;z<crowdDepth;z+=1.03)for(let x=-crowdW/2;x<crowdW/2;x+=.95){if(Math.abs(x)<.9)continue;audience.push(map(x+(rng.next()-.5)*.44,.09,z+(rng.next()-.5)*.35));}
 add('show','Show','Power on · showtime',null,[],foh,'All completed build tasks are accounted for. Turn on the lights, screens and show.');
 const stadiumShape=profile,totalSheets=layout.flatMap(t=>t.parts).filter(p=>p.id==='flooring-pedestrian-sheet').length;return {seed,family,name:rng.pick(names[family]),profile:family==='stadium'?profile.replace('-',' '):family==='arena'?'indoor concert arena':dual?'two-stage festival':family==='park'?'park concert':'open-field festival',width,length,standRows:family==='stadium'||family==='arena'?8+rng.int(7):0,standColor:rng.pick(['#36588f','#9b4e45','#4e737b','#595a7a','#265267']),stadiumShape,stageYaw:yaw,stageCenter,mainStage:map(0,MAIN.deck,0),foh,pitZ,audience,tasks:layout,dual,sideScreens,pitchSheets:totalSheets,heavyMats:heavy.length,serviceStart,serviceEnd,flooringPallets:Math.ceil(totalSheets/8)};
}
export function randomVenueSeed(){return (Date.now()^Math.floor(Math.random()*0xffffffff))>>>0;}

/** Deterministic game-scale numbered exhibition bays and separate side power points. */
export type ExpoBay={id:number;x:number;z:number;width:number;length:number};
export type ExpoPowerPoint={id:number;x:number;z:number};
function expoGrid(seed:number){
 const r=makeRng(seed>>>0),width=48+r.int(6)*4,length=64+r.int(7)*4,cols=3+r.int(2),rows=2+r.int(3);
 const bays:ExpoBay[]=[],powerPoints:ExpoPowerPoint[]=[];
 const boothSpacingX=width/(cols+1),boothSpacingZ=(length-14)/(rows+1);
 for(let row=0;row<rows;row++){
  const z=-length/2+7+(row+1)*boothSpacingZ;
  for(let col=0;col<cols;col++)bays.push({id:row*cols+col+1,x:(col-(cols-1)/2)*boothSpacingX,z,width:4.4,length:4.4});
  for(const side of [-1,1])powerPoints.push({id:powerPoints.length+1,x:side*(width/2-8),z:z-4});
 }
 return {r,width,length,cols,rows,bays,powerPoints};
}
export function expoBays(seed:number):ExpoBay[]{return expoGrid(seed).bays;}
export function expoPowerPoints(seed:number):ExpoPowerPoint[]{return expoGrid(seed).powerPoints;}
type ExpoStandKind='shell'|'drape';
type ExpoStandPhase={id:string;phase:string;label:string;parts:Placement[];note:string};
/** One source of approved individual kit for guided and managed expo.
 * preserveLegacyShell retains the original free-build package stock/coordinates. */
export function expoStandPhases(kind:ExpoStandKind,opts:{screen?:string;chair?:string;preserveLegacyShell?:boolean}={}):ExpoStandPhase[]{
 const legacy=opts.preserveLegacyShell===true&&kind==='shell',y=legacy?.02:.028;
 const phases:ExpoStandPhase[]=[];
 const pos=(id:string,x:number,y:number,z:number,rot=0):Placement=>({id,p:[x,y,z],rotation:[0,rot,0]});
 const add=(id:string,phase:string,label:string,parts:Placement[],note:string)=>phases.push({id,phase,label,parts,note});
 const carpet:Placement[]=[];
 for(let a=0;a<4;a++)for(let b=0;b<4;b++)carpet.push(pos('expo-carpet-tile',a-1.5,.01,b-1.5));
 add('carpet','Flooring','carpet tiles',carpet,'Lay the individual exhibition carpet tiles in the marked bay.');
 if(kind==='shell'){
  const posts:Placement[]=[],rails:Placement[]=[],walls:Placement[]=[],fascia:Placement[]=[];
  for(let k=0;k<5;k++)posts.push(pos('expo-shell-post',k-2,y,-2));
  for(const side of [-1,1]){
   for(let k=1;k<=4;k++)posts.push(pos('expo-shell-post',side*2,y,k-2));
   for(let k=0;k<4;k++)walls.push(pos('expo-shell-panel',side*2,y,k-1.5,Math.PI/2));
   for(const zz of [-1,1])rails.push(pos('expo-shell-beam',side*2,2.49,zz,Math.PI/2));
  }
  for(let k=0;k<4;k++)walls.push(pos('expo-shell-panel',k-1.5,y,-2));
  for(const x of [-1,1]){
   rails.push(pos('expo-shell-beam',x,2.49,-2));
   if(!legacy)rails.push(pos('expo-shell-beam',x,2.49,2));
   fascia.push(pos('expo-fascia',x,2.54,2));
  }
  add('posts','Stands','shell scheme uprights',posts,'Install the individual slotted uprights.');
  add('rails','Stands','cross rails',rails,'Build the modular connecting rails around the open-front stand.');
  add('walls','Stands','white infill panels',walls,'Fit each separate shell scheme panel.');
  add('fascia','Stands','exhibitor fascia',fascia,'Fit the fascia above the open entrance.');
 }else{
  const bases:Placement[]=[],posts:Placement[]=[],drape:Placement[]=[];
  for(const x of [-2,0,2]){bases.push(pos('pipe-drape-base',x,.03,-1.9));posts.push(pos('pipe-drape-upright',x,.07,-1.9));}
  for(const x of [-1,1])drape.push(pos('pipe-drape-crossbar',x,2.4,-1.9));
  for(const x of [-1,1])drape.push(pos('pipe-drape-black',x,.07,-1.87));
  add('bases','Stands','base plates',bases,'Place the weighted bases in the numbered bay.');
  add('posts','Stands','upright frame',posts,'Fit the separate uprights.');
  add('walls','Stands','drape walls',drape,'Fit the crossbars and drape, keeping the public aisle open.');
 }
 const av=[pos('stand-tv-floor',1.1,.04,-.7),pos(opts.screen??'screen-tv-55',1.1,1.3,-.7),pos('expo-counter',-1.05,.025,-.25),pos('expo-brochure-rack',1.55,.025,1.4)];
 if(kind==='shell')av.push(pos('expo-rail-spot',-1,2.09,1.85,Math.PI),pos('expo-rail-spot',1,2.09,1.85,Math.PI));else av.push(pos('light-led-uplight-bar',0,.04,-1.65));
 add('av','Exhibitor AV','AV and display',av,'Fit the individual display, stand, counter, literature rack and lights.');
 if(!legacy){const chair=opts.chair??'seating-folding-chair';add('furniture','Furniture','furniture',[pos(chair,-.8,0,1.05,Math.PI),pos(chair,.2,0,1.05,Math.PI)],'Place the seats within the stand boundary.');}
 return phases;
}

/** Indoor training venue: seeded shell-scheme and drape AV stands from individual kit. */
function seedExpo(seed:number):VenueSpec{
 const {r,width,length,cols,rows,bays}=expoGrid(seed),tasks:VenueTask[]=[];
 const pos=(id:string,x:number,y:number,z:number,rot=0,size?:Vec):Placement=>({id,p:[x,y,z],rotation:[0,rot,0],size});
 const use=(id:string,phase:string,label:string,parts:Placement[],note:string,drive?:VenueTask['drive'])=>tasks.push({id,phase,label,kitId:parts[0]?.id??null,parts,target:parts[Math.floor(parts.length/2)]?.p??[0,0,0],note,...(drive?{drive}:{})});
 tasks.push({id:'briefing',phase:'Plan',label:'Confirm exhibition floor plan',kitId:null,parts:[],target:[0,0,0],note:'Build each stand and its AV kit according to the numbered exhibition layout. Keep the marked aisle open.'});
 const start:Vec=[width/2-4,0,length/2-3],landing:Vec=[width/2-4,0,length/2-8],mats=Array.from({length:5},(_,i)=>pos('flooring-heavy-trackway-mat',width/2-4,.01,length/2-8-i*1.54,0,[3.22,.115,1.54]));
 tasks.push({id:'delivery',phase:'Load-in',label:'Unload equipment through hall service door',kitId:'flooring-heavy-pallet-loaded',parts:mats,target:landing,note:'Bring the five protective load-in mats from the service door.',drive:{code:'E18',cargoId:'flooring-heavy-pallet-loaded',start,target:landing,count:5}});
 const audience:Vec[]=[];
 for(const {id:n,x,z} of bays){
  const shell=r.chance(.78),screen=r.pick(['screen-tv-43','screen-tv-55','screen-tv-65','screen-tv-75']),chair=r.chance(.45)?'seating-vip-padded-chair':'seating-folding-chair';
  for(const p of expoStandPhases(shell?'shell':'drape',{screen,chair})){
   const parts=p.parts.map(q=>({...q,p:[q.p[0]+x,q.p[1],q.p[2]+z] as Vec}));
   use('booth-'+n+'-'+p.id,p.phase,'Stand '+n+' · '+p.label,parts,p.note);
  }
  for(let i=0;i<7;i++)audience.push([x+(r.next()-.5)*4.5,.03,z+3+r.next()*1.5]);
 }
 const cables:Placement[]=[];for(let z=-length/2+10;z<length/2-5;z+=2.2)cables.push(pos('power-cable-cover-closed',width/2-6,.02,z,Math.PI/2));
 use('power','Power','Exhibitor distribution',[pos('power-site-distro',width/2-6,0,length/2-7),pos('power-feeder-coil',width/2-6,0,length/2-8)],'Position the game distro and protected feed.');
 use('cables','Power','Protect the service cable route',cables,'Lay the marked cable covers along the service-side route.');
 use('access','Site','Exhibition entry and welfare',[pos('site-direction-sign',-2,0,length/2-5),pos('site-exit-sign',-width/2+4,0,length/2-8),pos('site-fire-point',width/2-5,0,length/2-4),pos('site-wheelie-bin',-width/2+5,0,length/2-9)],'Place the entry signs and site welfare equipment.');
 tasks.push({id:'show',phase:'Show',label:'Power on · exhibition open',kitId:null,parts:[],target:[0,0,length/2-7],note:'All stand bays ready. Open the exhibition and turn on the display lights.'});
 return {seed,family:'expo',name:r.pick(names.expo),profile:cols+' × '+rows+' stand layout',width,length,standRows:0,standColor:'#486590',stadiumShape:'none',stageYaw:0,stageCenter:[0,0,0],mainStage:[0,0,0],foh:[0,0,length/2-7],pitZ:0,audience,tasks,dual:false,sideScreens:false,pitchSheets:0,heavyMats:5,serviceStart:start,serviceEnd:landing,flooringPallets:0};
}
