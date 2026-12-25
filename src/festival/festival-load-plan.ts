import {FIELD_LAYOUT} from './festival-layout';

// These are the only models needed before their placement checkpoint: the
// loaded truck appears during the perimeter build, and the hardware tin can be
// inspected before stage foundations. Keep all three available from entry.
const SUPPORT_IDS=['festival-stillage','festival-ledger-2m','stage-hardware-tin'] as const;
const steps=Object.values(FIELD_LAYOUT).flat();
const ordered=[...new Set(steps.flatMap(t=>t.parts.map(p=>p.id)))];
export const FIELD_MODEL_COUNT=ordered.length;
export const FIELD_START_LOOKAHEAD=4;
const prefixes:ReadonlyArray<ReadonlyArray<string>>=Array.from({length:steps.length+1},(_,n)=>{
 const required=new Set<string>([...SUPPORT_IDS,...steps.slice(0,n).flatMap(t=>t.parts.map(p=>p.id))]);
 return ordered.filter(id=>required.has(id));
});
export function fieldTemplateIdsThrough(checkpoint:number):readonly string[]{
 const n=Math.max(0,Math.min(steps.length,Math.floor(checkpoint)));
 return prefixes[n];
}
export function fieldInitialThrough(step:number){return Math.min(steps.length,Math.max(FIELD_START_LOOKAHEAD,step+1));}
