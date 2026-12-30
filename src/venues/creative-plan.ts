import {mojoSpecialKitItem} from '../festival/mojo-special-kit';
import {TOURING_TRANSPORT_KIT,touringTransportItem} from '../touring/touring-transport-kit';
import {exhibitionContractId,EXHIBITION_CHALLENGE_SEED,type ExhibitionContractId} from './exhibition-scenarios';
import {PROLIGHT_KIT} from '../truss/prolight-kit';
import {PIT_VARIANT_KIT} from '../barrier/pit-variant-kit';
import {barrierBounds,barrierJoint,fineBarrier,pitInstalled,pitVariant,queueBarrier,validKitAngle} from '../barrier/pit-placement';
import {normalizeShow,type ShowState} from './creative-show';
import {TOURING_LIGHTS,ACCESS_COMPONENTS} from '../touring/touring-kit';
import {ENTRANCE_KIT,entranceKitItem,SITE_TRESTLE} from '../festival/entrance-kit';
import {SECURITY_SCENERY_KIT,securityKitItem,siteSceneryKitItem} from '../festival/security-kit';
import {MEDICAL_KIT,medicalKitItem} from '../festival/medical-kit';
import {CLEANING_KIT,cleaningKitItem} from '../festival/cleaning-kit';
import {FESTIVAL_BLUEPRINTS,scaffoldKitItem} from '../festival/festival-kit';
import {COMPONENTS} from '../truss/components';
import {FIELD_LAYOUT,MAIN,LOUNGE,type Placement,type Vec} from '../festival/festival-layout';
import {blueprintSet,restoreDesign,turnAbout,type RigPart} from './blueprint-rigs';
import {FRONT,onSite} from './rig-slots';
import {loadDesigns,type DesignDef} from '../truss/studio';
import {normalizeLogistics,newLogistics,type LogisticsState} from './creative-logistics';
import {seedVenue,expoBays,expoPowerPoints,expoStandPhases,type ExpoBay,type VenueFamily} from './venue-plan';
export const FAMILIES:VenueFamily[]=['park','field','stadium','arena','expo'];
export type CreativeAsset={id:string;name:string;group:string;/** Kept for an event that uses it, no longer in the kit list. */retired?:boolean;design?:DesignDef;parts:RigPart[];price:number;footprint?:readonly[number,number];overlay?:boolean;/** a bar that goes in a roof slot */hang?:boolean;tags:string[]};
export type CreativeItem={key:number;assetId:string;x:number;z:number;angle:number;height:number;quantity?:number;/** the roof slot of the stage it hangs in */slot?:'front'};
export type CreativeContractId='community'|'band-rush'|'weekender'|ExhibitionContractId;
export type CreativeDraft={powerRules?:2;legacyPowerLayout?:string;contractId?:CreativeContractId;projectId:string;family:VenueFamily;seed:number;name:string;practice:boolean;items:CreativeItem[];running:boolean;logistics?:LogisticsState;instantMode?:boolean;expoPlan?:boolean;show?:ShowState;/** The Blueprint designs this event was built with. */blueprints?:DesignDef[]};
const cost=(id:string)=>siteSceneryKitItem(id)?.hireCredits??(id.includes('generator')?420:id.includes('led-outdoor')?35:id.includes('truss')?40:id.includes('deck')?30:id.includes('chair')?8:id.includes('light')?55:id.includes('line-array')?80:(pitInstalled(id)||id.includes('barrier'))?18:queueBarrier(id)?10:pitVariant(id)?8:id.includes('flooring')?9:id.includes('cabin')||id.includes('van')?260:25);
const centre=(parts:Placement[],x:number,z:number)=>parts.map(p=>({...p,p:[p.p[0]-x,p.p[1],p.p[2]-z] as Vec}));
const pack=(id:string,name:string,group:string,parts:Placement[],tags:string[],footprint?:readonly[number,number],overlay=false):CreativeAsset=>({id,name,group,parts,price:parts.reduce((a,p)=>a+cost(p.id),0),tags,footprint,overlay});
const single=(id:string,name:string,group:string,tags:string[]=[]):CreativeAsset=>{const dim=siteSceneryKitItem(id)?.dims??pitVariant(id)?.dims??PROLIGHT_KIT.find(p=>p.id===id)?.dims;return pack(id,name,group,[{id,p:[0,0,0]}],tags,dim?[dim[0],dim[2]]:undefined);};
const stage=centre(FIELD_LAYOUT.stage.flatMap(t=>t.parts).filter(p=>!['festival-cowshed','festival-loading-dock','stage-hardware-tin'].includes(p.id)),MAIN.x,MAIN.z);
const scaffoldPlatform=centre(FIELD_LAYOUT.stage.slice(0,3).flatMap(t=>t.parts).filter(p=>scaffoldKitItem(p.id)),MAIN.x,MAIN.z);
const lounge=centre(FIELD_LAYOUT.lounge.slice(0,3).flatMap(t=>t.parts),LOUNGE.x,LOUNGE.z);
const prod=centre(FIELD_LAYOUT.production.flatMap(t=>t.parts).filter(p=>!['festival-delay-tower','festival-foh-tower'].includes(p.id)&&Math.abs(p.p[0]-MAIN.x)<12&&Math.abs(p.p[2]-MAIN.z)<8),MAIN.x,MAIN.z);
const paScreens=prod.filter(p=>p.id!=='festival-light-profile');
const chairs=Array.from({length:24},(_,i):Placement=>({id:'seating-folding-chair',p:[(i%6-2.5)*.8,0,(Math.floor(i/6)-1.5)*.95],rotation:[0,Math.PI,0]}));
const expoShellPhases=expoStandPhases('shell',{preserveLegacyShell:true});
const expoDrapePhases=expoStandPhases('drape');
const expo=expoShellPhases.flatMap(p=>p.parts);
const expoDrape=expoDrapePhases.flatMap(p=>p.parts);
// Open-sided island: real inventory models centred on carpet, without perimeter walls.
const expoIsland:Placement[]=[...expoDrapePhases[0].parts,
 {id:'stand-tv-floor',p:[0,.04,0],rotation:[0,Math.PI/2,0]},
 {id:'screen-tv-55',p:[0,1.3,0],rotation:[0,Math.PI/2,0]},
 {id:'expo-counter',p:[-.95,.025,-.25]},
 {id:'expo-brochure-rack',p:[.95,.025,-.25],rotation:[0,Math.PI,0]},
 {id:'light-led-uplight-bar',p:[0,.04,.75]},
 {id:'seating-folding-chair',p:[-.65,0,.9],rotation:[0,Math.PI,0]},
 {id:'seating-folding-chair',p:[.65,0,.9],rotation:[0,Math.PI,0]}];
