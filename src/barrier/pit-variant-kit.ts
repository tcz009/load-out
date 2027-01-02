/** Original, stylised art metadata for LOAD OUT. Only the named 1m straight
 * and 2m gate have a known nominal width. Other envelopes, drawing connectors,
 * and transport animation spacings are approximate fictional game values,
 * not manufacturer drawings, engineering dimensions or operating guidance. */
export type PitConnector={readonly x:number;readonly z:number;readonly headingDeg:number};
export type PitKitEntry={readonly id:string;readonly name:string;readonly short:string;readonly detail:string;readonly dims:readonly [number,number,number];readonly variant:'straight'|'angle'|'reverse-angle'|'flexible'|'gate'|'snake-gate'|'cable-gate'|'mega-gate'|'snake-runner'|'vario'|'footplate-free-flex'|'wedge'|'end'|'folded'|'dolly'|'queue';readonly angleDeg?:number;readonly finish?:'black'|'silver';readonly nominalWidth?:number;readonly connectors?:readonly PitConnector[];readonly capacity?:number;readonly contents?:number;readonly bounds?:readonly [number,number,number,number]};
const straight=(width:number):readonly PitConnector[]=>[{x:-width/2,z:0,headingDeg:180},{x:width/2,z:0,headingDeg:0}];
/** True, two-facet game centreline. Root is midpoint of the chord. Positive
 * angles bend the middle away from the crowd face (+Z). Heading 0 is +X,
 * +90 is +Z; the headings are outward, not three.js yaw. */
