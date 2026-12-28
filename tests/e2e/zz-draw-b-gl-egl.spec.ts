import {probe,test} from './zz-draw-probe';
test.skip(({browserName})=>browserName!=='chromium','Chromium only');
test.use({launchOptions:{args:['--use-angle=gl-egl','--ignore-gpu-blocklist']}});test.setTimeout(400000);
test('b-gl-egl',({page})=>probe(page,'b-gl-egl',{modes:['base','nodraw','base']}));
test('b-gl-egl, no edge smoothing',({page})=>probe(page,'b-gl-egl no smoothing',{aa:false}));
