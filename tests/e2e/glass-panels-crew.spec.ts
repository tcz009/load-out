import {test} from '@playwright/test';
import {look} from './glass-panels-look';
test('the picture is the whole screen in Rubbish on foot',look('Rubbish on foot'));
test('the picture is the whole screen in Toilets on foot',look('Toilets on foot'));
