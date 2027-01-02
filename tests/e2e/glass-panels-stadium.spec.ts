import {test} from '@playwright/test';
import {look} from './glass-panels-look';
test('the picture is the whole screen in Stadium Changeover',look('Stadium Changeover'));
test('the picture is the whole screen in Full Shift',look('Full Shift'));
