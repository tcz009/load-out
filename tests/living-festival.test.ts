import {expect,test} from 'vitest';
import {createLiving,restoreLiving,stepLiving,MAX_TICKS,route} from '../src/living-festival/simulation';
import {newDraft,type CreativeDraft} from '../src/venues/creative-plan';
const draft=():CreativeDraft=>({...newDraft('park',42,true),projectId:'living-test',items:[
 {key:1,assetId:'set-lounge',x:0,z:-12,angle:0,height:0},
 {key:2,assetId:'set-pit',x:0,z:-2,angle:0,height:0},
 {key:3,assetId:'set-power',x:15,z:0,angle:0,height:0},
 {key:4,assetId:'festival-burger-van',x:10,z:10,angle:90,height:0},
 {key:5,assetId:'crew-security-cabin',x:-10,z:10,angle:0,height:0},
]});
test('only installed destinations and distinct named crew in a park practice',()=>{
 const d=draft(),s=createLiving(d)!;
 expect(s.people).toHaveLength(16);expect(s.people.filter(p=>p.kind==='crew').map(p=>p.role)).toEqual(['Gaffer','Stage manager','Safety officer','Security lead']);
 expect(s.destinations.map(p=>p.kind)).toContain('food');
 expect(s.destinations.map(p=>p.kind)).not.toContain('rest');
 expect(createLiving({...d,practice:false})).toBeUndefined();
 expect(createLiving({...d,items:[]})).toBeUndefined();
 expect(createLiving({...d,family:'field'})).toBeUndefined();
});
test('real virtual movement, changing tasks and bounded replay preserve people and the draft',()=>{
 const d=draft(),before=JSON.stringify(d),s=createLiving(d)!,initial=s.people.map(p=>[p.x,p.z]);
 for(let i=0;i<200;i++){stepLiving(s);expect(new Set(s.people.map(p=>p.cell.x+','+p.cell.z)).size).toBe(s.people.length);for(const p of s.people){expect(Number.isFinite(p.x+p.z)).toBe(true);expect(s.blocked.has(p.cell.x+','+p.cell.z)).toBe(false);}}
 expect(s.people.map(p=>[p.x,p.z])).not.toEqual(initial);
 expect(s.people.find(p=>p.role==='Security lead')!.visits).toBeGreaterThan(0);
 expect(s.people.some(p=>p.kind==='guest'&&p.visits>0)).toBe(true);
 const resumed=restoreLiving(d,{version:1,signature:s.signature,ticks:s.ticks,speed:2})!;
 expect(resumed.state.people).toEqual(s.people);expect(resumed.speed).toBe(2);
 expect(JSON.stringify(d)).toBe(before);
 for(let i=0;i<MAX_TICKS+5;i++)stepLiving(s);expect(s.ticks).toBe(MAX_TICKS);
});
test('blocked routes, layout changes and invalid snapshots cannot lie about preview state',()=>{
 const d=draft(),s=createLiving(d)!,p=s.people[0].cell;
 expect(route(s,p,{x:999,z:999})).toBeUndefined();
 const save={version:1,signature:s.signature,ticks:20,speed:1};
 expect(restoreLiving({...d,items:d.items.slice(0,3)},save)).toBeUndefined();
 for(const ticks of [-1,1.5,Infinity,MAX_TICKS+1])expect(restoreLiving(d,{...save,ticks})).toBeUndefined();
 expect(restoreLiving(d,{...save,speed:8})).toBeUndefined();
});
