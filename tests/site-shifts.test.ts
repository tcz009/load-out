import {describe,expect,it} from 'vitest';
import {startAccess,driveAccess,loadAccess,unloadAccess,accessStars,readSiteShifts,recordSiteShift,siteShiftAvailable,DEPOT} from '../src/site-access/site-progression';
import {startChippy,buildKiosk,inspectKiosk,startStrike,selectStrike,packKiosk,chippyStars,KIOSK_PARTS} from '../src/site-access/chippy-state';
describe('Site Access progression',()=>{
 it('rejects blocked lanes and wrong bays, delivers exact stock and returns to depot',()=>{
  let s=startAccess('delivery');s=loadAccess(s,'signs');s=driveAccess(s,0,1);s=driveAccess(s,0,1);const denied=driveAccess(s,0,1);
  expect(denied.cell).toEqual(s.cell);expect(denied.mistakes).toBe(1);
  s=unloadAccess(denied);expect(s.returned).toEqual([]);expect(s.cargo).toBe('signs');
  // A detour along the east lane goes round the central blockage.
  for(const [x,z]of [[1,0],[0,1],[0,1],[0,1],[1,0]])s=driveAccess(s,x,z);
  expect(s.cell).toEqual({x:4,z:5});s=unloadAccess(s);expect(s.returned).toEqual(['signs']);expect(s.complete).toBe(false);
  for(const [x,z]of [[-1,0],[0,-1],[0,-1],[0,-1],[0,-1],[-1,0],[0,-1]])s=driveAccess(s,x,z);
  expect(s.cell).toEqual(DEPOT);s=loadAccess(s,'clamps');
  for(const [x,z]of [[0,1],[1,0],[0,1],[0,1],[0,1],[-1,0],[-1,0],[-1,0],[0,1]])s=driveAccess(s,x,z);
  expect(s.cell).toEqual({x:0,z:5});s=unloadAccess(s);expect(s.complete).toBe(false);
  for(const [x,z]of [[0,-1],[1,0],[1,0],[1,0],[0,-1],[0,-1],[0,-1],[-1,0],[0,-1]])s=driveAccess(s,x,z);
  expect(s.cell).toEqual(DEPOT);expect(s.complete).toBe(true);expect(s.returned).toEqual(['signs','clamps']);
 });
 it('requires route recovery to approach the object, carry one item, and return each to depot',()=>{
  let s=startAccess('clearance');s=loadAccess(s,'stillage');expect(s.cargo).toBeNull();
  s=driveAccess(s,0,1);s=driveAccess(s,0,1);s=loadAccess(s,'stillage');expect(s.cargo).toBe('stillage');expect(s.returned).toEqual([]);
  s=loadAccess(s,'ramp');expect(s.cargo).toBe('stillage');s=driveAccess(s,0,-1);s=driveAccess(s,0,-1);s=unloadAccess(s);
  for(const [x,z]of [[0,1],[0,1],[0,1],[-1,0],[0,1]])s=driveAccess(s,x,z);s=loadAccess(s,'ramp');expect(s.cargo).toBe('ramp');
  for(const [x,z]of [[0,-1],[1,0],[0,-1],[0,-1],[0,-1]])s=driveAccess(s,x,z);s=unloadAccess(s);expect(s.complete).toBe(true);expect(accessStars(s)).toBe(2);
 });
 it('persists best ratings and unlocks progressively without changing legacy crew qualification',()=>{
  const map=new Map<string,string>();const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
  expect(siteShiftAvailable('delivery',readSiteShifts(storage))).toBe(false);expect(siteShiftAvailable('delivery',{},true)).toBe(true);
  recordSiteShift('induction',3,storage);recordSiteShift('induction',1,storage);expect(readSiteShifts(storage).induction).toBe(3);
  expect(siteShiftAvailable('delivery',readSiteShifts(storage))).toBe(true);expect(siteShiftAvailable('clearance',readSiteShifts(storage))).toBe(false);
  recordSiteShift('delivery',2,storage);expect(siteShiftAvailable('clearance',readSiteShifts(storage))).toBe(true);
  expect(siteShiftAvailable('chippy-strike',readSiteShifts(storage))).toBe(false);recordSiteShift('chippy-build',3,storage);expect(siteShiftAvailable('chippy-strike',readSiteShifts(storage))).toBe(true);
 });
});
describe('Chippy crew',()=>{
 it('rejects out-of-order parts, allows flexible panel order, verifies aisle and reverses actual components',()=>{
  let s=startChippy('chippy-build');s=buildKiosk(s,'fascia');expect(s.installed).toEqual([]);
  for(const id of ['barriers','floor','frame','right','counter','back','left','fascia','display'] as const)s=buildKiosk(s,id);
  expect(s.phase).toBe('inspection');s=inspectKiosk(s,'blocked');expect(s.phase).toBe('inspection');s=inspectKiosk(s,'clear');expect(s.phase).toBe('open');s=startStrike(s);
  s=selectStrike(s,'frame');expect(s.selected).toBeNull();s=selectStrike(s,'display');s=packKiosk(s,'long');expect(s.returned).toEqual([]);
  s=packKiosk(s,'case');expect(s.returned).toEqual(['display']);
  for(const id of ['fascia','right','counter','left','back','frame','floor','barriers'] as const){s=selectStrike(s,id);s=packKiosk(s,KIOSK_PARTS.find(p=>p.id===id)!.pack);}
  expect(s.returned.length).toBe(9);expect(s.installed.length).toBe(0);expect(s.phase).toBe('ready');expect(chippyStars(s)).toBe(1);
 });
 it('night strike begins with all nine components, and returns barrier rack last',()=>{
  let s=startChippy('chippy-strike');s=selectStrike(s,'barriers');expect(s.selected).toBeNull();expect(s.installed.length).toBe(9);expect(s.phase).toBe('strike');
 });
});
