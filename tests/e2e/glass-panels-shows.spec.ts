import {test} from '@playwright/test';
import {look} from './glass-panels-look';
test('the picture is the whole screen in Drone Show',look('Drone Show'));
test('the picture is the whole screen in Pontoon',look('Pontoon'));
