import { describe, it, expect } from 'vitest';
import { MEDIA_INDEX, MEDIA_SUMMARY, MEDIA_FILE_FACTS } from '../src/ops-index/media-index';
import { ALL_GAFFER_CUES, YARD_SOUNDS } from '../src/game/audio';
import { GAFFER_VOICE_CLIPS } from '../src/game/voice-clips';
import { HELP_VIDEOS } from '../src/ui/help-videos';
import { CUE_AUDIT } from '../src/ui/cue-audit';
import { PUBLIC_BASE_URL } from '../src/assets/public-base';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
const row=(id:string)=>MEDIA_INDEX.find(r=>r.id===id)!;
describe('Operations Manual media inventory',()=>{
  it('indexes every current registered Jim event and each physical take once, without inflating event count',()=>{
    expect(MEDIA_SUMMARY.jimEvents).toBe(ALL_GAFFER_CUES.length);
    expect(MEDIA_SUMMARY.jimTakes).toBe(ALL_GAFFER_CUES.reduce((n,c)=>n+c.takes.length,0));
    const indexed=MEDIA_INDEX.filter(r=>ALL_GAFFER_CUES.some(c=>c.event===r.id));
    expect(indexed.length).toBe(ALL_GAFFER_CUES.length);
    for(const cue of ALL_GAFFER_CUES){
      const r=row(cue.event);expect(r.description).toContain(cue.caption);
      expect(r.mediaFiles).toEqual(cue.takes.map(t=>'public/audio/packs/gaffer/'+t.file));
      expect(r.variants?.length).toBe(cue.takes.length);
      expect(r.variants?.map(t=>t.durationSec)).toEqual(cue.takes.map(t=>t.seconds));
    }
  });
  it('respects the audited optional and intentionally inactive original cues',()=>{
    for(const cue of ALL_GAFFER_CUES){
      const a=CUE_AUDIT[cue.event];if(!a)continue;
      expect(row(cue.event).status).toBe(a.status==='unused'?'Catalogue only':cue.optional?'Optional':'Wired');
    }
    expect(row('gaffer.festival.mojo_complete').status).toBe('Catalogue only');
    expect(row('gaffer.festival.perimeter').description).toContain('SteelShield');
    expect(row('gaffer.v3.ops.banter.phone').status).toBe('Optional');
    expect(row('gaffer.v3.ops.mojo.delivery').status).toBe('Wired');
    expect(row('gaffer.seating.conference_start').status).toBe('Wired');
    expect(row('gaffer.festival.festoon').status).toBe('Wired');
    expect(row('gaffer.followspot.recover').status).toBe('Catalogue only');
  });
  it('accounts for Yard, legacy voice, reaction sharing and actual vs concept films honestly',()=>{
    expect(MEDIA_SUMMARY.yardSamples).toBe(YARD_SOUNDS.length);
    expect(MEDIA_SUMMARY.legacyPocketClips).toBe(Object.keys(GAFFER_VOICE_CLIPS).length);
    expect(MEDIA_INDEX.filter(r=>r.id.startsWith('legacy-voice:')).every(r=>r.status==='Legacy · inactive')).toBe(true);
    expect(row('machine.boom_extend').status).toBe('Wired'); // The working-site boom now calls this original yard loop.
    // The one 3D Jim performs these lines now, so no cut-out is still wired.
    for(const id of ['intro','approval','overtime','depart'])expect(row('gaffer-video:'+id).status).toBe('Legacy · inactive');
    expect(row('gaffer-video:approval').variants?.length).toBe(2);
    for(const f of HELP_VIDEOS)expect(row('film:'+f.id).status).toBe(f.kind==='guide'?'Guide':'Concept');
    expect(row('film:future-myth').description).toMatch(/not a tutorial/);
  });
  it('returns unique logical IDs and unique coverage of all current runtime files including inactive ones',()=>{
    expect(new Set(MEDIA_INDEX.map(r=>r.id)).size).toBe(MEDIA_INDEX.length);
    const paths=MEDIA_INDEX.flatMap(r=>r.mediaFiles??[]);
    expect(new Set(paths).size).toBe(paths.length);
    expect([...paths].sort()).toEqual(Object.keys(MEDIA_FILE_FACTS).sort());
    expect(MEDIA_SUMMARY.runtimeFiles).toBe(paths.length);
    expect(MEDIA_SUMMARY.missingFiles).toEqual([]);
    expect(MEDIA_SUMMARY.unclassifiedFiles).toEqual([]);
    for(const [a,b] of MEDIA_SUMMARY.identicalFilePairs)expect(MEDIA_FILE_FACTS[a]?.blob).toBe(MEDIA_FILE_FACTS[b]?.blob);
  });
  it('only links owned existing media, no external sources or music preview URLs',()=>{
    for(const r of MEDIA_INDEX) {
      if(r.category==='Music metadata'){
        expect(r.url).toBeUndefined();
        expect(r.variants?.every(v=>!v.url)).toBe(true);
      }
      for(const v of r.variants??[])if(v.url)expect(v.url.startsWith(PUBLIC_BASE_URL)).toBe(true);
      if(r.url)expect(r.variants?.[0]?.url).toBe(r.url);
    }
    expect(MEDIA_SUMMARY.guides).toBe(HELP_VIDEOS.filter(f=>f.kind==="guide").length);expect(MEDIA_SUMMARY.concepts).toBe(HELP_VIDEOS.filter(f=>f.kind==="preview").length);
  });
  it('matches all physical files in a full checkout (sparse source-only checkouts have no public tree)',()=>{
    const publicDir=path.resolve('public');
    if(!existsSync(publicDir))return;
    const scan=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?scan(path.join(dir,e.name)): /\.(mp3|m4a|wav|ogg|mp4|webm)$/i.test(e.name)?[path.relative(process.cwd(),path.join(dir,e.name)).split(path.sep).join('/')]:[]);
    expect(scan(publicDir).sort()).toEqual(Object.keys(MEDIA_FILE_FACTS).sort());
  });
});