export function pitBend(angleDeg:number){
 const half=angleDeg*Math.PI/360,chord=Math.cos(half),rise=Math.sin(half)/2;
 return {chord,rise,connectors:[{x:-chord/2,z:0,headingDeg:180-angleDeg/2},{x:chord/2,z:0,headingDeg:angleDeg/2}] as const};
}
/** Fixed corners: one flat upright along the chord, the bend shared between its two ends. */
export const flatCorner=(item:{variant:string;angleDeg?:number})=>(item.variant==='angle'||item.variant==='reverse-angle')&&[22.5,45].includes(Math.abs(item.angleDeg??0));
const angle=<Id extends string>(id:Id,deg:number,variant:PitKitEntry['variant']='angle',label=String(Math.abs(deg))+'°'):PitKitEntry & {readonly id:Id}=>{
 const {chord,rise,connectors}=pitBend(deg),s=Math.abs(Math.sin(deg*Math.PI/360));
 return {id,name:label+' aluminium pit barrier',short:variant==='reverse-angle'?'Reverse pit angle':variant==='flexible'?'Flexi pit section':label+' pit angle',variant,angleDeg:deg,nominalWidth:1,dims:[chord+1.20*s+.06,1.22,1.2*Math.cos(deg*Math.PI/360)+Math.abs(rise)+.06],connectors,detail:'Two visibly faceted perforated panels, continuous patterned crowd plate, rear step and braces. Approximate in-game geometry only.'};
};
/** Original preset shapes for the editor; no real configuration or certification. */
const preset=<Id extends string>(id:Id,name:string,variant:PitKitEntry['variant'],deg:number,width=1,detail=''):PitKitEntry&{readonly id:Id}=>{
 const b=pitBend(deg);
 return {id,name,short:name,variant,angleDeg:deg,nominalWidth:width,dims:[width,1.22,1.22],connectors:b.connectors.map(c=>({...c,x:c.x*width})),detail};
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
 {id:'pit-cable-gate',name:'Cable-entry pit gate',short:'Cable pass-through',variant:'cable-gate',nominalWidth:1,dims:[1.00,1.22,1.22],connectors:straight(1),detail:'Original game gate with a raised perforated leaf, clear lower opening and separate frame feet. Fictional drawing stock, not a real crowd-safety or cable-routing design.'},
 {id:'pit-snake-gate',name:'Snake gate pit section',short:'Snake gate',variant:'snake-gate',nominalWidth:1,dims:[1.00,1.22,1.46],connectors:straight(1),detail:'Recessed access leaf with two visible return sides and offset floor envelope; fictional game variant, not a site design.'},
 {id:'pit-gate-2m',name:'2m front-of-stage gate',short:'2m pit gate',variant:'gate',nominalWidth:2,dims:[2.00,1.22,1.22],connectors:straight(2),detail:'Nominal 2m twin-leaf perforated gate, separate hinge lines, centre latch and patterned threshold.'},
 {id:'pit-mega-exit',name:'Mega Exit · emergency vehicle double gate',short:'Mega Exit gate',variant:'mega-gate',nominalWidth:4.37,dims:[4.37,1.65,1.25],connectors:straight(4.37),detail:'Wide green twin-wing vehicle gate, black textured floorplate and solid end housings. Original fictional visual game stock, not a real access specification.'},
 {id:'pit-end-left',name:'Stage-left pit end piece',short:'Left pit end',variant:'end',nominalWidth:.68,dims:[.68,1.22,1.20],connectors:[{x:.34,z:0,headingDeg:0}],detail:'Tapered left terminal with one connecting edge; opposite end is visually capped. Approximate game geometry.'},
 {id:'pit-end-right',name:'Stage-right pit end piece',short:'Right pit end',variant:'end',nominalWidth:.68,dims:[.68,1.22,1.20],connectors:[{x:-.34,z:0,headingDeg:180}],detail:'Mirrored right terminal with one connecting edge; opposite end is visually capped. Approximate game geometry.'},
 {id:'pit-folded',name:'Folded aluminium pit barrier',short:'Folded pit barrier',variant:'folded',dims:[1.00,.13,1.20],detail:'One compact folded game section, with patterned plate, visible perforated face and nested braces. Not additional installed stock.'},
 {id:'pit-dolly-empty',name:'Empty pit transport dolly',short:'Empty pit dolly',variant:'dolly',dims:[1.23,1.70,1.43],capacity:9,contents:0,detail:'Black square-tube carrier with open fork channels, detailed swivel castors, handles and visible empty frame; fictional nine-piece transport animation.'},
 {id:'pit-dolly-loaded',name:'Loaded dolly · nine folded pit barriers',short:'9-piece pit dolly',variant:'dolly',dims:[1.23,1.70,1.43],capacity:9,contents:9,detail:'Same open-sided black dolly carrying nine separate horizontally nested, folded aluminium game sections. Carrier contents counted in game, not extra stock.'},
 {id:'queue-belt-chrome-black',name:'Chrome queue belt run · black',short:'Chrome / black belt',variant:'queue',dims:[1.56,.99,.28],detail:'Two chrome-bodied posts with heavy round bases and a taut black retractable fabric belt; game queue dressing.'},
 {id:'queue-belt-chrome-red',name:'Chrome queue belt run · red',short:'Chrome / red belt',variant:'queue',dims:[1.56,.99,.28],detail:'Two chrome-bodied posts with heavy round bases and a taut red retractable fabric belt; game queue dressing.'},
 {id:'pit-g3-black-1m',name:'G3-style black 1m pit section',short:'Black 1m pit',variant:'straight',finish:'black',nominalWidth:1,dims:[1,1.22,1.22],connectors:straight(1),detail:'Black coated upright and silver patterned floorplate. Original game visual stock.'},
 {id:'pit-straight-half-silver',name:'Silver half-metre pit section',short:'Silver half pit',variant:'straight',finish:'silver',nominalWidth:.5,dims:[.5,1.22,1.22],connectors:straight(.5),detail:'Distinct narrow half section with silver perforated upright and floorplate.'},
 {id:'pit-g3-black-half',name:'G3-style black half-metre pit section',short:'Black half pit',variant:'straight',finish:'black',nominalWidth:.5,dims:[.5,1.22,1.22],connectors:straight(.5),detail:'Black coated half-width upright, silver checkerplate, distinct catalogue piece.'},
 angle('pit-reverse-22p5',-22.5,'reverse-angle','Reverse 22.5°'),
 {id:'pit-snake-runner',name:'Narrow Snake Runner',short:'Snake Runner',variant:'snake-runner',nominalWidth:1,dims:[1,1.22,1.22],connectors:straight(1),detail:'Half-width hinged leaf beside a fixed straight mesh upright, distinct narrow gate. Game visual only; no real operating instructions.'},
 preset('pit-wedge-5p5','Narrow 5.5° wedge','wedge',5.5,.46,'A narrow angled insert with silver steel plate and tiny perforated upright; distinct from full-width angle stock.'),
 preset('pit-vario-30','Vario corner · +30° game preset','vario',30,1,'Single vertical hinge and two visible overlapping floor lobes; no rear step. Select the matching static game preset; not an adjustable real equipment model.'),
 preset('pit-vario-reverse-30','Vario corner · −30° game preset','vario',-30,1,'Reverse game preset with a central vertical hinge and overlapping silver floor lobes; no rear step.'),
 preset('pit-flex-60','Flex corner · +60° game preset','footplate-free-flex',60,1,'Two visible hinges, three upright facets, no floorplate or rear step. Static game preset only; select the reverse preset for the opposite bend.'),
 preset('pit-flex-reverse-60','Flex corner · −60° game preset','footplate-free-flex',-60,1,'Reverse three-facet upright with two hinges and no floorplate. Static game preset only.'),
] as const satisfies readonly PitKitEntry[];
/** Stable artwork IDs used by the game catalogue and inventory. */
export type PitVariantId='pit-straight-1m'|'pit-angle-45'|'pit-angle-22p5'|'pit-angle-11p25'|'pit-angle-5p63'|'pit-reverse-angle'|'pit-flexible'|'pit-gate-1m'|'pit-cable-gate'|'pit-snake-gate'|'pit-gate-2m'|'pit-mega-exit'|'pit-end-left'|'pit-end-right'|'pit-folded'|'pit-dolly-empty'|'pit-dolly-loaded'|'queue-belt-chrome-black'|'queue-belt-chrome-red'|'pit-g3-black-1m'|'pit-straight-half-silver'|'pit-g3-black-half'|'pit-reverse-22p5'|'pit-snake-runner'|'pit-wedge-5p5'|'pit-vario-30'|'pit-vario-reverse-30'|'pit-flex-60'|'pit-flex-reverse-60';
export const PIT_DOLLY_VISUAL={deckY:.23,stackStep:.155,capacity:9} as const;


