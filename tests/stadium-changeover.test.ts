import {test,expect} from 'vitest';
import {availableMoves,BASE_STOCK,confirmStage,initialStadium,moveStock,nextStage,normalizeStadium,readStadium,saveStadium,stageReady,STADIUM_STAGES,STADIUM_STOCK,summerScore} from '../src/stadium/stadium-changeover-state';
test('all five linked events move exact stock and restore football with no duplicated inventory',()=>{
 let s=initialStadium();expect(availableMoves(s)).toEqual([{id:'F1',to:'truck'}]);expect(moveStock(s,'N1','store').errors).toBe(1);
 for(const stage of STADIUM_STAGES){expect(s.mode).toBe('build');expect(confirmStage(s)).toBe(s);
  while(availableMoves(s).length){const m=availableMoves(s)[0];s=moveStock(s,m.id,m.to);expect(normalizeStadium(JSON.parse(JSON.stringify(s)))).toEqual(s);}
  expect(stageReady(s)).toBe(true);expect(s.stock).toEqual(stage.target);expect(Object.keys(s.stock)).toHaveLength(STADIUM_STOCK.length);
  s=confirmStage(s);expect(normalizeStadium(s)).toEqual(s);s=nextStage(s);expect(normalizeStadium(s)).toEqual(s);
 }
 expect(s.mode).toBe('complete');expect(s.history).toHaveLength(5);expect(s.stock).toEqual(BASE_STOCK);expect(summerScore(s)).toBe(100);
});
test('wrong game moves cost score, assist is optional, interrupted shift saves and rejects malformed histories',()=>{
 let s=initialStadium();s=moveStock(s,'N1','outer');expect(s.stock).toEqual(BASE_STOCK);s=moveStock(s,'F1','truck',true);expect(s.assists).toBe(1);
 let value='';const store={getItem:()=>value,setItem:(_k:string,v:string)=>{value=v;}};expect(saveStadium(s,store)).toBe(true);expect(readStadium(store)).toEqual(s);
 expect(normalizeStadium({...s,stock:{...s.stock,N1:'outer'}})).toEqual(s);
 expect(normalizeStadium({...s,moves:[{id:'N1',to:'outer'}]})).toEqual(initialStadium());
 while(availableMoves(s).length){const m=availableMoves(s)[0];s=moveStock(s,m.id,m.to);}s=nextStage(confirmStage(s));expect(s.history[0].score).toBe(89);
});
