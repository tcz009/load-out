import { expect, test, vi } from 'vitest';
import { supportedCinematicFormats } from '../src/ui/gaffer-cinematic';
import { createTour } from '../src/touring/tour-day';
import { requestShiftForecast } from '../src/touring/tour-day-voice';

test('prefer one supported cinematic codec and allow WebM-only playback', () => {
  expect(supportedCinematicFormats(() => 'probably').map(x => x.ext)).toEqual(['mp4','webm']);
  expect(supportedCinematicFormats(type => type === 'video/webm' ? 'probably' : '').map(x => x.ext)).toEqual(['webm']);
  expect(supportedCinematicFormats(() => '')).toEqual([]);
});

test('forecast voice remains pending until delivered and never repeats', () => {
  const state = {...createTour(), phase: 'headliner-ready' as const, manual:20};
  const event = 'gaffer.v3.shift.overtime';
  const request = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce({event,caption:'Looks like overtime, lads.'});
  const blocked = requestShiftForecast(state, () => true, request);
  expect(blocked).toEqual({state,eligible:true,delivery:null});
  expect(blocked.state).toBe(state);
  const delivered = requestShiftForecast(blocked.state, () => true, request);
  expect(delivered.state.scheduleCues).toEqual(['overtime']);
  expect(request).toHaveBeenCalledWith([event]);
  expect(requestShiftForecast(delivered.state, () => true, request).eligible).toBe(false);
  expect(request).toHaveBeenCalledTimes(2);
  expect(state.scheduleCues).toEqual([]);
});

test('an unavailable or unrelated cue is never persisted', () => {
  const state = {...createTour(), phase: 'headliner-ready' as const, manual:20};
  const request = vi.fn().mockReturnValue({event:'unrelated',caption:'Unrelated'});
  expect(requestShiftForecast(state, () => false, request).eligible).toBe(false);
  expect(request).not.toHaveBeenCalled();
  expect(requestShiftForecast(state, () => true, request).state).toBe(state);
});
