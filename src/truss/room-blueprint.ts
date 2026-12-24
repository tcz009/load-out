import {PROLIGHT_KIT} from './prolight-kit';
import { PIT_VARIANT_KIT } from '../barrier/pit-variant-kit';
import { barrierBounds, barrierJoint, fineBarrier, pitInstalled, pitVariant, queueBarrier, BARRIER_ANGLE_STEP } from '../barrier/pit-placement';
import type { GridSize, PlacedPiece } from './types';

export const ROOM_PRESETS = [
  { id:'conference', label:'Hotel conference', description:'Theatre seating with a central arrival aisle and presentation end.', grid:{width:32,depth:24,height:10}, aisle:true },
  { id:'gala', label:'Gala ballroom', description:'Round banquet tables, a modular dancefloor and entertainment.', grid:{width:40,depth:32,height:12}, aisle:false },
  { id:'empty', label:'Empty function room', description:'A flexible blank room for your own corporate or hotel event.', grid:{width:28,depth:24,height:10}, aisle:false },
  { id:'warehouse-rave', label:'Old School Warehouse Rave', description:'Fictional 1990s warehouse venue. Build a period-inspired wall of sound and DJ booth.', grid:{width:40,depth:36,height:14}, aisle:false },
  { id:'modern-club', label:'Modern Industrial Club', description:'Original industrial dance venue with contemporary AV, touring PA and show effects.', grid:{width:48,depth:36,height:16}, aisle:false },
  { id:'printworks-inspired', label:'Printworks · compact practice hall', description:'Legacy compact practice room; not the dimensions of the real building.', grid:{width:28,depth:48,height:20}, aisle:false },
  { id:'drumsheds-inspired', label:'Drumsheds · industrial hall inspired', description:'Wide industrial hall with a large contemporary stage and LED banks. Fictional layout, not a venue survey.', grid:{width:48,depth:48,height:20}, aisle:false },
  { id:'ministry-inspired', label:'Ministry of Sound · Box inspired', description:'Compact dark sound room with surrounding speaker stacks and an intimate console. Fictional layout, not a venue survey.', grid:{width:28,depth:28,height:14}, aisle:false },
  { id:'koko-inspired', label:'KOKO · theatre inspired', description:'Theatrical red-and-gold room, show arch, layered balconies and stage. Fictional layout, not a venue survey.', grid:{width:32,depth:40,height:20}, aisle:false },
  { id:'roller-express-inspired', label:'Future Myth · Roller Express 1993/94', description:'A period-inspired Edmonton rave tribute: rows of huge horn bins, dense haze, separate laser stands and raised DJ stage. Fictional layout, not a reconstruction.', grid:{width:48,depth:40,height:14}, aisle:false },
  { id:'roller-express-arena2-inspired', label:'Future Myth · Ancient Mystics room', description:'An intimate second room tribute with a clear raised DJ booth, flanking old-school PA stacks and hazy separate lasers. Fictional layout, not a reconstruction.', grid:{width:32,depth:30,height:14}, aisle:false },
  { id:'printworks-press-2022', label:'Printworks 2022 · Press Halls', description:'Pre-closure music-season Electronic Side: 80 × 13 m, 16.8 m tall. Long dancefloor, side mezzanines and overhead steel. Historical dimensions; rig and fixtures are editable artistic reconstruction.', grid:{width:26,depth:160,height:34}, aisle:false },
  { id:'printworks-live-2022', label:'Printworks 2022 · Live Side', description:'Pre-closure music-season Live Side: 65 × 13 m, 16.8 m tall. Parallel press hall with its own editable event production. Historical dimensions, illustrative interior.', grid:{width:26,depth:130,height:34}, aisle:false },
  { id:'printworks-inkwells-2022', label:'Printworks 2022 · Inkwells', description:'Basement beneath the Press Halls: 118 × 8.5 m, 2.7 m ceiling, concrete colonnades and ink pipework. Historical dimensions; exact column and production positions are illustrative.', grid:{width:17,depth:236,height:6}, aisle:false },
] as const;
export type RoomPreset = typeof ROOM_PRESETS[number];
const EFFECT_ROOM_KIT=PROLIGHT_KIT.map(p=>p.id);
const QUEUE_KIT=PIT_VARIANT_KIT.filter(p=>queueBarrier(p.id)).map(p=>p.id);
const PIT_ROOM_KIT=PIT_VARIANT_KIT.filter(p=>pitInstalled(p.id)).map(p=>p.id);
export const ROOM_KIT = [
 'seating-vip-padded-chair','seating-folding-chair','room-banquet-table','room-trestle-table','room-poseur-table','room-buffet-table','room-dancefloor-panel',
 'festival-deck-2x1','festival-deck-2x2','stand-tv-floor','screen-tv-55','screen-tv-75',
 'light-led-uplight-bar','stand-speaker-tripod','foh-sound-desk','foh-lighting-desk',...QUEUE_KIT,...EFFECT_ROOM_KIT,
] as const;
export const CLUB_KIT=[
 'room-dj-console','dj-turntable-1210','dj-cdj-player','dj-mixer','room-horn-sub','room-horn-top','festival-subwoofer','festival-line-array',
 'room-stage-riser','room-laser-stand','room-laser-fixture','stage-hazer','festival-light-profile','light-led-uplight-bar','festival-led-outdoor','festival-deck-2x2','festival-bar-counter',
 'room-poseur-table','room-trestle-table','room-buffet-table','foh-sound-desk','foh-lighting-desk','room-dancefloor-panel',...PIT_ROOM_KIT,...QUEUE_KIT,...EFFECT_ROOM_KIT,
] as const;
export const isClubRoom=(room:RoomPreset|undefined)=>Boolean(room && !['conference','gala','empty'].includes(room.id));
export type ClubProfile = 'press'|'industrial'|'box'|'theatre'|'retro'|'historic-press'|'inkwells';
const clubProfiles:Partial<Record<RoomPreset['id'],ClubProfile>> = {
 'warehouse-rave':'retro','modern-club':'industrial','printworks-inspired':'press','drumsheds-inspired':'industrial','ministry-inspired':'box','koko-inspired':'theatre','roller-express-inspired':'retro','roller-express-arena2-inspired':'retro', 'printworks-press-2022':'historic-press','printworks-live-2022':'historic-press','printworks-inkwells-2022':'inkwells',
};
export const clubProfile=(room:RoomPreset|undefined):ClubProfile|undefined=>room?clubProfiles[room.id]:undefined;
export const historicalPrintworks=(room:RoomPreset|undefined):boolean=>Boolean(room?.id.startsWith('printworks-')&&room.id.endsWith('-2022'));
export const roomCeilingM=(room:RoomPreset|undefined)=>historicalPrintworks(room)?room?.id==='printworks-inkwells-2022'?2.7:16.8:undefined;
export const hasClubStarter=(room:RoomPreset|undefined):boolean=>Boolean(room?.id.endsWith('-inspired')||historicalPrintworks(room));
export const roomKitFor=(room:RoomPreset|undefined):readonly string[]=>room?.id==='printworks-inkwells-2022'?CLUB_KIT.filter(id=>id!=='room-laser-stand'):isClubRoom(room)?CLUB_KIT:ROOM_KIT;
export const roomHasLighting=(pieces:readonly PlacedPiece[])=>pieces.some(p=>['light-led-uplight-bar','room-laser-fixture','festival-light-profile','festival-led-outdoor',...EFFECT_ROOM_KIT].includes(p.componentId));
const sizes:Record<string,readonly [number,number]> = {
 ...Object.fromEntries(PROLIGHT_KIT.map(p=>[p.id,[p.dims[0],p.dims[2]] as const])),
 'seating-vip-padded-chair':[.56,.61],'seating-folding-chair':[.56,.59],
 'room-banquet-table':[1.8,1.8],'room-dancefloor-panel':[1,1],
 'room-trestle-table':[1.8,.75],'room-poseur-table':[.7,.7],'room-buffet-table':[1.8,.85],
 'room-dj-console':[2.4,1],'dj-turntable-1210':[.46,.4],'dj-cdj-player':[.38,.44],'dj-mixer':[.35,.4],
 'room-horn-sub':[1.8,1.3],'room-horn-top':[1.8,1.1],'festival-subwoofer':[1.23,.97],'festival-line-array':[1.17,.69],
 'room-stage-riser':[4,3],'room-laser-stand':[.7,.7],'room-laser-fixture':[.36,.33],'stage-hazer':[.5,.35],'festival-light-profile':[.45,.48],
 'festival-led-outdoor':[1,.23],'festival-bar-counter':[2.51,.84],
 'festival-deck-2x1':[2,1],'festival-deck-2x2':[2,2],
 'stand-tv-floor':[.65,.65],'screen-tv-55':[1.24,.24],'screen-tv-75':[1.7,.24],
 'light-led-uplight-bar':[.85,.23],'stand-speaker-tripod':[.85,.85],
 'foh-sound-desk':[.7,.6],'foh-lighting-desk':[.7,.6],
};
export function roomPreset(tags:readonly string[]|undefined):RoomPreset|undefined{
 return ROOM_PRESETS.find(p=>tags?.includes('room:'+p.id));
}
export const isRoomKit = (id:string):boolean => Object.hasOwn(sizes,id)||fineBarrier(id);
export const roomOrientationCount=(id:string)=>fineBarrier(id)?128:4;
const barrierPose=(p:PlacedPiece)=>({assetId:p.componentId,x:p.anchor[0]*.5,z:p.anchor[2]*.5,angle:(360-p.orientation*BARRIER_ANGLE_STEP)%360});
type Rect = { left:number; right:number; near:number; far:number };
export function roomFootprint(piece:PlacedPiece):Rect|undefined{
 if(fineBarrier(piece.componentId))return barrierBounds(barrierPose(piece));
 const size=sizes[piece.componentId];
 if(!size)return undefined;
 const [w,d]=piece.orientation%2?[size[1],size[0]]:size;
 const x=piece.anchor[0]*.5,z=piece.anchor[2]*.5;
 return {left:x-w/2,right:x+w/2,near:z-d/2,far:z+d/2};
}
const contains=(a:Rect,b:Rect)=>b.left>=a.left-.02&&b.right<=a.right+.02&&b.near>=a.near-.02&&b.far<=a.far+.02;
const supportedHeight:Record<string,{support:string;y:number;optional?:boolean}> = {
 'dj-turntable-1210':{support:'room-dj-console',y:2},'dj-cdj-player':{support:'room-dj-console',y:2},'dj-mixer':{support:'room-dj-console',y:2},
 'room-horn-top':{support:'room-horn-sub',y:3},'festival-line-array':{support:'festival-subwoofer',y:2},
 'room-dj-console':{support:'room-stage-riser',y:1,optional:true},
 'room-laser-fixture':{support:'room-laser-stand',y:6,optional:true},
};
/** Possible work planes for the game editor, highest matching support first. */
export function roomTargetHeights(componentId:string,pieces:readonly PlacedPiece[]):number[]{
 const fit=supportedHeight[componentId];if(!fit)return [0];
 const levels=pieces.filter(q=>q.componentId===fit.support).map(q=>(q.anchor[1]+fit.y)*.5);
 return [...new Set([...levels,fit.optional?0:fit.y*.5])].sort((a,b)=>b-a);
}
export const roomTargetHeight=(componentId:string)=>(supportedHeight[componentId]?.optional?0:supportedHeight[componentId]?.y??0)*.5;
export function roomPiecePose(componentId:string,x:number,z:number,orientation:number,pieces:readonly PlacedPiece[]):PlacedPiece{
 const p:PlacedPiece={componentId,anchor:[x,0,z],orientation};
 const fit=supportedHeight[componentId],r=roomFootprint(p);
 if(fit&&r){
  const matches=pieces.filter(q=>q.componentId===fit.support&&contains(roomFootprint(q)!,r));
  if(matches.length)p.anchor[1]=Math.max(...matches.map(q=>q.anchor[1]+fit.y));
 }
 return p;
}
const overlaps=(a:Rect,b:Rect)=> a.left<b.right-.005&&a.right>b.left+.005&&a.near<b.far-.005&&a.far>b.near+.005;
/** Game layout guides, not real-world capacity or egress approval. */
export function roomPlacementError(p:PlacedPiece,pieces:readonly PlacedPiece[],grid:GridSize,preset:RoomPreset):string|null{
 const r=roomFootprint(p);
 if(!r)return null;
 const w=grid.width*.5,d=grid.depth*.5;
 const support=supportedHeight[p.componentId];
 if(support&&(!support.optional||p.anchor[1]!==0)){
  if(!p.anchor[1])return 'Place this piece on its matching room base first.';
  if(!pieces.some(q=>q.componentId===support.support&&p.anchor[1]===q.anchor[1]+support.y&&contains(roomFootprint(q)!,r)))return 'Matching base or console is missing.';
 }else if(p.anchor[1]!==0)return 'Place room furniture on the floor.';
 if(preset.id==='printworks-inkwells-2022'&&['room-laser-stand','room-laser-fixture'].includes(p.componentId)&&(p.componentId==='room-laser-stand'||p.anchor[1]>0))return 'The basement ceiling is too low for the tall laser stand.';
 const effect=PROLIGHT_KIT.find(x=>x.id===p.componentId);if(effect&&effect.dims[1]>(roomCeilingM(preset)??grid.height*.5))return 'That scenic fixture is taller than this room.';
 if(p.anchor[1]<0||p.anchor[1]>=grid.height)return 'Keep the piece within the room height.';
 if(r.left<.15||r.right>w-.15||r.near<.15||r.far>d-.15)return 'Keep the whole piece inside the room.';
 if(r.far>d-1)return 'Keep the marked entrance walk clear.';
 if(preset.aisle&&r.left<w/2+.6&&r.right>w/2-.6&&r.far>3)return 'Keep the marked centre aisle clear.';
 for(const other of pieces){
   // A screen can sit within its matching display stand; other floor pieces cannot overlap.
   if((p.componentId.startsWith('screen-tv-')&&other.componentId==='stand-tv-floor')||(other.componentId.startsWith('screen-tv-')&&p.componentId==='stand-tv-floor'))continue;
   if(other.anchor[1]!==p.anchor[1])continue;
   const q=roomFootprint(other);
   if(q&&overlaps(r,q)&&!barrierJoint(barrierPose(p),barrierPose(other)))return 'That room kit overlaps another item.';
 }
 return null;
}

