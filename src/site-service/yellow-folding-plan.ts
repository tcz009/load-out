import type {PedestrianSolid} from '../render/pedestrian-nav';
/** Fictional equipment-display training shift. Not a roadway layout, vehicle
 * restraint model, actual loading weight, or real-world handling procedure. */
export const FOLD_ASSETS={bay:'yellow-folding-bay-animated.glb',foot:'yellow-folding-weighted-foot.glb',trolley:'yellow-folding-stock-trolley.glb'} as const;
export const FOLD_SHA={bay:'350dc1fa93c7fde0c38467170a8bbe756a3b113b91264e15221061104269084f',foot:'401e19b7fb8b397592d4b0366342e68ec870ba50c66d2554135ac8fe879255f7',trolley:'6985c7454b26bb66e960a42ca0c06757e0519e1b1e0d87e65c72a0774920c8af'} as const;
export const ID={bay:'yellow-folding-bay-01',a:'yellow-folding-foot-01',b:'yellow-folding-foot-02',trolley:'yellow-folding-trolley-01'} as const;
export const STEPS=['foot-a-out','foot-b-out','bay-out','inspect','bay-back','foot-b-back','foot-a-back','complete'] as const;
export type Step=typeof STEPS[number];export type StockId=typeof ID.bay|typeof ID.a|typeof ID.b;
export type Spot='trolley'|'foot-home'|'carried'|'display';export type P={x:number;z:number};
export const TROLLEY={x:-2.4,z:0};export const DISPLAY={x:1.85,z:-.75};export const CREW_HOME={x:-1.6,z:3.15};
/** Raised two-pad game carrier attached to the native trolley's open end.
 * Shared by rendering, solid footprint and actual stock seat checks. */