const packs=[
 pack('set-headline','Headline stage · outdoor','Build sets',stage,['stage'],[23,14]),
 pack('set-scaffold-platform','System scaffold stage platform','Build sets',scaffoldPlatform,['stage','scaffold'],[26,14]),
 pack('set-arena','Headline stage · indoor','Build sets',stage.filter(p=>!['festival-roof-panel','festival-roof-rafter'].includes(p.id)),['stage'],[23,14]),
 pack('set-lounge','Live lounge · stage + AV','Build sets',lounge,['stage','audio','lighting','screen'],[12,10]),
 pack('set-production','Headline production · LED, PA and lights','Build sets',prod,['audio','lighting','screen'],[24,14],true),
 pack('set-pa-screens','Headline PA and screens · no lights','Build sets',paScreens,['audio','screen'],[24,14],true),
 pack('set-backline','Full band backline','Build sets',centre(FIELD_LAYOUT.backline.flatMap(t=>t.parts),MAIN.x,MAIN.z),['backline'],[15,10],true),
 pack('set-seats','Seating bank','Build sets',chairs,['seating'],[5,4]),
 pack('set-expo','Shell scheme exhibition stand','Build sets',expo,['expo','lighting','screen'],[4.4,4.4]),
 pack('set-expo-drape','Pipe and drape AV stand','Build sets',expoDrape,['expo','lighting','screen'],[4.4,4.4]),
 pack('set-expo-island','Open island AV stand','Build sets',expoIsland,['expo','lighting','screen'],[4.4,4.4]),
 pack('set-indoor-power','Indoor house distribution','Build sets',[{id:'power-site-distro',p:[-.65,0,-.8]},{id:'power-stage-distro',p:[.65,0,-.8]},{id:'power-feeder-coil',p:[.65,0,.3]},{id:'cable_ramp',p:[0,.02,1.1]}],['power','indoor-power'],[3,3]),
 pack('set-power','Power distribution and generator','Build sets',[{id:'power-generator-trailer',p:[0,0,0]},{id:'power-stage-distro',p:[2,0,0]},{id:'power-feeder-coil',p:[2,0,1]},{id:'cable_ramp',p:[0,0,2]}],['power'],[5,5]),
 pack('set-pit','Front-of-stage barrier sections','Build sets',Array.from({length:4},(_,i)=>({id:'mojo-front-barrier',p:[(i-1.5)*4.9,0,0],size:[4.9,1.18,.93]})),['barrier'],[20,1]),
];
function tagsFor(id:string,group:string){return [scaffoldKitItem(id)?'scaffold':'',touringTransportItem(id)?'touring-transport':'',medicalKitItem(id)?'medical-welfare':'',cleaningKitItem(id)?'cleaning-kit':'',securityKitItem(id)?'security-scenery':'',entranceKitItem(id)?'event-scenery':'',id.includes('generator')||id.includes('distro')?'power':'',id==='mojo-front-barrier'||pitInstalled(id)?'barrier':'',queueBarrier(id)?'queue-barrier':'',(id.startsWith('prolight-')?group==='lighting':group==='lighting'||id==='expo-rail-spot'||id.includes('light-')||id.includes('festival-light'))?'lighting':'',group==='audio'||id.includes('line-array')||id.includes('speaker')||id.includes('subwoofer')?'audio':'',id.includes('led-outdoor')||id.includes('screen-tv')||id.includes('led-cabinet')?'screen':'',id.includes('deck')&&!touringTransportItem(id)?'deck':'',id.includes('expo-shell-panel')?'expo-piece':''].filter(Boolean);}
export const CREATIVE_ASSETS:CreativeAsset[]=[...packs,...COMPONENTS.map(c=>single(c.id,c.name,c.paletteGroup,tagsFor(c.id,c.paletteGroup))),single('heras_fence','Heras fence panel','sitekit'),single('fence_foot','Heras fence foot','sitekit'),single('cable_ramp','Cable ramp','sitekit')];
export const CREATIVE_BY_ID=Object.assign(Object.create(null),Object.fromEntries(CREATIVE_ASSETS.map(a=>[a.id,a]))) as Record<string,CreativeAsset>;
export const BLUEPRINT_GROUP='Your Blueprint designs';
function addBlueprint(design:DesignDef,retired:boolean):string|null{
 const set=blueprintSet(design);if(!set)return null;
 const known=CREATIVE_BY_ID[set.id];if(known){if(!retired)known.retired=false;return set.id;}
 const tags=new Set(set.parts.flatMap(p=>CREATIVE_BY_ID[p.id]?.tags??[]));if(set.stage)tags.add('stage');
 const asset:CreativeAsset={...pack(set.id,set.name,BLUEPRINT_GROUP,set.parts,[...tags],set.footprint,set.overlay),design:set.design,retired,...(set.hang?{hang:true}:{})};
 CREATIVE_ASSETS.push(asset);CREATIVE_BY_ID[set.id]=asset;return set.id;
}
/** Put the saved Blueprint designs that stand up into the kit list. */
export function listBlueprints(designs:readonly DesignDef[]=loadDesigns()):CreativeAsset[]{
 for(const a of CREATIVE_ASSETS)if(a.design)a.retired=true;
 return designs.flatMap(d=>{const id=addBlueprint(d,false);return id?[CREATIVE_BY_ID[id]]:[];});
}
const blueprintsIn=(d:CreativeDraft)=>[...new Set([...d.items,...(d.logistics?.jobs??[]).map(j=>j.item)].map(i=>i.assetId))].flatMap(id=>CREATIVE_BY_ID[id]?.design??[]);
/** Quantity is repeat count, except the established seat and barrier packages. */
export function quantityBounds(id:string):{min:number;max:number;default:number}{
 const a=CREATIVE_BY_ID[id];
 if(id==='set-pit')return {min:1,max:20,default:4};
 if(id==='set-seats')return {min:1,max:120,default:24};
 if(touringTransportItem(id))return {min:1,max:1,default:1};
 if(pitVariant(id)&&id!=='pit-straight-1m')return {min:1,max:1,default:1};
 if(!a||a.parts.length!==1||id.startsWith('set-'))return {min:1,max:1,default:1};
 return {min:1,max:120,default:1};
}
export function itemQuantity(item:CreativeItem){const b=quantityBounds(item.assetId);return Number.isFinite(item.quantity)?Math.max(b.min,Math.min(b.max,Math.round(item.quantity!))):b.default;}
const dimsById=new Map<string,readonly number[]>([...FESTIVAL_BLUEPRINTS,...TOURING_TRANSPORT_KIT,...MEDICAL_KIT,...CLEANING_KIT,...SECURITY_SCENERY_KIT,...ENTRANCE_KIT,SITE_TRESTLE,...TOURING_LIGHTS,...ACCESS_COMPONENTS,...PIT_VARIANT_KIT,...PROLIGHT_KIT].map(c=>[c.id,c.dims]));
const componentById=new Map(COMPONENTS.map(c=>[c.id,c]));
function repeatSpacing(id:string):[number,number]{
 if(id==='heras_fence'||id==='fence_foot')return [3.3,.65];
 if(id==='pit-straight-1m')return [1,pitVariant(id)!.dims[2]];
 if(id==='mojo-front-barrier'||id.includes('front-barrier'))return [1.2,.95];
 if(id.includes('chapter-8'))return [2,.65];
 if(/met-|pedestrian-barrier|ped-barrier|fence-panel/.test(id))return [2.3,1];
 // Blueprint dimensions are grid-based; model dimensions can vary. Keep units
 // apart using a conservative footprint except established standard kit.
 if(id==='flooring-heavy-trackway-mat')return [3.22,1.54];
 if(id==='flooring-pedestrian-sheet')return [1.54,1.773];
 if(id.includes('chair'))return [.8,.95];
 const d=mojoSpecialKitItem(id)?.dims??dimsById.get(id);
 if(d&&d.length===3)return [Math.max(.35,d[0]),Math.max(.35,d[2])];
 const span=componentById.get(id)?.span;
 // Truss span is in half-metre grid cells, not metres. A fixed 1.3m pitch
 // overlaps the approved straight 2–4m models when ordered in batches.
 if(span)return [span*.5+.05,.5];
 return [1.3,1.3];
}
function repeatGrid(item:CreativeItem):{cols:number;rows:number;dx:number;dz:number}{
 const n=itemQuantity(item),id=item.assetId;
 if(id==='set-pit')return {cols:n,rows:1,dx:4.9,dz:1};
 if(id==='set-seats')return {cols:Math.min(6,n),rows:Math.ceil(n/6),dx:.8,dz:.95};
 const [dx,dz]=repeatSpacing(id);
 const cols=!!mojoSpecialKitItem(id)||id==='pit-straight-1m'||/barrier|fence|chapter-8|^met-/.test(id)?n:Math.min(n,Math.ceil(Math.sqrt(n*dz/dx)));
 return {cols,rows:Math.ceil(n/cols),dx,dz};
}
function localParts(item:CreativeItem):RigPart[]{
 const a=CREATIVE_BY_ID[item.assetId];if(!a)return [];
 const n=itemQuantity(item),b=quantityBounds(item.assetId);
 if(n===b.default)return a.parts;
 const {cols,rows,dx,dz}=repeatGrid(item);
 const template=a.parts[0];
 return Array.from({length:n},(_,i)=>({...template,p:[(i%cols-(cols-1)/2)*dx,template.p[1],(Math.floor(i/cols)-(rows-1)/2)*dz]}));
}
export const partsFor=(item:CreativeItem):RigPart[]=>{const r=item.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return localParts(item).map(p=>({...p,p:[item.x+p.p[0]*c+p.p[2]*s,item.height+p.p[1],item.z-p.p[0]*s+p.p[2]*c],rotation:[p.rotation?.[0]??0,(p.rotation?.[1]??0)+r,p.rotation?.[2]??0],...(p.turn?{turn:turnAbout(p.turn,r)}:{})}));};
export function itemPartCount(item:CreativeItem){return localParts(item).length;}
export function itemPrice(item:CreativeItem){return localParts(item).reduce((sum,p)=>sum+cost(p.id),0);}
export function itemFootprint(item:CreativeItem):readonly[number,number]{
 const a=CREATIVE_BY_ID[item.assetId];if(!a)return [.7,.7];
 if(itemQuantity(item)===quantityBounds(item.assetId).default)return a.footprint??[.7,.7];
 const {cols,rows,dx,dz}=repeatGrid(item);return [cols*dx,rows*dz];
}
/** Existing asset transforms are preserved; labels follow the original build checkpoints. */
export function installPhase(item:CreativeItem,index:number):string{
 const id=item.assetId;
 if(CREATIVE_BY_ID[id]?.hang)return 'Hang your bar in the roof';
 if(CREATIVE_BY_ID[id]?.design)return 'Build your Blueprint design';
 if(id==='set-expo'||id==='set-expo-drape'){
  let i=Math.max(0,index);for(const p of id==='set-expo'?expoShellPhases:expoDrapePhases){if(i<p.parts.length)return p.label;i-=p.parts.length;}
 }
 if(id==='set-expo-island')return index<16?'Lay carpet tiles':'Install central AV and island furniture';
 if(id==='set-indoor-power')return 'Fit indoor house distribution';
 const groups=id==='set-headline'||id==='set-arena'?FIELD_LAYOUT.stage:id==='set-lounge'?FIELD_LAYOUT.lounge.slice(0,3):id==='set-production'||id==='set-pa-screens'?FIELD_LAYOUT.production:id==='set-backline'?FIELD_LAYOUT.backline:undefined;
 if(groups){let i=Math.max(0,index);for(const g of groups){
  const n=g.parts.filter(p=>id==='set-headline'||id==='set-arena'?!['festival-cowshed','festival-loading-dock',...(id==='set-arena'?['festival-roof-panel','festival-roof-rafter']:[])].includes(p.id):id==='set-production'||id==='set-pa-screens'?!['festival-delay-tower','festival-foh-tower',...(id==='set-pa-screens'?['festival-light-profile']:[])].includes(p.id)&&Math.abs(p.p[0]-MAIN.x)<12&&Math.abs(p.p[2]-MAIN.z)<8:true).length;
  if(i<n)return g.label;i-=n;
 }}
 return id==='set-scaffold-platform'||scaffoldKitItem(id)?'Place system scaffold game kit':entranceKitItem(id)?'Place scenic event item':securityKitItem(id)?'Place scenic security item':medicalKitItem(id)?'Place scenic medical welfare item':cleaningKitItem(id)?'Position cleaning kit':id==='set-pit'||pitInstalled(id)||queueBarrier(id)?'Fit barrier sections':id==='set-seats'?'Set out seating':id.includes('flooring')?'Lay flooring':id.includes('fence')?'Install fencing':id==='set-power'?'Set up power distribution':'Install kit';
}
export function bill(items:CreativeItem[]){const counts:Record<string,number>={};let total=0;for(const i of items){for(const p of localParts(i)){total+=cost(p.id);counts[p.id]=(counts[p.id]??0)+1;}}return {counts,total,count:Object.values(counts).reduce((a,b)=>a+b,0)};}
export function layoutBounds(i:CreativeItem){
 const barrier=barrierBounds({...i,quantity:itemQuantity(i)});if(barrier)return barrier;
 const f=itemFootprint(i)??[.7,.7];const [w,h]=i.angle%180?[f[1]/2,f[0]/2]:[f[0]/2,f[1]/2];
 return {left:i.x-w,right:i.x+w,near:i.z-h,far:i.z+h};
}
const hasFootprint=(i:CreativeItem)=>!!CREATIVE_BY_ID[i.assetId]?.footprint||itemQuantity(i)>1;
const groundCover=(i:CreativeItem)=>i.assetId.includes('flooring')||i.assetId.includes('carpet');
export function isExpoStand(assetId:string){return assetId==='set-expo'||assetId==='set-expo-drape'||assetId==='set-expo-island';}
const isNumberedExpo=(d:CreativeDraft)=>d.family==='expo'&&d.expoPlan===true;
const centreMatch=(item:CreativeItem,p:{x:number;z:number})=>Math.abs(item.x-p.x)<=.26&&Math.abs(item.z-p.z)<=.26;
export function expoBayForItem(d:CreativeDraft,item:CreativeItem):ExpoBay|undefined{
 if(d.family!=='expo')return undefined;
 const footprint=CREATIVE_BY_ID[item.assetId]?.footprint||itemQuantity(item)>1?itemFootprint(item):repeatSpacing(item.assetId);
 const [w,h]=item.angle%180?[footprint[1]/2,footprint[0]/2]:[footprint[0]/2,footprint[1]/2];
 const bb=pitVariant(item.assetId)?layoutBounds(item):{left:item.x-w,right:item.x+w,near:item.z-h,far:item.z+h};
 return expoBays(d.seed).find(b=>isExpoStand(item.assetId)?centreMatch(item,b):bb.left>=b.x-b.width/2-.01&&bb.right<=b.x+b.width/2+.01&&bb.near>=b.z-b.length/2-.01&&bb.far<=b.z+b.length/2+.01);
}
export function snapExpoItem(d:CreativeDraft,item:CreativeItem):CreativeItem{
 if(!isNumberedExpo(d))return item;
 const points=isExpoStand(item.assetId)?expoBays(d.seed):item.assetId==='set-indoor-power'?expoPowerPoints(d.seed):[];
 if(!points.length)return item;
 const nearest=points.reduce((a,b)=>Math.hypot(item.x-a.x,item.z-a.z)<=Math.hypot(item.x-b.x,item.z-b.z)?a:b);
 return {...item,x:nearest.x,z:nearest.z,height:0};
}
/** Gameplay-only coverage: each indoor distribution package serves up to four
 * numbered bays within range. A deterministic augmenting match avoids incorrectly
 * reserving a nearby supply for a bay that can use another one. */
