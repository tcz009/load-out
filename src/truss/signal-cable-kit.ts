/** Original LOAD OUT simulated kit/patch plan, not an electrical guide. */
export const SIGNAL_LEADS=[
 {id:'signal-xlr-lead',name:'Three-pin XLR microphone lead',short:'XLR lead',family:'audio',connector:'xlr',color:'#dd735d',description:'Coiled mic lead with metal latch connectors.'},
 {id:'signal-trs-lead',name:'TRS instrument patch lead',short:'TRS lead',family:'audio',connector:'trs',color:'#ffe5a0',description:'Coiled instrument lead with slim metal jack plugs.'},
 {id:'signal-audio-multicore',name:'Audio multicore breakout loom',short:'Audio loom',family:'audio',connector:'loom',color:'#ba7fc9',description:'Heavier coiled loom with individually separated breakout tails.'},
 {id:'signal-speaker-lead',name:'Locking speaker cable',short:'Speaker lead',family:'audio',connector:'speaker',color:'#54b8c4',description:'Coiled speaker cable with locking blue collars.'},
 {id:'signal-dmx-lead',name:'Five-pin DMX lighting lead',short:'DMX lead',family:'lighting',connector:'dmx',color:'#6c9cd9',description:'Five-pin lighting data lead, clearly tagged.'},
 {id:'signal-locking-power-lead',name:'Locking fixture power lead',short:'Fixture power',family:'lighting',connector:'power',color:'#e4c04d',description:'Coiled locking fixture power cable artwork.'},
 {id:'signal-lighting-multipin',name:'Lighting multipin loom',short:'Lighting loom',family:'lighting',connector:'multipin',color:'#fc9e49',description:'Heavy multipin loom with large industrial shells.'},
 {id:'signal-ethernet-lead',name:'Rugged network data lead',short:'Network lead',family:'video',connector:'network',color:'#5dca88',description:'Locking rugged network plug and tagged data lead.'},
 {id:'signal-sdi-lead',name:'SDI coax video lead',short:'SDI lead',family:'video',connector:'sdi',color:'#9ab0c1',description:'Metal bayonet-style coax connectors.'},
 {id:'signal-hdmi-lead',name:'HDMI video lead',short:'HDMI lead',family:'video',connector:'hdmi',color:'#a48cdb',description:'Flat video plug with protective molded housing.'},
 {id:'signal-fibre-reel',name:'Touring optical fibre reel',short:'Fibre reel',family:'video',connector:'fibre',color:'#ebcf54',description:'Metal-sided tactical reel with winding handle and rugged protective ends.'},
] as const;
/** The case long cable travels in. Baked by scripts/bake-cable-case.py; the weight is a game figure, empty. */
export const CABLE_CASE={id:'cable-flight-case',name:'Cable flight case',short:'Cable case',weightKg:48,description:'A wheeled black flight case for long cable: silver edging, ball corners, sprung handles and twist latches let into the panels, a hinged lid and a pile of black cable inside.'} as const;
export const SIGNAL_CASES=[
 {id:'signal-audio-trunk',name:'Audio signal cable trunk',short:'Audio cable trunk',family:'audio',color:'#385576',contents:[{componentId:'signal-xlr-lead',count:4},{componentId:'signal-trs-lead',count:2},{componentId:'signal-audio-multicore',count:1},{componentId:'signal-speaker-lead',count:2}]},
 {id:'signal-lighting-trunk',name:'Lighting cable trunk',short:'Lighting cable trunk',family:'lighting',color:'#946c3d',contents:[{componentId:'signal-dmx-lead',count:4},{componentId:'signal-locking-power-lead',count:2},{componentId:'signal-lighting-multipin',count:1}]},
 {id:'signal-video-trunk',name:'Video & network cable trunk',short:'Video cable trunk',family:'video',color:'#3b7060',contents:[{componentId:'signal-ethernet-lead',count:2},{componentId:'signal-sdi-lead',count:2},{componentId:'signal-hdmi-lead',count:2},{componentId:'signal-fibre-reel',count:1}]},
] as const;
export const SIGNAL_ART_IDS=[...SIGNAL_LEADS.map(x=>x.id),...SIGNAL_CASES.flatMap(c=>[c.id,c.id+'-open'])];
export const signalLead=(id:string)=>SIGNAL_LEADS.find(x=>x.id===id);
export const signalCase=(id:string)=>SIGNAL_CASES.find(x=>id===x.id||id===x.id+'-open');
export type SignalLead=typeof SIGNAL_LEADS[number];
export const PATCH_PLAN=[
 {id:'signal-xlr-lead',family:'audio',target:'MIC',brief:'Connect the vocal mic route'},
 {id:'signal-trs-lead',family:'audio',target:'INSTRUMENT',brief:'Choose the instrument patch lead'},
 {id:'signal-audio-multicore',family:'audio',target:'STAGEBOX',brief:'Route the audio multicore to the stagebox marker'},
 {id:'signal-speaker-lead',family:'audio',target:'SPEAKER',brief:'Mark the simulated speaker route'},
 {id:'signal-dmx-lead',family:'lighting',target:'LIGHT DATA',brief:'Link the lighting data route'},
 {id:'signal-locking-power-lead',family:'lighting',target:'FIXTURE KIT',brief:'Select the game fixture lead'},
 {id:'signal-lighting-multipin',family:'lighting',target:'LOOM',brief:'Route the lighting loom marker'},
 {id:'signal-ethernet-lead',family:'video',target:'NETWORK',brief:'Connect the network signal marker'},
 {id:'signal-sdi-lead',family:'video',target:'COAX VIDEO',brief:'Choose the coax video lead'},
 {id:'signal-hdmi-lead',family:'video',target:'MONITOR',brief:'Connect the monitor marker'},
 {id:'signal-fibre-reel',family:'video',target:'FIBRE',brief:'Roll out the long-distance video reel'},
] as const;
