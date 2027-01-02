import {test} from '@playwright/test';
import {look} from './glass-panels-look';
test('the picture is the whole screen in Own Your Event',look('Own Your Event'));
test('the picture is the whole screen in Event Takeover',look('Event Takeover'));
