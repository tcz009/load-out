import {describe,it,expect,vi} from 'vitest';
import type {AudioEngine,YardLoopHandle} from '../src/game/audio';
import type {YardPlayOptions} from '../src/game/audio-yard';
import {NyeFinaleAudio,NYE_CROWD,NYE_FIREWORKS} from '../src/nye/nye-finale-audio';
const make=()=>{
 const handle={id:NYE_FIREWORKS,ready:Promise.resolve(true),active:true,setRate:vi.fn(),setVolume:vi.fn(),stop:vi.fn()} satisfies YardLoopHandle;
 const audio={preloadYard:vi.fn(async()=>{}),startYardLoop:vi.fn(()=>handle),playYard:vi.fn(async(_id:string,_options:YardPlayOptions)=>true)};
 return {handle,audio,chapter:new NyeFinaleAudio(audio as unknown as Pick<AudioEngine,'preloadYard'|'startYardLoop'|'playYard'>)};
};
describe('NYE finale chapter sound ownership',()=>{
 it('only plays the cheer on first show entry and cancels both sounds on strike',()=>{
  const {chapter,audio,handle}=make();chapter.warm();
  expect(audio.preloadYard).toHaveBeenCalledWith([NYE_FIREWORKS,NYE_CROWD]);
  chapter.setLive(true,true);chapter.setLive(true,true);
  expect(audio.startYardLoop).toHaveBeenCalledTimes(1);expect(audio.playYard).toHaveBeenCalledTimes(1);
  const signal=audio.playYard.mock.calls[0][1].signal!;
  expect(signal.aborted).toBe(false);chapter.setLive(false);
  expect(handle.stop).toHaveBeenCalledWith(.25);expect(signal.aborted).toBe(true);
  chapter.destroy();expect(handle.stop).toHaveBeenCalledTimes(1);
 });
 it('resumes an already-running show with only its fireworks bed, then stops on exit',()=>{
  const {chapter,audio,handle}=make();chapter.setLive(true,false);
  expect(audio.startYardLoop).toHaveBeenCalledTimes(1);expect(audio.playYard).not.toHaveBeenCalled();
  chapter.destroy();expect(handle.stop).toHaveBeenCalledWith(.25);
 });
});
