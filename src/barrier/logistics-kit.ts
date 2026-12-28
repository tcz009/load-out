/** Distinct stylised game stock for barrier logistics, also in Blueprint and
 * the 3D kit library. Names describe appearance only, never rated equipment. */
export const LOGISTICS_KIT=[
 {id:'steelshield-panel-high',name:'SteelShield-style high panel',short:'High green panel',detail:'Tall flat dark green steel sheet, bolted edge to edge and propped from behind.',dims:[2.4,3.3,.75]},
 {id:'steelshield-panel-low',name:'SteelShield-style low panel',short:'Low green panel',detail:'The same flat green steel sheet at 2.4 metres, propped from behind.',dims:[2.4,2.4,.75]},
 {id:'steelshield-pedestrian-gate',name:'SteelShield-style pedestrian gate',short:'Pedestrian gate',detail:'Solid green single gate leaf, exposed frame, hinge details and latch.',dims:[1.2,2.4,.75]},
 {id:'steelshield-vehicle-gate',name:'SteelShield-style vehicle gate',short:'Vehicle gate',detail:'Wide solid green paired gate leaves and centre closure.',dims:[3.6,2.4,.75]},
 {id:'heras-solid-panel',name:'Solid-faced Heras panel',short:'Solid Heras',detail:'Heras-style tube frame and rubber block feet with a ribbed sheet instead of mesh, so nobody sees through.',dims:[2.2,2,.7]},
 {id:'heras-clip-bag',name:'Bag of Heras fence clips',short:'Fence clips',detail:'Open woven sack of steel fence clips with their bolts in, carried down the line and fitted last.',dims:[.52,.5,.46]},
 {id:'mojo-transport-stillage',name:'Stage barrier transport stillage',short:'Barrier stillage',detail:'Open steel transport carrier, corner posts and fork pockets. Empty carrier, not extra barrier stock.',dims:[1.7,1.25,1.55]},
 {id:'steelshield-transport-stillage',name:'SteelShield transport stillage',short:'SteelShield stillage',detail:'Low galvanised rack with four corner posts, open sides and fork pockets. Empty carrier, not extra panel stock.',dims:[3.8,1.25,2.42]},
 {id:'stage-hardware-tin',name:'Green hardware ammo tin',short:'Hardware tin',detail:'Olive green steel tin with handle, hinges, latch and visible game hardware. Shared appearance for stage and barrier bolts.',dims:[.45,.32,.27]},
] as const;
export type LogisticsKitId=typeof LOGISTICS_KIT[number]['id'];
