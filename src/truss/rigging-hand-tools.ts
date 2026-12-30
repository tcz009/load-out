/** Original LOAD OUT game inventory. Hardware counts are fictional game stock. */
export const TRUSS_HAND_TOOLS = [
 {id:'truss-spigot-pin',name:'Truss spigot pin',short:'Truss pin',description:'Tapered steel truss pin with pull head and retaining hole.'},
 {id:'truss-hammer',name:'Truss hammer',short:'Truss hammer',description:'Copper-faced rigging hammer with textured dark handle.'},
] as const;
/** More of the rigger's own kit. Baked by scripts/bake-rigging-kit.py; weights are game figures. */
export const RIGGING_KIT = [
 {id:'rig-pickle-control',name:'Pickle motor control',short:'Pickle',weightKg:0.7,description:'A small hand control on its own lead: green for up, red for down. The rigger runs a chain motor from where they stand.'},
 {id:'rig-rope-pulley',name:'Rope and pulley',short:'Rope and pulley',weightKg:4.2,description:'A coil of rope and a single pulley with a hook, for hauling a strap or a light up to whoever is working above.'},
 {id:'rig-kit-bag',name:'Rope and kit bag',short:'Kit bag',weightKg:3.4,description:'An open canvas bag with a stiff base and carry straps. Rope, straps and shackles go up in the basket in it.'},
 {id:'rig-tag-line',name:'Tag line',short:'Tag line',weightKg:1.6,description:'A light rope with a snap hook. Clipped to a load, it lets somebody on the floor keep it from swinging.'},
 {id:'rig-beam-padding',name:'Beam-edge padding',short:'Beam padding',weightKg:0.9,description:'A thick quilted sleeve tied round a steel beam, so its edges cannot rub the strap.'},
] as const;
export const TRUSS_TOOL_CASE = {
 id:'rig-truss-hardware-case',name:'Truss hardware flightcase',short:'Truss tool case',
 contents:[{componentId:'truss-spigot-pin',count:24},{componentId:'safety-clip',count:24},{componentId:'truss-hammer',count:1}]
} as const;
export const TRUSS_TOOL_ART_IDS=['truss-spigot-pin','safety-clip','truss-hammer','rig-truss-hardware-case','rig-truss-hardware-case-open'] as const;
