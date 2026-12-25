/** Distinct stylised game stock for barrier logistics, also in Blueprint and
 * the 3D kit library. Names describe appearance only, never rated equipment. */
export const LOGISTICS_KIT=[
 {id:'steelshield-panel-high',name:'SteelShield-style high panel',short:'High green panel',detail:'Tall solid green corrugated steel, framed ends and separate base.',dims:[2.4,3.3,.75]},
 {id:'steelshield-panel-low',name:'SteelShield-style low panel',short:'Low green panel',detail:'Shorter solid green corrugated steel panel with galvanised frame.',dims:[2.4,2.4,.75]},
 {id:'steelshield-pedestrian-gate',name:'SteelShield-style pedestrian gate',short:'Pedestrian gate',detail:'Solid green single gate leaf, exposed frame, hinge details and latch.',dims:[1.2,2.4,.75]},
 {id:'steelshield-vehicle-gate',name:'SteelShield-style vehicle gate',short:'Vehicle gate',detail:'Wide solid green paired gate leaves and centre closure.',dims:[3.6,2.4,.75]},
 {id:'mojo-transport-stillage',name:'Stage barrier transport stillage',short:'Barrier stillage',detail:'Open steel transport carrier, corner posts and fork pockets. Empty carrier, not extra barrier stock.',dims:[1.7,1.25,1.55]},
 {id:'steelshield-transport-stillage',name:'SteelShield transport stillage',short:'SteelShield stillage',detail:'Long steel transport rack, open top and fork pockets. Empty carrier, not extra panel stock.',dims:[3.8,1.25,1.55]},
 {id:'stage-hardware-tin',name:'Green hardware ammo tin',short:'Hardware tin',detail:'Olive green steel tin with handle, hinges, latch and visible game hardware. Shared appearance for stage and barrier bolts.',dims:[.45,.32,.27]},
] as const;
export type LogisticsKitId=typeof LOGISTICS_KIT[number]['id'];
