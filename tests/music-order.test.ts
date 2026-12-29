import {expect,it} from 'vitest';
import tracks from '../src/game/audio-data/tracks.json';
import {AudioEngine} from '../src/game/audio';
import {MUSIC_RUNNING_ORDER,planMusicAttempts,planMusicTurn,type MusicTrackRow} from '../src/game/audio-music';
const T=tracks as MusicTrackRow[],U='https://x.test/';
/** Measured from the files themselves; the pack's own three say the same in tracks.json. */
const SPEED:Record<string,number>={menu:134,loading:112,timed:174,horn:116,swagger:115};
it('keeps one feel for a whole build and into the show: every tune within five beats a minute',()=>{
 for(const t of T)expect(SPEED[t.id]).toBe(t.bpm);
 const job=[...MUSIC_RUNNING_ORDER.loading,...MUSIC_RUNNING_ORDER.doors].map(n=>SPEED[n]);expect(Math.max(...job)-Math.min(...job)).toBeLessThanOrEqual(5);expect(new Set(MUSIC_RUNNING_ORDER.loading).size).toBe(3);
});
it('brings on Doors, Horn, Lovely when the doors open, with a way back if it will not load',()=>{
 expect(planMusicTurn('doors',0,T,U)?.title).toBe('Doors, Horn, Lovely');expect(planMusicAttempts('doors',T,U).map(a=>a.file)).toEqual(['audio/music/doors-horn-lovely.mp3']);
});
it('lets a tune run on when the next part of the job wants the same one, and blends into the show',async()=>{
 const engine=new AudioEngine({autoLifecycle:false,installDebugGlobal:false}),played:{file:string;fade?:number}[]=[],horn='audio/music/doors-horn-lovely.mp3';
 const s=Object.assign(engine as unknown as {selectMusic():Promise<void>;musicRequestedCue:string;musicPlayingCue:string;musicActualTrack:string;musicSource:unknown;armMusicTurn():void;playMusicAttempt(a:{file:string},b:unknown,o?:{fade?:number}):void;loadMusicBuffer():Promise<unknown>},{ctx:{},musicLoadStarted:true});
 s.loadMusicBuffer=async()=>({});s.armMusicTurn=()=>{};s.playMusicAttempt=(a,_,o)=>{played.push({file:a.file,fade:o?.fade});};
 s.musicSource={};s.musicPlayingCue='loading';s.musicActualTrack=horn;s.musicRequestedCue='doors';await s.selectMusic();expect(played).toEqual([]);expect(s.musicPlayingCue).toBe('doors');
 s.musicPlayingCue='loading';s.musicActualTrack='audio/packs/music/loading.m4a';await s.selectMusic();expect(played).toEqual([{file:horn,fade:2.5}]);
});
