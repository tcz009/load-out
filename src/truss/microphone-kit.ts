/** Original game stock, distinct from the existing microphone stand trunk. */
export const VOCAL_MIC={id:'audio-handheld-mic',name:'Handheld vocal microphone',short:'Vocal mic',description:'Black handheld stage mic with a silver woven-style grille and three-pin XLR tail.'} as const;
export const MIC_CASE={id:'audio-microphone-case',name:'Microphone flightcase',short:'Mic case',contents:[{componentId:VOCAL_MIC.id,count:6}]} as const;
export const MIC_ART_IDS=[VOCAL_MIC.id,MIC_CASE.id,'audio-microphone-case-open'] as const;
