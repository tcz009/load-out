import {test} from '@playwright/test';
import {look} from './glass-panels-look';
test('the picture is the whole screen in Riverside',look('Riverside'));
test('the picture is the whole screen in Stadium Pyro',look('Stadium Pyro'));
