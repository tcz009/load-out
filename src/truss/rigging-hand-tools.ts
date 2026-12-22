/** Original LOAD OUT game inventory. Hardware counts are fictional game stock. */
export const TRUSS_HAND_TOOLS = [
 {id:'truss-spigot-pin',name:'Truss spigot pin',short:'Truss pin',description:'Tapered steel truss pin with pull head and retaining hole.'},
 {id:'truss-hammer',name:'Truss hammer',short:'Truss hammer',description:'Copper-faced rigging hammer with textured dark handle.'},
] as const;
export const TRUSS_TOOL_CASE = {
 id:'rig-truss-hardware-case',name:'Truss hardware flightcase',short:'Truss tool case',
 contents:[{componentId:'truss-spigot-pin',count:24},{componentId:'safety-clip',count:24},{componentId:'truss-hammer',count:1}]
} as const;
export const TRUSS_TOOL_ART_IDS=['truss-spigot-pin','safety-clip','truss-hammer','rig-truss-hardware-case','rig-truss-hardware-case-open'] as const;
