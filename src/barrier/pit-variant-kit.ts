/** Original, stylised art metadata for LOAD OUT. Only the named 1m straight
 * and 2m gate have a known nominal width. Other envelopes, drawing connectors,
 * and transport animation spacings are approximate fictional game values,
 * not manufacturer drawings, engineering dimensions or operating guidance. */
export type PitConnector={readonly x:number;readonly z:number;readonly headingDeg:number};
export type PitKitEntry={readonly id:string;readonly name:string;readonly short:string;readonly detail:string;readonly dims:readonly [number,number,number];readonly variant:'straight'|'angle'|'reverse-angle'|'flexible'|'gate'|'snake-gate'|'end'|'folded'|'dolly'|'queue';readonly angleDeg?:number;readonly nominalWidth?:number;readonly connectors?:readonly PitConnector[];readonly capacity?:number;readonly contents?:number;readonly bounds?:readonly [number,number,number,number]};
const straight=(width:number):readonly PitConnector[]=>[{x:-width/2,z:0,headingDeg:180},{x:width/2,z:0,headingDeg:0}];
/** True, two-facet game centreline. Root is midpoint of the chord. Positive
 * angles bend the middle away from the crowd face (+Z). Heading 0 is +X,
 * +90 is +Z; the headings are outward, not three.js yaw. */
