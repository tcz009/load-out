import {probe,test} from './zz-draw-probe';
test.skip(({browserName})=>browserName!=='chromium','Chromium only');
test.use({launchOptions:{args:['--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist']}});test.setTimeout(400000);
test('e-vulkan',({page})=>probe(page,'e-vulkan',{modes:['base','nodraw','base']}));
test('e-vulkan, no edge smoothing',({page})=>probe(page,'e-vulkan no smoothing',{aa:false}));
