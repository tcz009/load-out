import {describe,expect,it} from 'vitest';
import {HELP_VIDEOS} from '../src/ui/help-videos';
import {JOB_GUIDES,JOB_TEXTS,LORRY_GUIDE,hasGuide,howToHtml} from '../src/ui/job-guide';
import {loadingGuideHtml} from '../src/ui/loading-guide';
import {groupJobs,WORKSHOP_GROUPS} from '../src/ui/workshop-menu';
describe('How to guides',()=>{
 const actions=new Set([LORRY_GUIDE,...WORKSHOP_GROUPS.flatMap(groupJobs).map(j=>j.action)]);
 it('belongs to a real job and always has something in it',()=>{
  for(const [action,guide] of [...Object.entries(JOB_GUIDES),...Object.entries(JOB_TEXTS)]){expect(actions.has(action),action).toBe(true);expect(Boolean(guide.html||guide.steps?.length||guide.videos?.length),action).toBe(true);}
 });
 it('keeps every playing film one tap from its job',()=>{
  const used=new Set(Object.values(JOB_GUIDES).flatMap(g=>g.videos??[]));
  for(const id of used)expect(HELP_VIDEOS.some(v=>v.id===id),id).toBe(true);
  expect(HELP_VIDEOS.filter(v=>v.kind==='guide').map(v=>v.id).filter(id=>!used.has(id))).toEqual([]);
 });
 it('shows no button for a job without a guide',()=>{expect(hasGuide('open-no-such-job')).toBe(false);expect(howToHtml('open-no-such-job','No Such Job')).toBe('');expect(howToHtml('open-flagship','Field to Festival')).toContain('data-action="job-guide"');});
 it('keeps the whole written loading guide',()=>{const html=loadingGuideHtml();for(const words of ['Pick a kit box','Drop it in place','Rotate, tip, flip','Strap &amp; Send','Crew know-how','Chapter bosses','Keyboard: R rotate'])expect(html).toContain(words);});
});
