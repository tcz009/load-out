import {test,expect} from 'vitest';
import {HANDS_ON_STOCK,clearByHand,availableMoves,BASE_STOCK,confirmStage,initialStadium,moveStock,nextStage,normalizeStadium,readStadium,saveStadium,stageReady,STADIUM_STAGES,STADIUM_STOCK,summerScore,pitchAction,movePitch,pitchInventory,PITCH_ACTIONS} from '../src/stadium/stadium-changeover-state';
test('all five linked events move exact stock and protect the pitch throughout summer then restore football',()=>{
 let s=initialStadium();expect(availableMoves(s)).toEqual([]);expect(pitchAction(s)?.id).toBe('deliver-underlay');expect(moveStock(s,'N1','store').errors).toBe(1);expect(movePitch(s,'lay-floor').errors).toBe(1);
 const cursors=[6,6,6,10,20];
 for(const [i,stage] of STADIUM_STAGES.entries()){expect(s.mode).toBe('build');expect(confirmStage(s)).toBe(s);
  while(pitchAction(s)||availableMoves(s).length){
   const action=pitchAction(s);
   if(action)s=movePitch(s,action.id);else{const m=availableMoves(s)[0];s=moveStock(s,m.id,m.to);}
   expect(normalizeStadium(JSON.parse(JSON.stringify(s)))).toEqual(s);
  }
  expect(s.pitchCursor).toBe(cursors[i]);expect(pitchInventory(s.pitchCursor).whiteLaid).toBe(i<3);
  expect(stageReady(s)).toBe(true);expect(s.stock).toEqual(stage.target);expect(Object.keys(s.stock)).toHaveLength(STADIUM_STOCK.length);
  s=confirmStage(s);expect(normalizeStadium(s)).toEqual(s);s=nextStage(s);expect(normalizeStadium(s)).toEqual(s);
 }
 expect(s.mode).toBe('complete');expect(s.history).toHaveLength(5);expect(s.stock).toEqual(BASE_STOCK);expect(summerScore(s)).toBe(100);
 expect(pitchInventory(s.pitchCursor)).toMatchObject({underlay:'truck',flooring:'truck',carrier:'yard'});
});
test('wrong game moves cost score, assist optional, interrupted cover/build saves and malformed histories rejected',()=>{
 let s=initialStadium();s=movePitch(s,'lay-floor');expect(s.stock).toEqual(BASE_STOCK);expect(s.pitchCursor).toBe(0);
 let value='';const store={getItem:()=>value,setItem:(_k:string,v:string)=>{value=v;}};
 s=movePitch(s,'deliver-underlay');expect(saveStadium(s,store)).toBe(true);expect(readStadium(store)).toEqual(s);
 while(pitchAction(s))s=movePitch(s,pitchAction(s)!.id);
 s=moveStock(s,'F1','truck',true);expect(s.assists).toBe(1);
 expect(saveStadium(s,store)).toBe(true);expect(readStadium(store)).toEqual(s);
 expect(normalizeStadium({...s,stock:{...s.stock,N1:'outer'}})).toEqual(s);
 expect(normalizeStadium({...s,moves:[{id:'N1',to:'outer'}]})).toEqual(initialStadium());
 expect(normalizeStadium({...s,pitchCursor:3})).toEqual(initialStadium());
 while(availableMoves(s).length){const m=availableMoves(s)[0];s=moveStock(s,m.id,m.to);}s=nextStage(confirmStage(s));/* one wrong move costs eight; letting the crew take one costs nothing */expect(s.history[0].score).toBe(92);
});
test('legacy stadium saves migrate at active and completed boundaries without losing completed grades',()=>{
 let s=initialStadium();for(let i=0;i<STADIUM_STAGES.length;i++){while(pitchAction(s)||availableMoves(s).length){const p=pitchAction(s);if(p){s=movePitch(s,p.id);}else{const m=availableMoves(s)[0];s=moveStock(s,m.id,m.to);}}
  const {pitchCursor,...legacy}=s;const migrated=normalizeStadium(legacy);expect(migrated.history).toEqual(s.history);expect(migrated.stock).toEqual(s.stock);
  s=confirmStage(s);const {pitchCursor:cp,...show}=s;expect(normalizeStadium(show)).toEqual(s);s=nextStage(s);
 }
 const {pitchCursor,...saved}=s;expect(normalizeStadium(saved)).toEqual(s);expect(PITCH_ACTIONS).toHaveLength(20);
});
test('the end taken down by hand comes off the board with other kit still on the floor, once the matting is down, and the save keeps it',()=>{
 let s=initialStadium();expect(clearByHand(s)).toBe(s);for(let i=0;i<6;i++)s=movePitch(s,pitchAction(s)!.id);expect(s.stock.F1).toBe('field');
 const done=clearByHand(s);expect(HANDS_ON_STOCK.map(id=>done.stock[id])).toEqual(['store','store','store']);expect(done.errors).toBe(0);expect(done.stock.N1).toBe('inner');expect(clearByHand(done)).toBe(done);
 expect(normalizeStadium(JSON.parse(JSON.stringify(done)))).toEqual(done);
 let rest=done;for(let i=0;i<30&&availableMoves(rest).length;i++){const m=availableMoves(rest)[0];rest=moveStock(rest,m.id,m.to);}expect(stageReady(rest)).toBe(true);expect(rest.errors).toBe(0);
});