export const EXPO_POWER_RANGE=32,EXPO_BAYS_PER_SUPPLY=4;
export function expoUnpoweredBays(d:CreativeDraft):number[]{
 if(!isNumberedExpo(d))return [];
 const bays=expoBays(d.seed).filter(b=>d.items.some(i=>isExpoStand(i.assetId)&&centreMatch(i,b)));
 const supplies=d.items.filter(i=>i.assetId==='set-indoor-power'&&expoPowerPoints(d.seed).some(p=>centreMatch(i,p)));
 const slots=supplies.flatMap(s=>Array.from({length:EXPO_BAYS_PER_SUPPLY},()=>s)),assigned:Array<number|undefined>=slots.map(()=>undefined);
 const attach=(bayIndex:number,seen:Set<number>):boolean=>{
  const bay=bays[bayIndex];
  for(let i=0;i<slots.length;i++){
   const supply=slots[i];if(seen.has(i)||Math.hypot(supply.x-bay.x,supply.z-bay.z)>EXPO_POWER_RANGE)continue;
   seen.add(i);
   if(assigned[i]===undefined||attach(assigned[i]!,seen)){assigned[i]=bayIndex;return true;}
  }return false;
 };
 const unpowered:number[]=[];
 for(let i=0;i<bays.length;i++)if(!attach(i,new Set()))unpowered.push(bays[i].id);
 return unpowered;
}
function expoPlacementIssue(d:CreativeDraft,item:CreativeItem,others:CreativeItem[]){
 if(!isNumberedExpo(d))return '';
 if(item.assetId==='set-power'||item.assetId.includes('generator'))return 'Use the indoor house distribution package.';
 if(isExpoStand(item.assetId)){
  const bay=expoBayForItem(d,item);
  if(!bay||item.height!==0)return 'Place the stand on a numbered bay centre.';
  if(others.some(i=>isExpoStand(i.assetId)&&centreMatch(i,bay)))return 'This numbered bay already has a stand.';
  return '';
 }
 if(item.assetId==='set-indoor-power'){
  const point=expoPowerPoints(d.seed).find(p=>centreMatch(item,p));
  if(!point||item.height!==0)return 'Place indoor distribution at a marked power point.';
  if(others.some(i=>i.assetId===item.assetId&&centreMatch(i,point)))return 'This power point is already occupied.';
  return '';
 }
 return expoBayForItem(d,item)?'':'Keep the exhibition aisle and load-in route clear; place individual kit inside a numbered bay.';
}
const near=(a:number,b:number)=>Math.abs(a-b)<.01,ROOFED=['set-headline','set-arena'];
/** Every roof slot of the stages in this list, out on the site. */
export function roofSlots(items:readonly CreativeItem[]){return items.filter(i=>ROOFED.includes(i.assetId)&&i.height+FRONT.under<=12).map(stage=>({stage,slot:FRONT.id,...onSite(FRONT,stage),angle:stage.angle,height:stage.height+FRONT.under}));}
/** The stage a bar hangs in. */
export const slotOf=(items:readonly CreativeItem[],bar:CreativeItem)=>bar.slot&&CREATIVE_BY_ID[bar.assetId]?.hang?roofSlots(items).find(s=>s.slot===bar.slot&&near(s.x,bar.x)&&near(s.z,bar.z)&&near(s.height,bar.height)&&near((s.angle-bar.angle)%360,0)):undefined;
/** Put a bar in the nearest roof slot. It stays where it is when no stage has one. */
export function snapToSlot(items:readonly CreativeItem[],bar:CreativeItem):CreativeItem{
 const all=roofSlots(items);if(!CREATIVE_BY_ID[bar.assetId]?.hang||!all.length)return bar;const free=all.filter(s=>!items.some(i=>i.key!==bar.key&&slotOf(items,i)?.stage===s.stage)),s=(free.length?free:all).reduce((a,b)=>Math.hypot(b.x-bar.x,b.z-bar.z)<Math.hypot(a.x-bar.x,a.z-bar.z)?b:a);
 return {...bar,slot:s.slot,x:s.x,z:s.z,angle:s.angle,height:s.height};
}
/** A bar goes wherever its stage goes: moved with it, and back to the store with it. */
export function followStage(items:readonly CreativeItem[],was:CreativeItem,now:CreativeItem|null):{items:CreativeItem[];bars:CreativeItem[]}{
 const bars=items.filter(i=>slotOf([was],i)),to=now&&roofSlots([now])[0],rest=items.filter(i=>i.key!==was.key&&!bars.includes(i));if(now)rest.push(now);
 const moved=to?bars.map(b=>({...b,x:to.x,z:to.z,angle:to.angle,height:to.height})):[];return {items:[...rest,...moved],bars:to?moved:bars};
}
export function placementIssue(d:CreativeDraft,item:CreativeItem,budget:number){const a=CREATIVE_BY_ID[item.assetId];if(!a)return 'Choose a registered kit item.';const v=seedVenue(d.seed,d.family),box=layoutBounds(item);if((siteSceneryKitItem(item.assetId)||pitVariant(item.assetId)||item.assetId.startsWith('prolight-'))&&item.height!==0)return 'Place this freestanding kit on the floor.';if(!validKitAngle(item.assetId,item.angle))return 'Choose a valid kit angle.';if(box.left<-v.width/2+1||box.right>v.width/2-1||box.near<-v.length/2+1||box.far>v.length/2-1)return 'Keep the kit within the marked venue.';const others=d.items.filter(i=>i.key!==item.key);if(others.length>=140)return 'Venue has reached its 140 placement limit.';if(bill([...others,item]).total>budget)return 'Not enough event hire credits.';
 if(a.hang){const at=slotOf(others,item);return !at?'Hang this bar in the roof of a headline stage. Put the stage up first.':others.some(o=>slotOf(others,o)?.stage===at.stage)?'There is a bar in that roof already.':'';}
 if(touringTransportItem(item.assetId)&&['expo','arena'].includes(d.family))return 'Choose an outdoor venue for this touring vehicle or loading bay.';
 const expoIssue=expoPlacementIssue(d,item,others);if(expoIssue)return expoIssue;
 // In a numbered hall a booth package and its own added kit deliberately coexist
 // inside the same bay. Separate package placements still require unique bays.
 if(isNumberedExpo(d))return '';
 if(hasFootprint(item)&&!a.overlay&&item.height===0){for(const o of others){const b=CREATIVE_BY_ID[o.assetId];if(!hasFootprint(o)||b.overlay||o.height!==0||groundCover(o)!==groundCover(item))continue;const other=layoutBounds(o);if(box.left<other.right-.1&&box.right>other.left+.1&&box.near<other.far-.1&&box.far>other.near+.1&&!barrierJoint({...item,quantity:itemQuantity(item)},{...o,quantity:itemQuantity(o)}))return 'Move the build set clear of the other set.';}}return '';}
