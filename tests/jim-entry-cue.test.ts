import {describe,it,expect,vi,afterEach} from 'vitest';
import {LoadOutApp} from '../src/ui/app';

function fixture(){
 const session:any={status:'playing',mode:'career',level:{id:'L001'},paused:false,moves:0,selected:null};
 const apply=vi.fn(),voice={busy:false},app:any=Object.assign(Object.create(LoadOutApp.prototype),{
  jimIntroPending:true,jimEntrySession:session,play:session,screen:'game',modalKind:null,voiceDelivery:null,
  scene:{jimEntry:'pending'},audio:{getAudioDebugState:()=>({voice})},applyInitialGafferLine:apply
 });
 vi.stubGlobal('document',{hidden:false});return {session,apply,voice,app};
}
afterEach(()=>vi.unstubAllGlobals());
describe('natural Jim opening reservation',()=>{
 it('normal idle arrival waits for the actual mark and speaks once',()=>{
  const {app,session,apply}=fixture();expect(app.tryDeliverJimIntro(session)).toBe(false);expect(app.jimIntroPending).toBe(true);
  app.scene.jimEntry='ready';expect(app.tryDeliverJimIntro(session)).toBe(true);expect(app.tryDeliverJimIntro(session)).toBe(false);expect(apply).toHaveBeenCalledTimes(1);
 });
 it('real early selection triggers before other tutorial speech, retains opener through actual busy guard',()=>{
  const {app,session,voice,apply}=fixture();session.selected={typeId:'flight_small'};voice.busy=true;
  expect(app.tryDeliverJimIntro(session)).toBe(false);expect(app.jimIntroPending).toBe(true);expect(apply).not.toHaveBeenCalled();
  voice.busy=false;expect(app.tryDeliverJimIntro(session)).toBe(true);expect(app.jimIntroPending).toBe(false);expect(apply).toHaveBeenCalledTimes(1);
 });
 it('paused, hidden, exited and stale sessions cannot leak their cue into another shift',()=>{
  const {app,session,apply}=fixture();session.selected={};session.paused=true;expect(app.tryDeliverJimIntro(session)).toBe(false);session.paused=false;
  vi.stubGlobal('document',{hidden:true});expect(app.tryDeliverJimIntro(session)).toBe(false);vi.stubGlobal('document',{hidden:false});
  app.screen='home';expect(app.tryDeliverJimIntro(session)).toBe(false);app.screen='game';app.play={};expect(app.tryDeliverJimIntro(session)).toBe(false);expect(apply).not.toHaveBeenCalled();
 });
});
