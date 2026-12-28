import {probe,test} from './zz-draw-probe';
test.skip(({browserName})=>browserName!=='chromium','Chromium only');
test.use({launchOptions:{args:['--use-gl=angle','--use-angle=gles-egl','--ignore-gpu-blocklist']}});test.setTimeout(400000);
test('d-gles',({page})=>probe(page,'d-gles',{modes:['base','nodraw','base']}));
test('d-gles, no edge smoothing',({page})=>probe(page,'d-gles no smoothing',{aa:false}));
