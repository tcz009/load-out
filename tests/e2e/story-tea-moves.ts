import type {Locator,Page} from '@playwright/test';
import {applyFestivalStory,createFestivalStory,storyDone,FESTIVAL_STORY_KEY,type FestivalStory,type StoryCommand} from '../../src/touring/festival-story';
import {activeFault,availableMoves,repairStatus} from '../../src/touring/tour-day';
/** The whole story played by the rules, stopped with one button left to press. */
export function lastButton():FestivalStory{
 let s=createFestivalStory(),before=s;
 for(let n=0;n<400;n++){
  const fault=activeFault(s.tour),move:StoryCommand=s.phase==='handover'?{kind:'handover',checked:true}:s.phase==='chapter-complete'?{kind:'next'}:fault&&repairStatus(s.tour)==='reported'?{kind:'tour',move:{kind:'diagnose'}}:fault&&repairStatus(s.tour)==='diagnosed'?{kind:'tour',move:{kind:'repair',id:fault.correct}}:availableMoves(s.tour).length?{kind:'tour',move:'crew'}:{kind:'tour',move:{kind:'advance'}};
  before=s;s=applyFestivalStory(s,move).state;if(storyDone(s))return before;
 }
 throw new Error('the story never ended');
}
export const keep=(page:Page,story:FestivalStory)=>page.addInitScript(([k,v])=>localStorage.setItem(k,v),[FESTIVAL_STORY_KEY,JSON.stringify(story)] as const);
export const beat=(job:Locator)=>job.getAttribute('data-tea-beat');