export function pitBend(angleDeg:number){
 const half=angleDeg*Math.PI/360,chord=Math.cos(half),rise=Math.sin(half)/2;
 return {chord,rise,connectors:[{x:-chord/2,z:0,headingDeg:180-angleDeg/2},{x:chord/2,z:0,headingDeg:angleDeg/2}] as const};
}
const angle=<Id extends string>(id:Id,deg:number,variant:PitKitEntry['variant']='angle',label=String(Math.abs(deg))+'°'):PitKitEntry & {readonly id:Id}=>{
 const {chord,rise,connectors}=pitBend(deg),s=Math.abs(Math.sin(deg*Math.PI/360));
 return {id,name:label+' aluminium pit barrier',short:variant==='reverse-angle'?'Reverse pit angle':variant==='flexible'?'Flexi pit section':label+' pit angle',variant,angleDeg:deg,nominalWidth:1,dims:[chord+1.20*s+.06,1.22,1.2*Math.cos(deg*Math.PI/360)+Math.abs(rise)+.06],connectors,detail:'Two visibly faceted perforated panels, continuous patterned crowd plate, rear step and braces. Approximate in-game geometry only.'};
};
const PIT_VARIANT_RAW=[
 {id:'pit-straight-1m',name:'1m aluminium pit barrier',short:'1m straight pit',variant:'straight',nominalWidth:1,dims:[1.00,1.22,1.22],connectors:straight(1),detail:'Nominal 1m straight crowd-facing perforated aluminium fence, patterned crowd plate, separate rear braces and raised security step.'},
 angle('pit-angle-45',45),
 angle('pit-angle-22p5',22.5),
 angle('pit-angle-11p25',11.25),
 angle('pit-angle-5p63',5.625,'angle','5.63°'),
 angle('pit-reverse-angle',-45,'reverse-angle','Reverse angle'),
 angle('pit-flexible',30,'flexible','Flexi'),
 {id:'pit-gate-1m',name:'Single front-of-stage gate',short:'Single pit gate',variant:'gate',nominalWidth:1,dims:[1.00,1.22,1.22],connectors:straight(1),detail:'Distinct hinged perforated access leaf, latch, gate jambs and checkerplate threshold; approximate game dimensions.'},
 {id:'pit-snake-gate',name:'Snake gate pit section',short:'Snake gate',variant:'snake-gate',nominalWidth:1,dims:[1.00,1.22,1.46],connectors:straight(1),detail:'Recessed access leaf with two visible return sides and offset floor envelope; fictional game variant, not a site design.'},
 {id:'pit-gate-2m',name:'2m front-of-stage gate',short:'2m pit gate',variant:'gate',nominalWidth:2,dims:[2.00,1.22,1.22],connectors:straight(2),detail:'Nominal 2m twin-leaf perforated gate, separate hinge lines, centre latch and patterned threshold.'},
 {id:'pit-end-left',name:'Stage-left pit end piece',short:'Left pit end',variant:'end',nominalWidth:.68,dims:[.68,1.22,1.20],connectors:[{x:.34,z:0,headingDeg:0}],detail:'Tapered left terminal with one connecting edge; opposite end is visually capped. Approximate game geometry.'},
 {id:'pit-end-right',name:'Stage-right pit end piece',short:'Right pit end',variant:'end',nominalWidth:.68,dims:[.68,1.22,1.20],connectors:[{x:-.34,z:0,headingDeg:180}],detail:'Mirrored right terminal with one connecting edge; opposite end is visually capped. Approximate game geometry.'},
 {id:'pit-folded',name:'Folded aluminium pit barrier',short:'Folded pit barrier',variant:'folded',dims:[1.00,.13,1.20],detail:'One compact folded game section, with patterned plate, visible perforated face and nested braces. Not additional installed stock.'},
 {id:'pit-dolly-empty',name:'Empty pit transport dolly',short:'Empty pit dolly',variant:'dolly',dims:[1.23,1.70,1.43],capacity:9,contents:0,detail:'Open steel carrier with four detailed swivel castors and visible empty frame; fictional nine-piece transport animation.'},
 {id:'pit-dolly-loaded',name:'Loaded dolly · nine folded pit barriers',short:'9-piece pit dolly',variant:'dolly',dims:[1.23,1.70,1.43],capacity:9,contents:9,detail:'Same dolly carrying nine individually recognisable folded game sections. Carrier contents counted in game, not extra stock.'},
 {id:'queue-belt-chrome-black',name:'Chrome queue belt run · black',short:'Chrome / black belt',variant:'queue',dims:[1.56,.99,.28],detail:'Two chrome-bodied posts with heavy round bases and a taut black retractable fabric belt; game queue dressing.'},
 {id:'queue-belt-chrome-red',name:'Chrome queue belt run · red',short:'Chrome / red belt',variant:'queue',dims:[1.56,.99,.28],detail:'Two chrome-bodied posts with heavy round bases and a taut red retractable fabric belt; game queue dressing.'},
] as const satisfies readonly PitKitEntry[];
/** Stable artwork IDs used by the game catalogue and inventory. */
export type PitVariantId='pit-straight-1m'|'pit-angle-45'|'pit-angle-22p5'|'pit-angle-11p25'|'pit-angle-5p63'|'pit-reverse-angle'|'pit-flexible'|'pit-gate-1m'|'pit-snake-gate'|'pit-gate-2m'|'pit-end-left'|'pit-end-right'|'pit-folded'|'pit-dolly-empty'|'pit-dolly-loaded'|'queue-belt-chrome-black'|'queue-belt-chrome-red';
export const PIT_DOLLY_VISUAL={deckY:.23,stackStep:.155,capacity:9} as const;


/** Measured from the actual exported GLBs (rounded to 0.1mm for game art).
 * Local root stays on the barrier centreline rather than the asymmetric bbox.
 * This is visual collision metadata, NOT real-world clearance specification. */
