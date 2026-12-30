import {smallPicture} from '../assets/small-picture';
import {TOURING_REFERENCES,TOURING_THUMBNAILS,TOURING_MODEL_URLS,ACCESS_REFERENCES} from '../touring/touring-kit';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import { COMPONENTS, PALETTE_GROUPS } from '../truss/components';
import { EQUIPMENT, CATEGORY_LABELS } from '../game/equipment';
import {KIT_COMPONENT_THUMBNAILS, KIT_COMPONENT_MODELS, KIT_MODEL_URLS, KIT_CARGO_MODEL_IDS, blueprintKitAsset} from '../truss/kit-bench';
import { FESTIVAL_MODEL_URLS, FESTIVAL_THUMBNAILS } from '../festival/festival-kit';
import { renderEquipmentThumbnails } from '../render/thumbnails';
import type { ComponentDef } from '../truss/types';
import type { EquipmentDef } from '../game/types';

export type KitKind='cargo'|'blueprint'|'reference';
export interface KitRecord{
 key:string;id:string;name:string;kind:KitKind;family:string;description:string;
 thumbnail?:string;modelUrl?:string;approvedUrl?:string;
 source:'glb'|'procedural'|'reference';component?:ComponentDef;equipment?:EquipmentDef;
 contents?:ReadonlyArray<{componentId:string;count:number}>;
 cargoContents?:ReadonlyArray<{equipmentId:string;count:number}>;
 catalogOnly:boolean;
}
const root=PUBLIC_BASE_URL;
const APPROVED_GLBS=new Set(['base-plate', 'base-plate-dolly', 'boom-mic-stand', 'box-0.5', 'box-1', 'box-1.5', 'box-2', 'box-2.5', 'box-3', 'box-4', 'box-cross', 'box-curve-90', 'box-tee', 'cargo-pipe-drape-bag', 'cargo-pipe-drape-base-trolley', 'cargo-pipe-drape-pole-case', 'dj-cdj-player', 'dj-mixer', 'dj-mixer-case', 'dj-turntable-1210', 'dj-turntable-case', 'foh-lighting-desk', 'foh-lighting-desk-case', 'foh-sound-desk', 'foh-sound-desk-case', 'heras-stillage', 'ladder-0.5', 'ladder-1', 'ladder-1.5', 'ladder-2', 'ladder-2.5', 'ladder-3', 'ladder-4', 'ladder-corner-2way', 'ladder-corner-3way', 'ladder-cross', 'ladder-curve-90', 'ladder-tee', 'light-audience-blinder', 'light-beam', 'light-followspot', 'light-led-batten', 'light-led-strobe', 'light-led-uplight-bar', 'light-moving-profile', 'light-moving-wash', 'light-par', 'light-profile-static', 'low-deck-top', 'low-mic-deck-reference', 'met-barrier', 'met-barrier-stillage', 'mojo-barrier', 'mojo-front-barrier', 'pa-flown-array-box', 'pa-flying-frame', 'pa-front-fill', 'pa-ground-sub', 'pa-pair-subs', 'pa-pair-tripods', 'pedestrian-barrier-stillage', 'pipe-drape-base', 'pipe-drape-black', 'pipe-drape-crossbar', 'pipe-drape-upright', 'review-chapter-8', 'review-met-barrier', 'review-met-stillage', 'review-ped-barrier', 'review-ped-stack', 'screen-tv-43', 'screen-tv-55', 'screen-tv-65', 'screen-tv-75', 'short-deck-leg', 'stage-hazer', 'stand-speaker-tripod', 'stand-tv-floor', 'tri-0.5', 'tri-1', 'tri-1.5', 'tri-2', 'tri-2.5', 'tri-3', 'tri-4', 'tri-corner-2way', 'tri-corner-3way', 'tri-cross', 'tri-curve-90', 'tri-tee']);
const FESTIVAL_REFERENCES=['band-boom-mic', 'band-drumkit', 'festival-bar-marquee', 'festival-big-top', 'festival-delay-tower', 'festival-foh-tower', 'festival-loading-dock', 'festival-street-food-stall', 'festoon-walkway', 'marquee-clearspan-reference', 'power-cable-cover-closed', 'power-cable-cover-open', 'seating-conference-bank-reference', 'seating-grandstand-bank-reference', 'seating-vip-bank-reference'] as const;
const approved=(id:string)=>APPROVED_GLBS.has(id)?blueprintKitAsset('models/'+id+'.glb'):undefined;
const kitModels=KIT_MODEL_URLS as Record<string,string>;
const direct=(id:string)=>FESTIVAL_MODEL_URLS[id]??kitModels[id];
const label=(id:string)=>id.replace(/[-_]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export function createKitCatalog():KitRecord[]{
 const equipmentThumbs=renderEquipmentThumbnails();
 const groups=new Map(PALETTE_GROUPS.map(g=>[g.id,g.label]));
 const cargo:KitRecord[]=EQUIPMENT.map(e=>{
   const modelUrl=(KIT_CARGO_MODEL_IDS as readonly string[]).includes(e.id)?direct(e.id):undefined;
   return {key:'cargo:'+e.id,id:e.id,name:e.name,kind:'cargo',family:CATEGORY_LABELS[e.category],description:e.blurb,
     thumbnail:equipmentThumbs[e.id]??KIT_COMPONENT_THUMBNAILS[e.id],modelUrl,approvedUrl:direct(e.id+'-open')??(modelUrl?undefined:approved(e.id)),source:modelUrl?'glb':'procedural',equipment:e,
     contents:e.blueprintContents??(e.blueprintKit?[e.blueprintKit]:undefined),cargoContents:e.cargoContents,catalogOnly:!!e.catalogOnly};
 });
 const blueprint:KitRecord[]=COMPONENTS.map(c=>{
   const modelId=KIT_COMPONENT_MODELS[c.id],modelUrl=modelId?direct(modelId):undefined;
   return {key:'blueprint:'+c.id,id:c.id,name:c.name,kind:'blueprint',family:groups.get(c.paletteGroup)??c.category,description:c.description,
      thumbnail:KIT_COMPONENT_THUMBNAILS[c.id],modelUrl,approvedUrl:modelUrl?undefined:approved(c.id),source:modelUrl?'glb':'procedural',component:c,catalogOnly:!!c.cosmetic};
 });
 const refs:KitRecord[]=FESTIVAL_REFERENCES.map(id=>({key:'reference:'+id,id,name:label(id),kind:'reference',family:'Festival reference',description:'Approved scene or fit reference. Not an extra stock item; use the individual registered kit when building.',thumbnail:smallPicture(root+'assets/festival-kit/images/'+id+'.png'),modelUrl:root+'assets/festival-kit/models/'+id+'.glb',source:'reference',catalogOnly:true}));
 refs.push({key:'reference:low-mic-deck-reference',id:'low-mic-deck-reference',name:'Low mic deck — assembled fit reference',kind:'reference',family:'Stage reference',description:'Fit reference only. Four legs and one top remain individual pieces.',thumbnail:smallPicture(root+'assets/blueprint-kit/images/low-mic-deck-reference.png'),modelUrl:kitModels['low-mic-deck-reference'],source:'reference',catalogOnly:true});
 for(const a of [...TOURING_REFERENCES,...ACCESS_REFERENCES])refs.push({key:'reference:'+a.id,id:a.id,name:a.name,kind:'reference',family:a.id.includes('ladder')?'Access equipment state':a.id.includes('crane')?'Plant transport state':'Touring case state',description:'Alternate visual state of '+a.stockParent+'; not additional stock.',thumbnail:TOURING_THUMBNAILS[a.id],modelUrl:TOURING_MODEL_URLS[a.id],source:'reference',catalogOnly:true});
 return [...cargo,...blueprint,...refs];
}
export const KIT_INVENTORY_COUNTS={cargo:EQUIPMENT.length,blueprint:COMPONENTS.length,references:FESTIVAL_REFERENCES.length+1+TOURING_REFERENCES.length+ACCESS_REFERENCES.length};
export function kitSearch(items:readonly KitRecord[],kind:KitKind|'all',query:string,family:string='all'){
 const normalize=(v:string)=>v.toLowerCase().replace(/[-_]+/g,' ').trim();const words=normalize(query).split(/\s+/).filter(Boolean);return items.filter(i=>(kind==='all'||i.kind===kind)&&(family==='all'||i.family===family)&&words.every(w=>normalize([i.name,i.id,i.family,i.description].join(' ')).includes(w)));
}
