/** Every direct address into a job, by the name of what it opens. The game reads this list and so does its test, so a
 * new address is tested the moment it is added. */
export const ADDRESSES:Readonly<Record<string,string>>={
 'barrier-crew':'open-barrier-shift',
 'big-wheelie':'open-nye-crew',
 'cable-crew':'open-cable-crew',
 'led-technician':'open-led-technician',
 'my-first-rig':'open-first-rig',
 'my-first-stage':'open-first-stage',
};
export const actionAt=(hash:string):string|undefined=>{const name=hash.replace(/^#/,'');return Object.hasOwn(ADDRESSES,name)?ADDRESSES[name]:undefined;};
