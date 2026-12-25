import {describe,expect,it} from 'vitest';
import {activeFault,canAdvance,repairStatus,availableMoves,activeAct,counts} from '../src/touring/tour-day';
import {applyFestivalStory,createFestivalStory,restoreFestivalStory,storyDone,storyStatus,showFor,chapterFor,weekendGap,type FestivalStory} from '../src/touring/festival-story';
const advance=(s:FestivalStory)=>applyFestivalStory(s,{kind:'tour',move:{kind:'advance'}}).state;
function work(s:FestivalStory){
 const fault=activeFault(s.tour);
 if(fault&&repairStatus(s.tour)==='reported')return applyFestivalStory(s,{kind:'tour',move:{kind:'diagnose'}}).state;
 if(fault&&repairStatus(s.tour)==='diagnosed')return applyFestivalStory(s,{kind:'tour',move:{kind:'repair',id:fault.correct}}).state;
 if(availableMoves(s.tour).length)return applyFestivalStory(s,{kind:'tour',move:'crew'}).state;
 return advance(s);
}
describe('Festival story',()=>{
 it('retains live rig across four and five distinct show days then strikes and unlocks the next chapter',()=>{
  let s=createFestivalStory(),gap=0,priorActor='',actions=0;
  while(!storyDone(s)&&actions++<180){
   if(s.phase==='handover'){
    expect(s.tour.rig).toEqual([1,1,1,1]);expect(counts(s.tour,activeAct(s.tour).id).returned).toBe(counts(s.tour,activeAct(s.tour).id).total);
    if(weekendGap(s))gap++;
    priorActor=showFor(s).act;
    const next=applyFestivalStory(s,{kind:'handover',checked:true}).state;
    expect(next.tour.rig).toEqual(s.tour.rig);expect(showFor(next).act).not.toBe(priorActor);s=next;
   }else if(s.phase==='chapter-complete'){
    expect(s.tour.rig).toEqual([2,2,2,2]);expect(storyStatus(s).shows).toBe(4);
    s=applyFestivalStory(s,{kind:'next'}).state;
    expect(chapterFor(s).id).toBe('brockwell');
   }else {
    const next=work(s);
    expect(next).not.toEqual(s);
    s=next;
   }
   if(s.phase==='show')expect(s.tour.rig).toEqual([1,1,1,1]);
  }
  expect(actions).toBeLessThan(180);expect(gap).toBe(1);expect(storyDone(s)).toBe(true);
  expect(s.results.filter(r=>r.kind==='show')).toHaveLength(9);
  expect(s.results.filter(r=>r.kind==='strike')).toHaveLength(2);
  expect(s.tour.rig).toEqual([2,2,2,2]);expect(storyStatus(s).shows).toBe(5);
  expect(restoreFestivalStory({schema:1,commands:s.commands})).toEqual(s);
  expect(applyFestivalStory(s,{kind:'next'}).state).toEqual(s);
 });
 it('does not skip build or award twice and validates persisted commands',()=>{
  const s=createFestivalStory();
  expect(applyFestivalStory(s,{kind:'next'}).state).toBe(s);
  expect(advance(s).phase).toBe('build');
  expect(restoreFestivalStory({schema:1,commands:[{kind:'next'}]})).toEqual(s);
  expect(restoreFestivalStory({schema:1,commands:[{kind:'tour',move:{kind:'invent'}}]})).toEqual(s);
 });
 it('allows checked or rushed overnight handover with a real penalty on the next show',()=>{
  let s=createFestivalStory();let n=0;
  while(s.phase!=='handover'&&n++<30)s=work(s);
  expect(s.phase).toBe('handover');
  const checked=applyFestivalStory(s,{kind:'handover',checked:true}).state;
  const rushed=applyFestivalStory(s,{kind:'handover',checked:false}).state;
  expect(checked.handoverPenalty).toBe(0);expect(rushed.handoverPenalty).toBe(15);
  expect(storyStatus(checked).points).toBeGreaterThan(storyStatus(rushed).points);
  s=rushed;n=0;while(s.phase!=='handover'&&n++<30)s=work(s);
  expect(s.results.filter(r=>r.kind==='show').at(-1)?.score).toBe(85);
 });
});