export const FOOT_TRAY={id:'yellow-folding-foot-tray',x:TROLLEY.x+.95,z:TROLLEY.z,halfX:.26,halfZ:.32,topY:.32,slotHalfX:.105} as const;
export const FOOT_HOME:Record<typeof ID.a|typeof ID.b,P & {y:number}>={[ID.a]:{x:FOOT_TRAY.x+.12,y:FOOT_TRAY.topY,z:FOOT_TRAY.z},[ID.b]:{x:FOOT_TRAY.x-.12,y:FOOT_TRAY.topY,z:FOOT_TRAY.z}};
export function footTrayApproach(id:typeof ID.a|typeof ID.b,clear=false):P{return {x:FOOT_HOME[id].x,z:FOOT_HOME[id].z+(clear?1.12:.66)};}
export const FOOT_DISPLAY:Record<typeof ID.a|typeof ID.b,P>={[ID.a]:{x:DISPLAY.x-.45,z:DISPLAY.z},[ID.b]:{x:DISPLAY.x+.45,z:DISPLAY.z}};
export const FRAME_SHELF_Y=.3495+3*.205;export const FRAME_CARRIER_X=-.60;export const FRAME_SHELF={x:TROLLEY.x+FRAME_CARRIER_X,y:FRAME_SHELF_Y,z:TROLLEY.z};
export const TROLLEY_APPROACH={x:TROLLEY.x,z:TROLLEY.z+.70};export const TROLLEY_CLEAR={x:TROLLEY.x,z:TROLLEY.z+1.18};export const DISPLAY_APPROACH={x:DISPLAY.x,z:DISPLAY.z+.72};export const DISPLAY_WORK={x:DISPLAY.x,z:DISPLAY.z+.49};
export const FOOT_HALF={x:.085,z:.28};export const RACK_HALF={x:.702,z:.362};
export function frameHome():{x:number;y:number;z:number}{return {...FRAME_SHELF};}
export function nextStock(step:Step):StockId|null{return step.startsWith('foot-a')?ID.a:step.startsWith('foot-b')?ID.b:step.startsWith('bay')?ID.bay:null;}
export type FoldState={step:Step;stock:Record<StockId,Spot>;open:boolean;inspected:boolean;active:Step|null;owner:'display-crew'|null;completed:Step[]};
export const initialFoldState=():FoldState=>({step:'foot-a-out',stock:{[ID.bay]:'trolley',[ID.a]:'foot-home',[ID.b]:'foot-home'},open:false,inspected:false,active:null,owner:null,completed:[]});
export function validLedger(s:FoldState){const ids=Object.keys(s.stock);return ids.length===3&&ids.every(x=>Object.values(ID).includes(x as typeof ID[keyof typeof ID])&&x!==ID.trolley)&&Object.values(s.stock).every(x=>['trolley','foot-home','carried','display'].includes(x))&&Object.values(s.stock).filter(x=>x==='carried').length<=1&&(!s.open||s.stock[ID.bay]==='display')&&(!s.active||s.owner==='display-crew');}
export function beginFold(s:FoldState,step:Step){if(!validLedger(s)||s.active||s.step!==step||step==='complete')return null;const key=nextStock(step);const expected=step.endsWith('-back')?'display':key===ID.bay?'trolley':'foot-home';if(key&&s.stock[key]!==expected)return null;if(step==='bay-out'&&(s.stock[ID.a]!=='display'||s.stock[ID.b]!=='display'||s.open))return null;if(step==='inspect'&&(!s.open||s.stock[ID.bay]!=='display'||s.stock[ID.a]!=='display'||s.stock[ID.b]!=='display'))return null;if(step==='bay-back'&&(!s.open||!s.inspected))return null;if(step.startsWith('foot-')&&step.endsWith('-back')&&(s.stock[ID.bay]!=='trolley'||s.open))return null;return {...s,active:step,owner:'display-crew' as const};}
/** A stock identity enters carried only when the actual visible pickup/lift finishes. */
export function pickupFold(s:FoldState,id:StockId){if(!s.active||nextStock(s.active)!==id||s.stock[id]==='carried'||Object.values(s.stock).includes('carried'))return null;return {...s,stock:{...s.stock,[id]:'carried' as const},open:id===ID.bay?false:s.open};}
export type CommitEvidence={id?:StockId;positionError:number;gripError:number;nativePose:number;allVisible:boolean;};
export function completeFold(s:FoldState,step:Step,e:CommitEvidence){if(s.active!==step||s.step!==step||!e.allVisible||!Number.isFinite(e.positionError)||e.positionError>.012||!Number.isFinite(e.gripError)||e.gripError>.030||!Number.isFinite(e.nativePose))return null;const key=nextStock(step);if(key&&(e.id!==key||s.stock[key]!=='carried'))return null;if(step==='bay-out'&&Math.abs(e.nativePose-1)>.001)return null;if(step==='bay-back'&&Math.abs(e.nativePose)>.001)return null;if(step==='inspect'&&Math.abs(e.nativePose-1)>.001)return null;const target=step.endsWith('-out')?'display':key===ID.bay?'trolley':'foot-home';const stock=key?{...s.stock,[key]:target as Spot}:s.stock;const open=step==='bay-out'?true:step==='bay-back'?false:s.open;const inspected=step==='inspect'?true:s.inspected;const next=STEPS[STEPS.indexOf(step)+1];const n={...s,step:next,stock,open,inspected,active:null,owner:null,completed:[...s.completed,step]};if(!validLedger(n)||next==='complete'&&!returned(n))return null;return n;}
export function returned(s:FoldState){return s.stock[ID.bay]==='trolley'&&s.stock[ID.a]==='foot-home'&&s.stock[ID.b]==='foot-home'&&!s.open&&s.inspected&&!s.active;}
/** Physical visible floor footprints by stable game stock identity. Held stock
 * is not registered as a static ground collider; its actual mesh follows hands. */
export function foldingSolids(s:FoldState):PedestrianSolid[]{const a:PedestrianSolid[]=[{id:ID.trolley,...TROLLEY,halfX:RACK_HALF.x,halfZ:RACK_HALF.z},{id:FOOT_TRAY.id,x:FOOT_TRAY.x,z:FOOT_TRAY.z,halfX:FOOT_TRAY.halfX,halfZ:FOOT_TRAY.halfZ}];for(const id of [ID.a,ID.b] as const){if(s.stock[id]==='display')a.push({id,...FOOT_DISPLAY[id],halfX:FOOT_HALF.x,halfZ:FOOT_HALF.z});}if(s.stock[ID.bay]==='display')a.push({id:ID.bay,...DISPLAY,halfX:.50,halfZ:.12});return a;}
