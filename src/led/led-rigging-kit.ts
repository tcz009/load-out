/** Stylised inventory and game-plan data; never a real-world rigging specification. */
export const LED_RIG_PARTS = [
 {id:'led-stack-base-bar',name:'LED ground stacking base bar',short:'Ground base bar',description:'Two-cabinet base rail with locating hardware and rear attachment brackets.'},
 {id:'led-stack-foot',name:'LED stacking rear foot',short:'Rear foot',description:'Ground support foot with adjustable-looking pads and bolted connection plate.'},
 {id:'led-stack-rear-truss',name:'LED rear support ladder truss',short:'Rear truss',description:'Open vertical rear support frame, separate from the screen cabinet.'},
 {id:'led-stack-diagonal-brace',name:'LED rear diagonal brace',short:'Rear brace',description:'Telescopic-looking diagonal support link with eyes at both ends.'},
 {id:'led-stack-rear-connector',name:'LED cabinet rear connector',short:'Rear connector',description:'Small locking bracket attaching the cabinet to the rear support frame.'},
 {id:'led-flying-bar-500',name:'LED single-width flying bar',short:'Single flying bar',description:'Short upper hanging bar with cabinet locks and a lifting eye.'},
 {id:'led-flying-bar-1000',name:'LED double-width flying bar',short:'Double flying bar',description:'Longer upper hanging bar with two cabinet connecting positions.'},
 {id:'led-lifting-eye',name:'LED flying shackle connector',short:'Lifting connector',description:'Separate shackle-style connection piece for the game rig.'},
 {id:'led-curve-connector',name:'LED adjustable curve plate',short:'Curve connector',description:'Hinged panel joining plate for visually curved wall layouts.'},
 {id:'rig-chain-motor-compact',name:'Compact electric chain motor',short:'Compact motor',description:'Compact touring motor art with chain, hook and fabric chain bag.'},
 {id:'rig-chain-motor-heavy',name:'Large touring electric chain motor',short:'Touring motor',description:'Larger touring motor art with chain, hook and fabric chain bag.'},
] as const;
export const LED_RIG_CARGO = [
 {id:'led-stack-hardware-stillage',name:'LED ground support stillage',short:'LED support rack',dims:[3,2,2] as [number,number,number],weightKg:78,contents:[{componentId:'led-stack-base-bar',count:2},{componentId:'led-stack-foot',count:2},{componentId:'led-stack-rear-truss',count:2},{componentId:'led-stack-diagonal-brace',count:2},{componentId:'led-stack-rear-connector',count:8}]},
 {id:'led-flying-hardware-case',name:'LED flying hardware flight case',short:'LED fly bar case',dims:[3,1,2] as [number,number,number],weightKg:42,contents:[{componentId:'led-flying-bar-500',count:2},{componentId:'led-flying-bar-1000',count:2},{componentId:'led-lifting-eye',count:4},{componentId:'led-curve-connector',count:4}]},
 {id:'rig-motor-compact-case',name:'Compact chain motor flight case',short:'Compact motor case',dims:[1,1,1] as [number,number,number],weightKg:28,contents:[{componentId:'rig-chain-motor-compact',count:1}]},
 {id:'rig-motor-standard-case',name:'Standard chain motor flight case',short:'Standard motor case',dims:[2,1,1] as [number,number,number],weightKg:44,contents:[{componentId:'rig-chain-motor',count:1}]},
 {id:'rig-motor-heavy-case',name:'Large touring chain motor flight case',short:'Touring motor case',dims:[2,2,1] as [number,number,number],weightKg:66,contents:[{componentId:'rig-chain-motor-heavy',count:1}]},
] as const;
export type LedRigMode='classic'|'ground'|'flown';
export type LedRigPartId=typeof LED_RIG_PARTS[number]['id']|'rig-chain-motor';
export type RigStep={id:LedRigPartId|'ballast';name:string;at:[number,number,number];scale:number;yaw?:number};
export const LED_GROUND_STEPS:readonly RigStep[]=[
 {id:'led-stack-base-bar',name:'Left base rail',at:[-1.12,.46,-1.53],scale:2.22},
 {id:'led-stack-base-bar',name:'Right base rail',at:[1.12,.46,-1.53],scale:2.22},
 {id:'led-stack-foot',name:'Left rear foot',at:[-1.12,.43,-1.61],scale:2.22},
 {id:'led-stack-foot',name:'Right rear foot',at:[1.12,.43,-1.61],scale:2.22},
 {id:'led-stack-rear-truss',name:'Left rear frame',at:[-1.12,.50,-1.90],scale:2.22},
 {id:'led-stack-rear-truss',name:'Right rear frame',at:[1.12,.50,-1.90],scale:2.22},
 {id:'led-stack-diagonal-brace',name:'Left rear brace',at:[-1.12,.51,-1.90],scale:2.22},
 {id:'led-stack-diagonal-brace',name:'Right rear brace',at:[1.12,.51,-1.90],scale:2.22},
 {id:'ballast',name:'Left game ballast',at:[-1.12,.43,-3.0],scale:1.2},
 {id:'ballast',name:'Right game ballast',at:[1.12,.43,-3.0],scale:1.2},
 {id:'led-stack-rear-connector',name:'Lower cabinet 1 connector',at:[-1.38,1.16,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Lower cabinet 2 connector',at:[-0.86,1.16,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Lower cabinet 3 connector',at:[0.86,1.16,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Lower cabinet 4 connector',at:[1.38,1.16,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Upper cabinet 1 connector',at:[-1.38,2.28,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Upper cabinet 2 connector',at:[-0.86,2.28,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Upper cabinet 3 connector',at:[0.86,2.28,-1.84],scale:2.22},
 {id:'led-stack-rear-connector',name:'Upper cabinet 4 connector',at:[1.38,2.28,-1.84],scale:2.22},
];
export const LED_FLOWN_STEPS:readonly RigStep[]=[
 {id:'rig-chain-motor-compact',name:'Left compact motor',at:[-1.12,3.84,-1.54],scale:.88},
 {id:'rig-chain-motor-compact',name:'Right compact motor',at:[1.12,3.84,-1.54],scale:.88},
 {id:'led-lifting-eye',name:'Left lift connector',at:[-1.12,3.14,-1.54],scale:1.8},
 {id:'led-lifting-eye',name:'Right lift connector',at:[1.12,3.14,-1.54],scale:1.8},
 {id:'led-flying-bar-1000',name:'Left flying bar',at:[-1.12,2.848,-1.53],scale:2.22},
 {id:'led-flying-bar-1000',name:'Right flying bar',at:[1.12,2.848,-1.53],scale:2.22},
];
export const rigSteps=(mode:LedRigMode)=>mode==='ground'?LED_GROUND_STEPS:mode==='flown'?LED_FLOWN_STEPS:[];
export const rigCabinetOrder=(mode:LedRigMode)=>mode==='flown'?[0,1,2,3,4,5,6,7]:[4,5,6,7,0,1,2,3];