/**
 * Editable original venue-inspired examples, not real capacity, structural
 * calculations or equipment plans. All parts use the same normal placement
 * and validation rules as manually built rooms.
 */
export function clubStarterPieces(room:RoomPreset):PlacedPiece[]{
 if(!hasClubStarter(room))return [];
 const pieces:PlacedPiece[]=[];
 const place=(id:string,x:number,z:number,rot=0)=>{
  const p=roomPiecePose(id,Math.round(x*2),Math.round(z*2),rot,pieces);
  const issue=roomPlacementError(p,pieces,room.grid,room);
  if(issue)throw new Error(room.id+' example: '+id+' '+x+','+z+': '+issue);
  pieces.push(p);
 };
 const w=room.grid.width*.5,d=room.grid.depth*.5,c=w/2;
 if(historicalPrintworks(room)){
  const low=room.id==='printworks-inkwells-2022',center=Math.round(c*2)/2;
  place('room-stage-riser',center,3);
  place('room-dj-console',center,3.5);
  place('dj-cdj-player',center-.5,3.5);place('dj-mixer',center,3.5);place('dj-cdj-player',center+.5,3.5);
  const xs=low?[1,w-1]:[1.5,w-1.5];
  for(const x of xs){
   for(const z of [2.5,4.5,...(low?[20,44,68,92]:[21,41])]){
    place('festival-subwoofer',x,z);place('festival-line-array',x,z);
   }
   place('stage-hazer',x,7);place('stage-hazer',x,51.5);
   place('festival-light-profile',x,1.5);place('festival-light-profile',x,5.5);
   if(!low){place('room-laser-stand',x,9);place('room-laser-fixture',x,9);place('room-laser-stand',x,33);place('room-laser-fixture',x,33);}
   for(let z=12;z<d-6;z+=12)place('festival-light-profile',x,z);
  }
  if(!low){for(const dx of [-2.5,-1.5,-.5,.5,1.5,2.5])place('festival-led-outdoor',center+dx,1);}
  place('foh-sound-desk',center-.5,Math.round(d*.58*2)/2);place('foh-lighting-desk',center+.5,Math.round(d*.58*2)/2);
  return pieces;
 }
 const retro=clubProfile(room)==='retro',theatre=clubProfile(room)==='theatre',box=clubProfile(room)==='box',press=clubProfile(room)==='press';
 place('room-stage-riser',c,2.5);
 place('room-dj-console',c,3);
 place(retro?'dj-turntable-1210':'dj-cdj-player',c-.5,3);
 place('dj-mixer',c,3);
 place(retro?'dj-turntable-1210':'dj-cdj-player',c+.5,3);
 const stack=(x:number,z:number,rot=0)=>{place(retro||box?'room-horn-sub':'festival-subwoofer',x,z,rot);place(retro||box?'room-horn-top':'festival-line-array',x,z,rot);};
 if(retro){for(const dx of room.id==='roller-express-arena2-inspired'?[-6,-4,4,6]:[-9,-7,-5,-3,3,5,7,9])stack(c+dx,3);}
 else if(box){for(const dx of [-4,4]){stack(c+dx,3);stack(c+dx,d-3,2);}}
 else if(press){for(const dx of [-3.5,3.5]){stack(c+dx,2.5);stack(c+dx,4);}}
 else if(theatre){for(const dx of [-4,4]){stack(c+dx,3.5);stack(c+dx,5);}}
 else {for(const dx of [-8,-6.5,-5.0,-3.5,3.5,5,6.5,8])stack(c+dx,3.5);}
 for(const dx of [-2.5,2.5]){place('room-laser-stand',c+dx,1);place('room-laser-fixture',c+dx,1);}
 if(retro){for(const dx of [-1,1].map(sign=>sign*(w/2-1))){place('room-laser-stand',c+dx,room.id==='roller-express-arena2-inspired'?4.5:2.5);place('room-laser-fixture',c+dx,room.id==='roller-express-arena2-inspired'?4.5:2.5);}}
 for(const x of [1,w-1]){place('stage-hazer',x,5.5);place('stage-hazer',x,d*.5);place('festival-light-profile',x,1.5);place('light-led-uplight-bar',x,d-4);}
 if(!retro&&!box){
  for(const dx of [-1.5,-.5,.5,1.5])place('festival-led-outdoor',c+dx,.5);
  if(!theatre)for(const dx of [-4,-3,3,4])place('festival-led-outdoor',c+dx,.5);
 }
 place('foh-sound-desk',c-.5,d-4);
 place('foh-lighting-desk',c+.5,d-4);
 if(press||theatre||!box&&!retro)for(const x of [2,w-2])place('room-poseur-table',x,d-4);
 if(retro){place('festival-bar-counter',3,d-3);place('festival-bar-counter',w-3,d-3);}
 return pieces;
}