export const PIT_VARIANT_GEOMETRY={
 'pit-straight-1m':{dims:[1.031,1.203,1.231],bounds:[-0.5155,0.5155,-0.5705,0.6605],triangles:750,drawCalls:5,bytes:238008},
 'pit-angle-45':{dims:[1.3833,1.2081,1.4241],bounds:[-0.6917,0.6917,-0.8095,0.6146],triangles:1472,drawCalls:5,bytes:271196},
 'pit-angle-22p5':{dims:[1.2317,1.2057,1.3315],bounds:[-0.6159,0.6159,-0.6809,0.6506],triangles:1472,drawCalls:5,bytes:271208},
 'pit-angle-11p25':{dims:[1.137,1.2044,1.2823],bounds:[-0.5685,0.5685,-0.6234,0.6588],triangles:1472,drawCalls:5,bytes:271212},
 'pit-angle-5p63':{dims:[1.0854,1.2037,1.2569],bounds:[-0.5427,0.5427,-0.5964,0.6605],triangles:1472,drawCalls:5,bytes:271212},
 'pit-reverse-angle':{dims:[1.4522,1.2081,1.4383],bounds:[-0.7261,0.7261,-0.5309,0.9074],triangles:1472,drawCalls:5,bytes:271208},
 'pit-flexible':{dims:[1.2881,1.2064,1.3631],bounds:[-0.644,0.644,-0.7217,0.6414],triangles:1628,drawCalls:6,bytes:278932},
 'pit-gate-1m':{dims:[1.031,1.203,1.231],bounds:[-0.5155,0.5155,-0.5705,0.6605],triangles:770,drawCalls:5,bytes:238380},
 'pit-snake-gate':{dims:[1.1692,1.211,1.231],bounds:[-0.5846,0.5846,-0.8105,0.4205],triangles:1610,drawCalls:5,bytes:277744},
 'pit-gate-2m':{dims:[2.031,1.203,1.231],bounds:[-1.0155,1.0155,-0.5705,0.6605],triangles:1512,drawCalls:5,bytes:271340},
 'pit-end-left':{dims:[0.724,1.1953,1.231],bounds:[-0.362,0.362,-0.5705,0.6605],triangles:222,drawCalls:5,bytes:216224},
 'pit-end-right':{dims:[0.724,1.1953,1.231],bounds:[-0.362,0.362,-0.5705,0.6605],triangles:222,drawCalls:5,bytes:216228},
 'pit-folded':{dims:[0.996,0.1081,1.19],bounds:[-0.498,0.498,-0.595,0.595],triangles:214,drawCalls:5,bytes:215796},
 'pit-dolly-empty':{dims:[1.265,1.7,1.478],bounds:[-0.6325,0.6325,-0.739,0.739],triangles:2548,drawCalls:4,bytes:102312},
 'pit-dolly-loaded':{dims:[1.265,1.7,1.478],bounds:[-0.6325,0.6325,-0.739,0.739],triangles:4474,drawCalls:8,bytes:418208},
 'queue-belt-chrome-black':{dims:[1.56,0.99,0.28],bounds:[-0.78,0.78,-0.14,0.14],triangles:892,drawCalls:4,bytes:41804},
 'queue-belt-chrome-red':{dims:[1.56,0.99,0.28],bounds:[-0.78,0.78,-0.14,0.14],triangles:892,drawCalls:4,bytes:41796},
} as const satisfies Readonly<Record<PitVariantId,{readonly dims:readonly [number,number,number];readonly bounds:readonly [number,number,number,number];readonly triangles:number;readonly drawCalls:number;readonly bytes:number}>>;
export type PitVariantEntry=PitKitEntry & {readonly id:PitVariantId;readonly bounds:readonly [number,number,number,number]};
export const PIT_VARIANT_KIT:readonly PitVariantEntry[]=PIT_VARIANT_RAW.map(p=>{const data=PIT_VARIANT_GEOMETRY[p.id];return {...p,dims:data.dims,bounds:data.bounds};});
export const PIT_VARIANT_BOUNDS:Readonly<Record<PitVariantId,readonly [number,number,number,number]>>=Object.fromEntries(PIT_VARIANT_KIT.map(p=>[p.id,p.bounds])) as Record<PitVariantId,readonly [number,number,number,number]>;
export const PIT_VARIANT_BY_ID:Readonly<Record<PitVariantId,PitVariantEntry>>=Object.fromEntries(PIT_VARIANT_KIT.map(p=>[p.id,p])) as Record<PitVariantId,PitVariantEntry>;
