import {probe,test} from './zz-draw-probe';
test.use({trace:'off'});test.setTimeout(400000);
test('without the trace recording',({page})=>probe(page,'no trace',{modes:['base','noshadow','nodraw','base']}));
