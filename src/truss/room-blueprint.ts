import type { GridSize, PlacedPiece } from './types';

export const ROOM_PRESETS = [
  { id:'conference', label:'Hotel conference', description:'Theatre seating with a central arrival aisle and presentation end.', grid:{width:32,depth:24,height:10}, aisle:true },
  { id:'gala', label:'Gala ballroom', description:'Round banquet tables, a modular dancefloor and entertainment.', grid:{width:40,depth:32,height:12}, aisle:false },
  { id:'empty', label:'Empty function room', description:'A flexible blank room for your own corporate or hotel event.', grid:{width:28,depth:24,height:10}, aisle:false },
  { id:'warehouse-rave', label:'Old School Warehouse Rave', description:'Fictional 1990s warehouse venue. Build a period-inspired wall of sound and DJ booth.', grid:{width:40,depth:36,height:14}, aisle:false },
  { id:'modern-club', label:'Modern Industrial Club', description:'Original industrial dance venue with contemporary AV, touring PA and show effects.', grid:{width:48,depth:36,height:16}, aisle:false },
] as const;
export type RoomPreset = typeof ROOM_PRESETS[number];
export const ROOM_KIT = [
 'seating-vip-padded-chair','seating-folding-chair','room-banquet-table','room-trestle-table','room-poseur-table','room-buffet-table','room-dancefloor-panel',
 'festival-deck-2x1','festival-deck-2x2','stand-tv-floor','screen-tv-55','screen-tv-75',
 'light-led-uplight-bar','stand-speaker-tripod','foh-sound-desk','foh-lighting-desk',
] as const;
export const CLUB_KIT=[
 'room-dj-console','dj-turntable-1210','dj-cdj-player','dj-mixer','room-horn-sub','room-horn-top','festival-subwoofer','festival-line-array',
 'room-laser-fixture','stage-hazer','festival-light-profile','light-led-uplight-bar','festival-led-outdoor','festival-deck-2x2','festival-bar-counter',
 'room-poseur-table','room-trestle-table','room-buffet-table','foh-sound-desk','foh-lighting-desk','room-dancefloor-panel',
] as const;
export const isClubRoom=(room:RoomPreset|undefined)=>room?.id==='warehouse-rave'||room?.id==='modern-club';
export const roomKitFor=(room:RoomPreset|undefined):readonly string[]=>isClubRoom(room)?CLUB_KIT:ROOM_KIT;
export const roomHasLighting=(pieces:readonly PlacedPiece[])=>pieces.some(p=>['light-led-uplight-bar','room-laser-fixture','festival-light-profile','festival-led-outdoor'].includes(p.componentId));
const sizes:Record<string,readonly [number,number]> = {
 'seating-vip-padded-chair':[.56,.61],'seating-folding-chair':[.56,.59],
 'room-banquet-table':[1.8,1.8],'room-dancefloor-panel':[1,1],
 'room-trestle-table':[1.8,.75],'room-poseur-table':[.7,.7],'room-buffet-table':[1.8,.85],
 'room-dj-console':[2.4,1],'dj-turntable-1210':[.46,.4],'dj-cdj-player':[.38,.44],'dj-mixer':[.35,.4],
 'room-horn-sub':[1.8,1.3],'room-horn-top':[1.8,1.1],'festival-subwoofer':[1.23,.97],'festival-line-array':[1.17,.69],
 'room-laser-fixture':[.36,.33],'stage-hazer':[.5,.35],'festival-light-profile':[.45,.48],
 'festival-led-outdoor':[1,.23],'festival-bar-counter':[2.51,.84],
 'festival-deck-2x1':[2,1],'festival-deck-2x2':[2,2],
 'stand-tv-floor':[.65,.65],'screen-tv-55':[1.24,.24],'screen-tv-75':[1.7,.24],
 'light-led-uplight-bar':[.85,.23],'stand-speaker-tripod':[.85,.85],
 'foh-sound-desk':[.7,.6],'foh-lighting-desk':[.7,.6],
};
export function roomPreset(tags:readonly string[]|undefined):RoomPreset|undefined{
 return ROOM_PRESETS.find(p=>tags?.includes('room:'+p.id));
}
export const isRoomKit = (id:string):boolean => Object.hasOwn(sizes,id);
type Rect = { left:number; right:number; near:number; far:number };
export function roomFootprint(piece:PlacedPiece):Rect|undefined{
 const size=sizes[piece.componentId];
 if(!size)return undefined;
 const [w,d]=piece.orientation%2?[size[1],size[0]]:size;
 const x=piece.anchor[0]*.5,z=piece.anchor[2]*.5;
 return {left:x-w/2,right:x+w/2,near:z-d/2,far:z+d/2};
}
const contains=(a:Rect,b:Rect)=>b.left>=a.left-.02&&b.right<=a.right+.02&&b.near>=a.near-.02&&b.far<=a.far+.02;
const supportedHeight:Record<string,{support:string;y:number}>={
 'dj-turntable-1210':{support:'room-dj-console',y:2},'dj-cdj-player':{support:'room-dj-console',y:2},'dj-mixer':{support:'room-dj-console',y:2},
 'room-horn-top':{support:'room-horn-sub',y:3},'festival-line-array':{support:'festival-subwoofer',y:2},
};
export const roomTargetHeight=(componentId:string)=>(supportedHeight[componentId]?.y??0)*.5;
export function roomPiecePose(componentId:string,x:number,z:number,orientation:number,pieces:readonly PlacedPiece[]):PlacedPiece{
 const p:PlacedPiece={componentId,anchor:[x,0,z],orientation};
 const fit=supportedHeight[componentId],r=roomFootprint(p);
 if(fit&&r&&pieces.some(q=>q.componentId===fit.support&&q.anchor[1]===0&&contains(roomFootprint(q)!,r)))p.anchor[1]=fit.y;
 return p;
}
const overlaps=(a:Rect,b:Rect)=> a.left<b.right-.005&&a.right>b.left+.005&&a.near<b.far-.005&&a.far>b.near+.005;
/** Game layout guides, not real-world capacity or egress approval. */
export function roomPlacementError(p:PlacedPiece,pieces:readonly PlacedPiece[],grid:GridSize,preset:RoomPreset):string|null{
 const r=roomFootprint(p);
 if(!r)return null;
 const w=grid.width*.5,d=grid.depth*.5;
 const support=supportedHeight[p.componentId];
 if(support&&p.anchor[1]!==support.y)return 'Place this piece on its matching room base first.';
 if(support&&!pieces.some(q=>q.componentId===support.support&&q.anchor[1]===0&&contains(roomFootprint(q)!,r)))return 'Matching base or console is missing.';
 if(!support&&p.anchor[1]!==0)return 'Place room furniture on the floor.';
 if(r.left<.15||r.right>w-.15||r.near<.15||r.far>d-.15)return 'Keep the whole piece inside the room.';
 if(r.far>d-1)return 'Keep the marked entrance walk clear.';
 if(preset.aisle&&r.left<w/2+.6&&r.right>w/2-.6&&r.far>3)return 'Keep the marked centre aisle clear.';
 for(const other of pieces){
   // A screen can sit within its matching display stand; other floor pieces cannot overlap.
   if((p.componentId.startsWith('screen-tv-')&&other.componentId==='stand-tv-floor')||(other.componentId.startsWith('screen-tv-')&&p.componentId==='stand-tv-floor'))continue;
   if(other.anchor[1]!==p.anchor[1])continue;
   const q=roomFootprint(other);
   if(q&&overlaps(r,q))return 'That room kit overlaps another item.';
 }
 return null;
}
