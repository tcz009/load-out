import {probe,test} from './zz-draw-probe';
test.skip(({browserName})=>browserName!=='chromium','Chromium only');
test.use({launchOptions:{args:[]}});test.setTimeout(400000);
test('a-default',({page})=>probe(page,'a-default',{modes:['base','nodraw','base']}));
test('a-default, no edge smoothing',({page})=>probe(page,'a-default no smoothing',{aa:false}));
