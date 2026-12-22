/** LOAD OUT show-control models and simplified rack-fit game plans.
 * Sizes and connections are fictional visual game data, not wiring instructions. */
export type ControlFamily='audio'|'lighting'|'video';
export const CONTROL_UNITS=[
 {id:'control-radio-receiver',name:'Dual-channel radio mic receiver',short:'Radio receiver',family:'audio',u:1,depth:.26,detail:'Twin channel displays, RF status meters and antenna inputs.'},
 {id:'control-iem-transmitter',name:'In-ear monitor transmitter',short:'IEM transmitter',family:'audio',u:1,depth:.27,detail:'Stereo monitor source display and level controls.'},
 {id:'control-audio-dsp',name:'Loudspeaker system processor',short:'Audio DSP',family:'audio',u:1,depth:.29,detail:'Display, selector dial and signal indicators.'},
 {id:'control-power-amplifier',name:'Touring audio power amplifier',short:'Power amplifier',family:'audio',u:2,depth:.39,detail:'Cooling grilles, twin level controls and status lamps.'},
 {id:'control-digital-stagebox',name:'Digital audio stage box',short:'Digital stage box',family:'audio',u:2,depth:.30,detail:'Recessed microphone sockets and status display.'},
 {id:'control-dmx-splitter',name:'Lighting DMX splitter',short:'DMX splitter',family:'lighting',u:1,depth:.22,detail:'Row of individually recessed signal sockets.'},
 {id:'control-lighting-node',name:'Lighting network node',short:'Lighting node',family:'lighting',u:1,depth:.21,detail:'Network ports, status LEDs and configuration display.'},
 {id:'control-dimmer-rack-unit',name:'Lighting dimmer rack unit',short:'Dimmer unit',family:'lighting',u:2,depth:.34,detail:'Channel controls, vented fascia and display.'},
 {id:'control-motor-controller',name:'Chain motor control unit',short:'Motor controller',family:'lighting',u:2,depth:.32,detail:'Distinct red stop button, individual channel selectors and display. Game-only visual.'},
 {id:'control-led-processor',name:'LED wall video processor',short:'LED processor',family:'video',u:1,depth:.31,detail:'Video monitoring screen, navigation dial and status indicators.'},
 {id:'control-media-server',name:'Rackmount media server',short:'Media server',family:'video',u:2,depth:.38,detail:'Cooling fans, drive bays and status lamps.'},
 {id:'control-vision-switcher',name:'Rackmount vision mixer',short:'Vision mixer',family:'video',u:1,depth:.30,detail:'Source-selection keys and preview indicator.'},
 {id:'control-fibre-converter',name:'Optical video transport unit',short:'Fibre converter',family:'video',u:1,depth:.23,detail:'Optical connectors and link indicators.'},
] as const;
export type ControlUnit=typeof CONTROL_UNITS[number];
export type ControlUnitId=ControlUnit['id'];
export const CONTROL_RACKS=[
 {id:'control-audio-rack',name:'Audio control flight rack',short:'Audio rack',family:'audio',units:['control-power-amplifier','control-digital-stagebox','control-audio-dsp','control-radio-receiver','control-iem-transmitter'],color:'#325a85',capacity:7},
 {id:'control-lighting-rack',name:'Lighting & motor control flight rack',short:'Lighting rack',family:'lighting',units:['control-dimmer-rack-unit','control-motor-controller','control-dmx-splitter','control-lighting-node'],color:'#8d683d',capacity:6},
 {id:'control-video-rack',name:'Video control flight rack',short:'Video rack',family:'video',units:['control-media-server','control-led-processor','control-vision-switcher','control-fibre-converter'],color:'#477567',capacity:5}
] as const;
export type ControlRack=typeof CONTROL_RACKS[number];
export const CONTROL_U=.04445;
export const CONTROL_RACK_BASE=.067;
export const CONTROL_ART_IDS=[...CONTROL_UNITS.map(x=>x.id),...CONTROL_RACKS.flatMap(x=>[x.id,x.id+'-open'])];
export const controlUnit=(id:string)=>CONTROL_UNITS.find(x=>x.id===id);
export const controlRack=(id:string)=>CONTROL_RACKS.find(x=>x.id===id||id===x.id+'-open');
export function controlSlots(rack:ControlRack){let row=0;return rack.units.map(id=>{const unit=controlUnit(id)!;const at=CONTROL_RACK_BASE+row*CONTROL_U;row+=unit.u;return {unit,at,row};});}
