import type {Solid} from '../plant/forklift-motion';
/** Event compound round the yard, all from the game's approved inventory:
 * [model, x, z, yaw, half width x, half depth z]. The halves are what the
 * forklift and crew meet; places are clear of every driving route. */
export const PLACES=[
 ['crew-office-cabin',-16.95,-3.4,Math.PI,1.55,3.2],['crew-welfare-cabin',-16.95,-13.4,Math.PI,1.55,3.2],
 ['welfare-portable-wc',-17.6,10.7,Math.PI/2,.68,.6],['welfare-portable-wc',-17.6,11.95,Math.PI/2,.68,.6],['welfare-portable-wc',-17.6,13.2,Math.PI/2,.68,.6],['welfare-handwash-station',-17.75,14.6,Math.PI/2,.4,.85],
 ['power-generator-trailer',-3.4,-17.35,0,1.75,.9],['welfare-water-ibc',-.4,-17.6,0,.66,.6],
 ['festival-coffee-van',12.6,3.4,Math.PI,1.55,3.45],['festival-burger-van',12.6,12.2,Math.PI,1.55,3.45],['festival-bar-counter',9.4,14.6,Math.PI,1.3,.45],
 ['flooring-heavy-pallet-loaded',3,-17.3,0,1.68,.95],
] as const;
export const FESTOON=[[8.7,-.6],[8.7,4.4],[8.7,9.4]] as const;
/** Touring cases, bins and the fire point backstage: [model, x, z, half x, half z]. */
export const BACKSTAGE=[['signal-audio-trunk',6.2,-7.2,.6,.4],['control-audio-rack',7.6,-7.2,.4,.45],['foh-sound-desk-case',8.4,-8.6,.75,.5],['signal-audio-trunk',8.5,-10,.6,.4],['site-wheelie-bin',8.6,-16.8,.35,.4],['site-wheelie-bin',7.8,-16.8,.35,.4],['site-fire-point',4.4,-6.9,.45,.35],['heras-stillage',5.9,-17.75,1.45,.6]] as const;
/** The stage, built from the same event stock: [model, x, y, z, yaw, scale].
 * Its deck is 5.6 by 2.5 m with its top at .78, centred on (1.4, -4.7). */
export const TRUSS_Z=-3.55,TOWERS=[-2.25,4.62] as const;
export const STAGE_KIT:readonly (readonly [string,number,number,number,number,readonly [number,number,number]])[]=[
 ...[-.467,1.4,3.267].flatMap(x=>[-5.325,-4.075].map(z=>['festival-deck-2x1',x,.63,z,0,[.9335,1,1.25]] as const)),
 // Steps at the side: four closed treads up to the deck.
 ...[0,1,2,3].map(i=>['festival-deck-2x1',-2.33+i*.26,0,-5.2,Math.PI/2,[.43,1.3*(i+1),.27]] as const),
 ['festival-guardrail',4.12,.78,-4.7,Math.PI/2,[1.16,.95,1]],['festival-guardrail',-1.32,.78,-4.1,Math.PI/2,[.56,.95,1]],
 ['band-wedge',.5,.78,-3.72,Math.PI,[1,1,1]],['band-wedge',2.5,.78,-3.72,Math.PI,[1,1,1]],['band-bass-stack',2.0,.78,-5.62,0,[1,1,1]],['band-guitar-combo',.7,.78,-5.62,0,[1,1,1]],
 // Sound desk riser.
 ...[.75,2.45].map(x=>['festival-deck-2x1',x,0,8.2,0,[.85,1.333,1.7]] as const),
];
export const DRESSING_SOLIDS:readonly Solid[]=[...PLACES.map(([id,x,z,,hx,hz])=>({id,x,z,hx,hz,y0:0,y1:3.1})),...BACKSTAGE.map(([id,x,z,hx,hz])=>({id,x,z,hx,hz,y0:0,y1:1.4})),...TOWERS.map(x=>({id:'stage-tower',x,z:TRUSS_Z,hx:.2,hz:.2,y0:0,y1:4})),...FESTOON.map(([x,z])=>({id:'festoon',x,z,hx:.33,hz:.33,y0:0,y1:2.7}))];
