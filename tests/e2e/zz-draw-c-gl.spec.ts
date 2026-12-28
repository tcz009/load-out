import {probe,test} from './zz-draw-probe';
test.skip(({browserName})=>browserName!=='chromium','Chromium only');
test.use({launchOptions:{args:['--use-angle=gl','--ignore-gpu-blocklist']}});test.setTimeout(400000);
test('c-gl',({page})=>probe(page,'c-gl',{modes:['base','nodraw','base']}));
test('c-gl, no edge smoothing',({page})=>probe(page,'c-gl no smoothing',{aa:false}));
