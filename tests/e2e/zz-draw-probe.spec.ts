import {probe,test} from './zz-draw-probe';
test.setTimeout(400000);
test('as the job is tested today',({page})=>probe(page,'today',{modes:['base','noshadow','nodraw','base']}));
test('quality Low',({page})=>probe(page,'low',{low:true}));
test('phone size',({page})=>probe(page,'phone size',{size:[390,844]}));
test('half the width and height',({page})=>probe(page,'half size',{size:[720,450]}));
test('no edge smoothing',({page})=>probe(page,'no smoothing',{aa:false}));
test('no blur or animation on the panels',({page})=>probe(page,'plain panels',{css:'*,*::before,*::after{backdrop-filter:none!important;animation:none!important;transition:none!important}'}));
