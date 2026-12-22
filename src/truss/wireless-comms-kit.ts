/** Original LOAD OUT visual game stock. Pairing is a simplified fictional puzzle. */
export const WIRELESS_PARTS=[
 {id:'wireless-handheld-mic',name:'Wireless handheld vocal microphone',short:'Wireless mic',family:'rf',description:'Silver grille, radio body and small status window.'},
 {id:'wireless-bodypack-tx',name:'Wireless bodypack transmitter',short:'Mic beltpack',family:'rf',description:'Belt clip, whip aerial, status screen and input socket.'},
 {id:'wireless-lavalier',name:'Lavalier clip-on microphone',short:'Lapel mic',family:'rf',description:'Miniature black capsule, clip and coiled lead.'},
 {id:'wireless-headset-mic',name:'Performer headset microphone',short:'Headset mic',family:'rf',description:'Lightweight ear loops and discreet mic boom.'},
 {id:'wireless-rf-paddle',name:'RF paddle aerial',short:'RF paddle',family:'rf',description:'Flat directional-style aerial with stand bracket.'},
 {id:'wireless-iem-pack',name:'In-ear monitor beltpack receiver',short:'IEM beltpack',family:'monitor',description:'Monitor receiver with clip, status screen and earphone jack.'},
 {id:'wireless-iem-earphones',name:'Pair of in-ear monitor earphones',short:'In-ears',family:'monitor',description:'Two molded earpieces with joined cable.'},
 {id:'comms-handheld-radio',name:'Crew handheld radio',short:'Crew radio',family:'comms',description:'Rugged radio with whip aerial, grille, PTT and channel dial.'},
 {id:'comms-sixway-charger',name:'Six-way radio charging tray',short:'Radio charger',family:'comms',description:'Six recessed dock slots; empty charger is separate stock.'},
 {id:'comms-overear-headset',name:'Crew intercom headset',short:'Comms headset',family:'comms',description:'Padded over-ear headset and adjustable microphone boom.'},
 {id:'comms-beltpack',name:'Crew intercom beltpack',short:'Comms beltpack',family:'comms',description:'Belt-mounted talk/listen unit with headset connector.'},
 {id:'comms-base-station',name:'Crew intercom base station',short:'Comms base',family:'comms',description:'Rack-style station with party-line controls and status LEDs.'},
] as const;
export const WIRELESS_CASES=[
 {id:'wireless-performer-case',name:'Wireless performer microphone case',short:'Radio mic case',color:'#304d72',contents:[{componentId:'wireless-handheld-mic',count:2},{componentId:'wireless-bodypack-tx',count:2},{componentId:'wireless-lavalier',count:2},{componentId:'wireless-headset-mic',count:2}]},
 {id:'wireless-aerial-case',name:'RF paddle aerial twin case',short:'Aerial case',color:'#344a55',contents:[{componentId:'wireless-rf-paddle',count:2}]},
 {id:'wireless-iem-case',name:'In-ear monitor flightcase',short:'IEM case',color:'#3d6856',contents:[{componentId:'wireless-iem-pack',count:4},{componentId:'wireless-iem-earphones',count:4}]},
 {id:'comms-radio-case',name:'Crew radio and charger case',short:'Radio case',color:'#7d5a32',contents:[{componentId:'comms-handheld-radio',count:6},{componentId:'comms-sixway-charger',count:1}]},
 {id:'comms-intercom-case',name:'Crew intercom flightcase',short:'Intercom case',color:'#49546b',contents:[{componentId:'comms-base-station',count:1},{componentId:'comms-overear-headset',count:2},{componentId:'comms-beltpack',count:2}]},
] as const;
export const WIRELESS_ART_IDS=[...WIRELESS_PARTS.map(p=>p.id),...WIRELESS_CASES.flatMap(c=>[c.id,c.id+'-open'])];
export const wirelessPart=(id:string)=>WIRELESS_PARTS.find(p=>p.id===id);
export const wirelessCase=(id:string)=>WIRELESS_CASES.find(c=>id===c.id||id===c.id+'-open');
export const SOUNDCHECK_STEPS=[
 {id:'wireless-rf-paddle',task:'Build the RF station',family:'rf'},
 {id:'wireless-handheld-mic',task:'Lead vocalist needs the handheld',family:'rf'},
 {id:'wireless-bodypack-tx',task:'Presenter needs hands-free transmitter',family:'rf'},
 {id:'wireless-lavalier',task:'Fit the presenter’s discreet lapel microphone',family:'rf'},
 {id:'wireless-headset-mic',task:'Fit the performer’s headset microphone',family:'rf'},
 {id:'wireless-iem-pack',task:'Give the performer their monitor receiver',family:'monitor'},
 {id:'wireless-iem-earphones',task:'Complete the in-ear monitor kit',family:'monitor'},
 {id:'comms-sixway-charger',task:'Set out the radio charging tray',family:'comms'},
 {id:'comms-handheld-radio',task:'Issue the crew radio',family:'comms'},
 {id:'comms-base-station',task:'Set up the comms desk base station',family:'comms'},
 {id:'comms-beltpack',task:'Give the stage manager the intercom beltpack',family:'comms'},
 {id:'comms-overear-headset',task:'Complete the stage manager headset',family:'comms'},
] as const;
