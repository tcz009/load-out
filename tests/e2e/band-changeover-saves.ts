import {SHIFTS,PIECES} from '../../src/changeover/changeover-plan';
import {beginShift,readSave,type ChangeSave} from '../../src/changeover/changeover-state';
/** A shift with everything done but its very last act: the go, or on the bigger shifts the last piece of the old kit. */
export function nearlyDone(id:1|2|3):ChangeSave{
 const p=SHIFTS[id-1],s=beginShift({stars:[3,3,0],tips:[0,0,0]},id);for(const i of p.clear)Object.assign(s.items['clear:'+i.id],{at:'case',lead:null});for(const i of p.set)Object.assign(s.items['set:'+i.id],{at:'mark',lead:i.socket,x:i.x,z:i.z,miss:0});
 for(const r of [...p.risersOff,...p.risersOn,...p.prop?[p.prop]:[]])Object.assign(s.risers[r.id],{...r.to,step:'done',brakes:[true,true,true,true],skirt:r.skirt?2:0});
 if(s.steps==='wait')s.steps='set';s.checked=p.set.length;s.me={x:6.6,z:-.6};s.phase='stand';if(p.risersOff.length){s.phase='strip';s.oldSteps='away';s.cased=PIECES.slice(0,-1).map(q=>q.id);s.me={x:12.5,z:-1.5};}
 const back=readSave(JSON.stringify(s));if(back.phase!==s.phase)throw Error('shift '+id+' is not a believable save');return back;
}
