/** Saves retain the original 45 build checkpoint numbers. One optional
 * inspectable hardware inventory token is persisted alongside them. The token
 * is a fictional game flag; not a count of real bolts or safety certification. */
import {FIELD_HARDWARE_STEP} from './festival-layout';
export type FieldProgress={step:number;hardwareChecked:boolean};
export function normaliseFieldProgress(raw:unknown,max:number):FieldProgress{
 const v=raw&&typeof raw==='object'?raw as Partial<FieldProgress>:{};
 const step=typeof v.step==='number'&&Number.isFinite(v.step)?Math.max(0,Math.min(max,Math.floor(v.step))):0;
 // Legacy saves after stage foundations are already credited, not replayed.
 return {step,hardwareChecked:step>FIELD_HARDWARE_STEP||step===FIELD_HARDWARE_STEP&&v.hardwareChecked===true};
}