function checkShowIssues(d:CreativeDraft,legacyPower=false){const tags=new Set(d.items.flatMap(i=>CREATIVE_BY_ID[i.assetId]?.tags??[]));const issues:string[]=[];if(d.family==='expo'){if(isNumberedExpo(d)){
 if(!d.items.some(i=>isExpoStand(i.assetId)))issues.push('Build at least one numbered exhibition stand.');
 const unpowered=expoUnpoweredBays(d);if(unpowered.length)issues.push('Supply indoor power to '+unpowered.map(n=>'stand '+n).join(', ')+'.');
 }else if(!tags.has('expo')&&!tags.has('expo-piece'))issues.push('Build an exhibition stand.');}else{if(!tags.has('stage')&&!tags.has('deck'))issues.push('Add a stage.');if(!tags.has('audio'))issues.push('Add PA / speakers.');if(!tags.has('barrier'))issues.push('Add front-of-stage protection.');else{const stages=d.items.filter(i=>CREATIVE_BY_ID[i.assetId].tags.some(t=>t==='stage'||t==='deck'));const barriers=d.items.filter(i=>CREATIVE_BY_ID[i.assetId].tags.includes('barrier'));if(stages.length&&!stages.some(s=>barriers.some(b=>{const a=s.angle*Math.PI/180,dx=b.x-s.x,dz=b.z-s.z,front=dx*Math.sin(a)+dz*Math.cos(a),side=dx*Math.cos(a)-dz*Math.sin(a);return front>=5&&front<=22&&Math.abs(side)<13;})))issues.push('Position the barrier in front of the stage.');}}if(!tags.has('lighting'))issues.push('Add lighting.');if(!tags.has('power'))issues.push('Add a power supply.');else if(d.family!=='expo'&&!legacyPower){
 const stages=d.items.filter(i=>CREATIVE_BY_ID[i.assetId].tags.includes('stage')||CREATIVE_BY_ID[i.assetId].tags.includes('deck'));
 const sources=d.items.filter(i=>i.assetId==='set-power'||i.assetId==='set-indoor-power');
 const loose=d.items.filter(i=>i.assetId.includes('generator'));
 const dist=(a:CreativeItem,b:CreativeItem)=>Math.hypot(a.x-b.x,a.z-b.z);
 const linked=loose.filter(g=>d.items.some(p=>p.assetId.includes('distro')&&dist(p,g)<=6)&&d.items.some(p=>p.assetId.includes('feeder-coil')&&dist(p,g)<=6));
 const supply=[...sources,...linked];
 if(stages.length&&!supply.length)issues.push('Link the power supply to distribution and a feeder, or choose the complete power kit.');
 else if(stages.some(s=>!supply.some(p=>dist(p,s)<=24)))issues.push('Move a linked power supply within the game range of every stage.');
 }return issues;}
