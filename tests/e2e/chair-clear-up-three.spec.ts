import {test} from '@playwright/test';
import {byHand} from './chair-clear-up-steps';
test.use({trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
test('Chair Clear-up, shift 3 by hand, Next event in an hour',async({page},info)=>{test.setTimeout(1500000);await byHand(page,info,3);});
