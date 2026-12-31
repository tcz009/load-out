import {expect,test} from 'vitest';
import {bill,CREATIVE_ASSETS,CREATIVE_BY_ID,newDraft,normalDraft,partsFor,placementIssue,showIssues,type CreativeItem} from '../src/venues/creative-plan';
import {creativeCareer,careerVenueAllowed,careerPathText,CORE_DEPARTMENTS,DEPARTMENTS,trained} from '../src/venues/creative-career';
const item=(key:number,assetId:string,x=0,z=0,angle=0):CreativeItem=>({key,assetId,x,z,angle,height:0});
test('all registered pieces and build sets use individually billed stock',()=>{expect(CREATIVE_ASSETS.length).toBeGreaterThan(275);const a=CREATIVE_BY_ID['set-lounge'];expect(a.parts.length).toBeGreaterThan(20);expect(bill([item(1,'set-lounge')]).count).toBe(a.parts.length);expect(bill([item(1,'set-lounge'),item(2,'set-lounge')]).total).toBe(a.price*2);expect(partsFor(item(1,'set-lounge',6,4,90))[0].p[0]).toBeCloseTo(6+a.parts[0].p[2]);});
test('starter park career unlocks early while all venues still require full training',()=>{const starter=creativeCareer(3,CORE_DEPARTMENTS);expect(starter.unlocked).toBe(true);expect(starter.advanced).toBe(false);expect(careerVenueAllowed(starter,'park')).toBe(true);expect(careerVenueAllowed(starter,'stadium')).toBe(false);expect(creativeCareer(2,DEPARTMENTS).unlocked).toBe(false);expect(creativeCareer(8,DEPARTMENTS).advanced).toBe(true);expect(creativeCareer(7,DEPARTMENTS).advanced).toBe(false);expect(creativeCareer(200,DEPARTMENTS.slice(1)).advanced).toBe(false);expect(trained(['LED','LED','fake'])).toEqual(['LED']);});
test('layout rejects out of bounds, unearned budget, overlapping sets and misplaced pit',()=>{const d=newDraft('field',42);d.items=[item(1,'set-lounge',0,-12)];expect(placementIssue(d,item(2,'set-expo',0,-12),100000)).toMatch(/clear/);expect(placementIssue(d,item(2,'set-expo',1000,0),100000)).toMatch(/within/);expect(placementIssue(d,item(2,'set-power',12,8),1)).toMatch(/credits/);d.items.push(item(2,'set-power',15,0),item(3,'set-pit',0,-25));expect(showIssues(d)).toContain('Position the barrier in front of the stage.');d.items[2].z=-2;expect(showIssues(d)).toEqual([]);expect(normalDraft({...d,running:true}).running).toBe(true);});
test('corrupt draft cannot create duplicate or invented inventory',()=>{const d=newDraft('expo',42);d.expoPlan=false;d.items=[item(1,'set-expo'),item(1,'set-power',14,0),item(2,'toString'),item(3,'set-power',1000,0)];expect(normalDraft(d).items).toHaveLength(1);});

test('GO rejects unlinked or distant sources but accepts a complete local power package',()=>{const d=newDraft('field',42);d.items=[item(1,'set-lounge',0,-12),item(2,'set-pit',0,-2),item(3,'power-generator-trailer',15,0)];expect(showIssues(d).join(' ')).toMatch(/Link the power supply/);d.items[2]=item(3,'set-power',35,10);expect(showIssues(d).join(' ')).toMatch(/Move the power supply close enough/);d.items[2]=item(3,'set-power',15,0);expect(showIssues(d)).toEqual([]);});

test('legacy running v2.9.1 project survives reload but new invalid power layouts cannot GO',()=>{
 const d=newDraft('field',42);d.items=[item(1,'set-lounge',0,-12),item(2,'set-pit',0,-2),item(3,'power-generator-trailer',15,0)];d.running=true;
 const {powerRules,...old}=d;
 const migrated=normalDraft(old);expect(migrated.running).toBe(true);expect(migrated.powerRules).toBe(2);expect(migrated.legacyPowerLayout).toBeTruthy();
 expect(migrated.items).toEqual(d.items);expect(bill(migrated.items)).toEqual(bill(d.items));
 expect(normalDraft(JSON.parse(JSON.stringify(migrated))).running).toBe(true);
 expect(showIssues(migrated).join(' ')).toMatch(/Link the power supply/);
 expect(normalDraft(d).running).toBe(false);
 expect(normalDraft({...old,running:false}).legacyPowerLayout).toBeUndefined();
 const stopped=normalDraft({...migrated,running:false});expect(stopped.legacyPowerLayout).toBeUndefined();
 expect(normalDraft({...stopped,running:true}).running).toBe(false);
 const moved={...migrated,items:migrated.items.map(i=>i.key===3?{...i,x:16}:i)};
 expect(normalDraft(moved).running).toBe(false);
 expect(normalDraft({...old,items:old.items.map(i=>i.key===2?{...i,z:-25}:i)}).running).toBe(false);
});

test('career path copy follows paid park and multi-venue progression',()=>{
 const first=creativeCareer(3,CORE_DEPARTMENTS);
 expect(careerPathText(first)).toContain('Finish a park show');
 const park=creativeCareer(3,CORE_DEPARTMENTS,500,['park']);
 expect(careerPathText(park)).toContain('field, arena and expo');expect(careerVenueAllowed(park,'stadium')).toBe(false);
 const second=creativeCareer(3,CORE_DEPARTMENTS,900,['park','field']);
 expect(careerPathText(second)).toBe('All event career venues unlocked.');expect(careerVenueAllowed(second,'stadium')).toBe(true);
});