/** Measured from the actual exported GLBs (rounded to 0.1mm for game art).
 * Local root stays on the barrier centreline rather than the asymmetric bbox.
 * This is visual collision metadata, NOT real-world clearance specification. */
export const PIT_VARIANT_GEOMETRY={
 'pit-straight-1m':{dims:[1.031,1.203,1.231],bounds:[-0.5155,0.5155,-0.5705,0.6605],triangles:750,drawCalls:5,bytes:238008},
 'pit-angle-45':{dims:[1.3833,1.2076,1.1404],bounds:[-0.6917,0.6917,-0.5286,0.6118],triangles:786,drawCalls:6,bytes:235364},
 'pit-angle-22p5':{dims:[1.2317,1.2057,1.2081],bounds:[-0.6159,0.6159,-0.5599,0.6482],triangles:774,drawCalls:6,bytes:234536},
 'pit-angle-11p25':{dims:[1.137,1.2044,1.2823],bounds:[-0.5685,0.5685,-0.6234,0.6588],triangles:1472,drawCalls:5,bytes:271212},
 'pit-angle-5p63':{dims:[1.0854,1.2037,1.2569],bounds:[-0.5427,0.5427,-0.5964,0.6605],triangles:1472,drawCalls:5,bytes:271212},
 'pit-reverse-angle':{dims:[1.4522,1.2076,1.1404],bounds:[-0.7261,0.7261,-0.5286,0.6118],triangles:582,drawCalls:6,bytes:225096},
 'pit-flexible':{dims:[1.2881,1.2064,1.3631],bounds:[-0.644,0.644,-0.7217,0.6414],triangles:1628,drawCalls:6,bytes:278932},
 'pit-gate-1m':{dims:[1.031,1.203,1.231],bounds:[-0.5155,0.5155,-0.5705,0.6605],triangles:770,drawCalls:5,bytes:238380},
 'pit-cable-gate':{dims:[1.073,1.1805,1.19],bounds:[-0.5365,0.5365,-0.56,0.63],triangles:574,drawCalls:5,bytes:245044},
 'pit-snake-gate':{dims:[1.1692,1.211,1.231],bounds:[-0.5846,0.5846,-0.8105,0.4205],triangles:1610,drawCalls:5,bytes:277744},
 'pit-gate-2m':{dims:[2.031,1.203,1.231],bounds:[-1.0155,1.0155,-0.5705,0.6605],triangles:1512,drawCalls:5,bytes:271340},
 'pit-mega-exit':{dims:[4.37,1.2653,1.3027],bounds:[-2.185,2.185,-0.6514,0.6514],triangles:2684,drawCalls:6,bytes:322108},
 'pit-end-left':{dims:[0.724,1.1953,1.231],bounds:[-0.362,0.362,-0.5705,0.6605],triangles:222,drawCalls:5,bytes:216224},
 'pit-end-right':{dims:[0.724,1.1953,1.231],bounds:[-0.362,0.362,-0.5705,0.6605],triangles:222,drawCalls:5,bytes:216228},
 'pit-folded':{dims:[0.996,0.1081,1.19],bounds:[-0.498,0.498,-0.595,0.595],triangles:314,drawCalls:5,bytes:233624},
 'pit-dolly-empty':{dims:[1.265,1.7,1.478],bounds:[-0.6325,0.6325,-0.739,0.739],triangles:1660,drawCalls:4,bytes:98680},
 'pit-dolly-loaded':{dims:[1.265,1.7,1.478],bounds:[-0.6325,0.6325,-0.739,0.739],triangles:4486,drawCalls:8,bytes:474072},
 'queue-belt-chrome-black':{dims:[1.56,0.99,0.28],bounds:[-0.78,0.78,-0.14,0.14],triangles:892,drawCalls:4,bytes:41804},
 'queue-belt-chrome-red':{dims:[1.56,0.99,0.28],bounds:[-0.78,0.78,-0.14,0.14],triangles:892,drawCalls:4,bytes:41796},
 'pit-g3-black-1m':{dims:[1.031,1.203,1.231],bounds:[-0.5155,0.5155,-0.5705,0.6605],triangles:750,drawCalls:5,bytes:250736},
 'pit-straight-half-silver':{dims:[0.531,1.203,1.231],bounds:[-0.2655,0.2655,-0.5705,0.6605],triangles:750,drawCalls:5,bytes:250636},
 'pit-g3-black-half':{dims:[0.531,1.203,1.231],bounds:[-0.2655,0.2655,-0.5705,0.6605],triangles:750,drawCalls:5,bytes:250744},
 'pit-reverse-22p5':{dims:[1.2668,1.2057,1.2081],bounds:[-0.6334,0.6334,-0.5599,0.6482],triangles:786,drawCalls:6,bytes:235376},
 'pit-snake-runner':{dims:[1.0155,1.2135,1.231],bounds:[-0.5155,0.5,-0.5705,0.6605],triangles:1472,drawCalls:5,bytes:282520},
 'pit-wedge-5p5':{dims:[0.5448,1.2037,1.2433],bounds:[-0.2724,0.2724,-0.5828,0.6605],triangles:1472,drawCalls:5,bytes:283828},
 'pit-vario-30':{dims:[1.2881,1.2064,1.3631],bounds:[-0.644,0.644,-0.7217,0.6414],triangles:1064,drawCalls:6,bytes:268728},
 'pit-vario-reverse-30':{dims:[1.3346,1.2064,1.3694],bounds:[-0.6673,0.6673,-0.5541,0.8152],triangles:1064,drawCalls:6,bytes:268740},
 'pit-flex-60':{dims:[0.927,1.1325,0.2897],bounds:[-0.4635,0.4635,-0.258,0.0317],triangles:1362,drawCalls:5,bytes:211192},
 'pit-flex-reverse-60':{dims:[0.8907,1.1325,0.2895],bounds:[-0.4453,0.4453,-0.0655,0.224],triangles:1362,drawCalls:5,bytes:211192},
} as const satisfies Readonly<Record<PitVariantId,{readonly dims:readonly [number,number,number];readonly bounds:readonly [number,number,number,number];readonly triangles:number;readonly drawCalls:number;readonly bytes:number}>>;
export type PitVariantEntry=PitKitEntry & {readonly id:PitVariantId;readonly bounds:readonly [number,number,number,number]};
export const PIT_VARIANT_KIT:readonly PitVariantEntry[]=PIT_VARIANT_RAW.map(p=>{const data=PIT_VARIANT_GEOMETRY[p.id];return {...p,dims:data.dims,bounds:data.bounds};});
export const PIT_VARIANT_BOUNDS:Readonly<Record<PitVariantId,readonly [number,number,number,number]>>=Object.fromEntries(PIT_VARIANT_KIT.map(p=>[p.id,p.bounds])) as Record<PitVariantId,readonly [number,number,number,number]>;
export const PIT_VARIANT_BY_ID:Readonly<Record<PitVariantId,PitVariantEntry>>=Object.fromEntries(PIT_VARIANT_KIT.map(p=>[p.id,p])) as Record<PitVariantId,PitVariantEntry>;
