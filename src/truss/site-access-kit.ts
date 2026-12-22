/** Stylised event game kit; not operating or site-safety instructions. */
export const SITE_PARTS=[
 {id:'site-utility-cart',name:'Site utility vehicle',short:'Utility cart',family:'plant',detail:'Four-wheel utility vehicle with cargo bed, roll cage and bench seat.'},
 {id:'site-pallet-truck',name:'Manual pallet truck',short:'Pallet truck',family:'plant',detail:'Low fork chassis, steer wheels, load rollers and curved handle.'},
 {id:'site-scissor-lift',name:'Electric scissor lift',short:'Scissor lift',family:'plant',detail:'Compact wheeled platform with folded scissor stack, railings and controls.'},
 {id:'site-mobile-tower',name:'Mobile access tower',short:'Access tower',family:'plant',detail:'Aluminium scaffold tower with platform, rungs, braces and castors.'},
 {id:'site-mesh-gate',name:'Temporary mesh pedestrian gate',short:'Mesh gate',family:'access',detail:'Galvanised mesh gate leaf, frame, latch, feet and hinges.'},
 {id:'site-fence-clamp',name:'Temporary fence clamp',short:'Fence clamp',family:'access',detail:'Twin pressed steel jaws with central bolt.'},
 {id:'site-exit-sign',name:'Event exit sign',short:'Exit sign',family:'access',detail:'Green directional graphic on a freestanding sign frame.'},
 {id:'site-direction-sign',name:'Site wayfinding sign',short:'Wayfinding',family:'access',detail:'High-contrast crew entrance sign on a freestanding frame.'},
 {id:'site-wheelie-bin',name:'Event wheelie bin',short:'Wheelie bin',family:'welfare',detail:'Moulded body, hinged lid, handles and rubber wheels.'},
 {id:'site-fire-point',name:'Mobile fire point',short:'Fire point',family:'welfare',detail:'Red stand with two distinct extinguishers and a graphic backboard.'},
 {id:'site-tower-light',name:'Towable site lighting tower',short:'Tower light',family:'plant',detail:'Trailer enclosure, outriggers, telescopic mast and four floodlights.'}
] as const;
export const SITE_ART_IDS=SITE_PARTS.map(p=>p.id);
export const SITE_PLAN=[
 {id:'site-mesh-gate',x:0,z:3,rot:0,task:'Set the crew gate at the entrance'},
 {id:'site-fence-clamp',x:1.22,z:3,rot:0,task:'Fit the gate clamp'},
 {id:'site-exit-sign',x:-3.4,z:2.4,rot:0,task:'Mark the exit'},
 {id:'site-direction-sign',x:3.4,z:2.4,rot:0,task:'Mark crew access'},
 {id:'site-wheelie-bin',x:-3.9,z:.1,rot:0,task:'Set the waste point'},
 {id:'site-fire-point',x:3.9,z:.1,rot:0,task:'Set the fire point'},
 {id:'site-tower-light',x:-4.1,z:-2.7,rot:0,task:'Position the site lighting tower'},
 {id:'site-pallet-truck',x:3.7,z:-2,rot:Math.PI/2,task:'Park the pallet truck in its bay'},
 {id:'site-scissor-lift',x:3.8,z:-4.5,rot:0,task:'Park the scissor lift'},
 {id:'site-mobile-tower',x:-3.8,z:-5.2,rot:0,task:'Position the access tower'}
] as const;
