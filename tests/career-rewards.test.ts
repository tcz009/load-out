import {test,expect,vi} from 'vitest';
import {careerAwards,careerAwardCredits,readCareerAwards,MAX_CAREER_AWARD} from '../src/game/career-rewards';
import {CONTRACTS,recordProgress,readProgress,PROGRESS_KEY} from '../src/crew-contracts/contracts';
import {TICKET_IDS,STAGES,savePlantProgress,readPlantProgress} from '../src/plant/training';
import {creativeCareer,currentCreativeCareer,CORE_DEPARTMENTS} from '../src/venues/creative-career';
import {careerRoutes} from '../src/ui/career-path';
const grade={score:3,attempts:1,bestMoves:6};
const pass={plays:1,bestMistakes:0};
const fake=()=>{const map=new Map<string,string>();return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};};
test('existing first clears pay once; replays, practice and skipped grades cannot generate extra credit',()=>{
 const storage=fake(),c=CONTRACTS.find(c=>c.id==='seats-change')!;
 expect(careerAwards({}, {height:{practice:pass}})).toEqual([]);
 recordProgress(c,3,6,storage);expect(careerAwardCredits(readCareerAwards(storage))).toBe(100);
 recordProgress(c,2,8,storage);recordProgress(c,3,5,storage);expect(careerAwardCredits(readCareerAwards(storage))).toBe(100);
 savePlantProgress({height:{practice:pass,assessment:pass}},storage);expect(careerAwardCredits(readCareerAwards(storage))).toBe(250);
 savePlantProgress({height:{practice:pass,assessment:{...pass,plays:7}}},storage);expect(careerAwardCredits(readCareerAwards(storage))).toBe(250);
 const broken={'seats-vip':grade,'seats-double':grade};expect(careerAwards(broken,{scissor:{practice:pass,assessment:pass}})).toEqual([]);
 storage.setItem(PROGRESS_KEY,JSON.stringify(broken));expect(readProgress(storage)).toEqual({});
 const paths=careerRoutes(creativeCareer(0,[]),broken,{},[]);expect(paths.paidRoute.contract).toBe('seats-change');
});
test('all genuine first-clear credit awards sum to documented cap and budget uses saved values',()=>{
 const crew=Object.fromEntries(CONTRACTS.map(c=>[c.id,grade]));
 const plant=Object.fromEntries(TICKET_IDS.map(id=>[id,Object.fromEntries(STAGES.map(s=>[s,pass]))]));
 expect(careerAwardCredits(careerAwards(crew,plant))).toBe(MAX_CAREER_AWARD);expect(MAX_CAREER_AWARD).toBe(6075);
 const storage=fake();storage.setItem(PROGRESS_KEY,JSON.stringify(crew));savePlantProgress(plant,storage);
 vi.stubGlobal('localStorage',storage);
 try{expect(currentCreativeCareer().budget).toBe(12000+MAX_CAREER_AWARD);}finally{vi.unstubAllGlobals();}
});
test('crew and ticket next jobs respect unlocks, practice stays reachable and venue progress uses existing gates',()=>{
 let c=creativeCareer(0,[]),routes=careerRoutes(c,{}, {},[]);
 expect(routes.crewRoute.action).toBe('open-next');expect(routes.ticketRoute.ticket).toBe('height');expect(routes.ticketRoute.stage).toBe('practice');expect(routes.venueOpen).toBe(false);
 c=creativeCareer(3,[]);routes=careerRoutes(c,{}, {height:{practice:pass}},[]);expect(routes.crewRoute.action).toBe('open-forklift-frenzy');expect(routes.ticketRoute.stage).toBe('assessment');
 c=creativeCareer(3,CORE_DEPARTMENTS);routes=careerRoutes(c,{}, {height:{practice:pass,assessment:pass}},[]);expect(routes.ticketRoute.ticket).toBe('forklift');expect(routes.venueOpen).toBe(true);expect(routes.venueFamilies.filter(v=>v.ready).map(v=>v.f)).toEqual(['park']);
});
