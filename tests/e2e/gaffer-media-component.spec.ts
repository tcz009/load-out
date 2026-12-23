import {test,expect} from '@playwright/test';
import {readdirSync} from 'node:fs';
test('the unapproved Gaffer popup is not bundled into the runtime',()=>{
 const js=readdirSync(`${process.env.LOADOUT_DIST_DIR??'dist'}/assets`).filter(name=>/^gaffer-cinematic-.*\.js$/.test(name));
 expect(js).toEqual([]);
});
