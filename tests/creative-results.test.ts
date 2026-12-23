import {test,expect} from 'vitest';
import {normalEventLedger,recordEvent,credits} from '../src/venues/creative-results';
const base={projectId:'event-one',name:'Park show',family:'park' as const,pieces:70,cost:5000,career:false};
test('practice logs results but never earns hire credits; first career venue bonus is no-farm',()=>{
 let l=normalEventLedger(null);let a=recordEvent(l,base,5);expect(a.reward).toBe(0);expect(a.ledger.results[0].plays).toBe(1);
 a=recordEvent(a.ledger,{...base,career:true},10);expect(a.reward).toBe(750);expect(credits(a.ledger)).toBe(750);expect(a.ledger.results[0]).toMatchObject({career:true,plays:2});
 a=recordEvent(a.ledger,{...base,career:true,projectId:'event-two'},11);expect(a.reward).toBe(0);expect(credits(a.ledger)).toBe(750);expect(normalEventLedger(a.ledger)).toEqual(a.ledger);
});
test('invalid saved projects and duplicate reward categories do not invent credits',()=>{expect(credits(normalEventLedger({version:1,rewarded:['park','park','fake'],results:[{}]}))).toBe(750);expect(normalEventLedger({version:1,results:[{}]}).results).toEqual([]);});