// V2.9.1 allowed a tagged power item as the entire supply. Fresh GO always
// enforces the current rules; only an unchanged already-running legacy show
// can resume without placing or billing additional kit.
export function showIssues(d:CreativeDraft){return checkShowIssues(d);}
function powerLayoutSignature(d:CreativeDraft){return JSON.stringify([d.family,d.seed,d.items.map(i=>[i.key,i.assetId,i.x,i.z,i.angle,i.height,itemQuantity(i)])]);}
export function newDraft(family:VenueFamily,seed:number,practice=true):CreativeDraft{return {powerRules:2,projectId:'event-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),family,seed:seed>>>0,name:'My '+(family==='expo'?'exhibition':'event'),practice,items:[],running:false,instantMode:family==='park'&&practice,expoPlan:family==='expo',logistics:newLogistics()};}
const KEY='loadout.own-event.v1',PROJECTS_KEY='loadout.own-event.projects.v1';
export function normalDraft(raw:unknown):CreativeDraft{if(!raw||typeof raw!=='object')return newDraft('park',20261222);const d=raw as CreativeDraft;if(Array.isArray(d.blueprints))for(const b of d.blueprints.slice(0,40)){const design=restoreDesign(b);if(design)addBlueprint(design,true);}if(!FAMILIES.includes(d.family)||!Number.isInteger(d.seed))return newDraft('park',20261222);const out=newDraft(d.family,d.seed,d.practice!==false);if(typeof d.projectId==='string'&&/^event-[a-z0-9-]{1,48}$/.test(d.projectId))out.projectId=d.projectId;out.name=typeof d.name==='string'?d.name.slice(0,48):out.name;out.expoPlan=d.family==='expo'&&(d.expoPlan===true||exhibitionContractId(d.contractId)&&d.seed===EXHIBITION_CHALLENGE_SEED);const keys=new Set<number>();/* a stage before the bar that hangs in it, whatever order they were saved in */const listed=Array.isArray(d.items)?d.items:[],hangs=(i:CreativeItem)=>!!CREATIVE_BY_ID[i?.assetId]?.hang;for(const i of listed.some(hangs)?[...listed.filter(i=>!hangs(i)),...listed.filter(hangs)]:listed){if(out.items.length>=140||!CREATIVE_BY_ID[i?.assetId]||!Number.isSafeInteger(i.key)||keys.has(i.key)||![i.x,i.z,i.angle,i.height].every(Number.isFinite)||i.height<0||i.height>12||!validKitAngle(i.assetId,i.angle))continue;const clean={...i,...(i.quantity===undefined?{}:{quantity:itemQuantity(i)})};if(!placementIssue(out,clean,Infinity)){keys.add(clean.key);out.items.push(clean);}}out.contractId=d.family==='park'&&['community','band-rush','weekender'].includes(d.contractId??'')||d.family==='expo'&&d.seed===EXHIBITION_CHALLENGE_SEED&&exhibitionContractId(d.contractId)?d.contractId:undefined;out.instantMode=!out.contractId&&d.instantMode===true;
 out.logistics=normalizeLogistics(d.logistics);
 const accepted=out.items.slice();
 out.logistics.jobs=out.logistics.jobs.filter(j=>{
  if(keys.has(j.key)||placementIssue({...out,items:accepted},j.item,Infinity))return false;
  keys.add(j.key);accepted.push(j.item);return true;
 });
 const pendingKeys=new Set(out.logistics.jobs.map(j=>j.key));
 for(const job of out.logistics.jobs)job.dependsOn=job.dependsOn.filter(key=>pendingKeys.has(key));
 const running=d.running===true&&!out.logistics.jobs.length;
 const strictIssues=showIssues(out);
 const signature=powerLayoutSignature(out);
 const legacyRunning=running&&!out.contractId&&strictIssues.length>0&&!checkShowIssues(out,true).length
  &&(d.powerRules===undefined||(d.powerRules===2&&d.legacyPowerLayout===signature))
  &&Array.isArray(d.items)&&d.items.length===out.items.length;
 out.running=running&&(!strictIssues.length||legacyRunning);
 if(legacyRunning)out.legacyPowerLayout=signature;
 if(d.show!==undefined&&out.running&&!legacyRunning){out.show=normalizeShow(d.show,out);if(!out.show)out.running=false;}
 return out;}
export function readDraft(){try{return normalDraft(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{return newDraft('park',20261222);}}
function rawProjects():CreativeDraft[]{try{const p=JSON.parse(localStorage.getItem(PROJECTS_KEY)||'[]');return Array.isArray(p)?p.filter(x=>x&&typeof x.projectId==='string'):[];}catch{return [];}}
export function listProjects(){return rawProjects().map(({projectId,name,family,seed,items})=>({projectId,name:typeof name==='string'?name:'Saved event',family,seed,items:Array.isArray(items)?items.length:0}));}
export function readProject(id:string){const raw=rawProjects().find(p=>p.projectId===id);return raw?normalDraft(raw):null;}
export function saveDraft(draft:CreativeDraft){const blueprints=blueprintsIn(draft),{blueprints:_,...rest}=draft,d:CreativeDraft=blueprints.length?{...rest,blueprints}:rest;try{localStorage.setItem(KEY,JSON.stringify(d));const projects=rawProjects().filter(p=>p.projectId!==d.projectId);localStorage.setItem(PROJECTS_KEY,JSON.stringify([d,...projects].slice(0,50)));return true;}catch{return false;}}
