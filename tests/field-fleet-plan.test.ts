import {test,expect} from 'vitest';
import {fieldFleetRequired,fieldFleetPrefetch} from '../src/festival/field-fleet-plan';
test('fresh site plan and completed festival never request hidden vehicle models; arrival checkpoints are gated',()=>{
  expect(fieldFleetPrefetch(0)).toEqual([]);expect(fieldFleetRequired(0)).toEqual([]);
  expect(fieldFleetPrefetch(1)).toEqual(['truck']);expect(fieldFleetRequired(2)).toEqual([]);expect(fieldFleetRequired(3)).toEqual(['truck']);
  expect(fieldFleetPrefetch(4)).toEqual(['truck','tele']);expect(fieldFleetRequired(6)).toEqual(['truck','tele']);expect(fieldFleetRequired(7)).toEqual(['truck','tele']);
  expect(fieldFleetRequired(8)).toEqual(['truck']);expect(fieldFleetRequired(13)).toEqual([]);expect(fieldFleetPrefetch(45)).toEqual([]);
});
