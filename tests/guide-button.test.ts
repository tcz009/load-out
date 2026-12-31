import {afterEach,describe,expect,it,vi} from 'vitest';
import {addGuideButton} from '../src/ui/job-guide';
/** Just enough of a page: a job with one header, and a watcher that wakes whenever something in it is put somewhere. */
class El{
 parentElement:El|null=null;kids:El[]=[];shown=true;type='';className='';textContent='';title='';
 setAttribute(){} addEventListener(){}
 get isConnected():boolean{return this===job||!!this.parentElement?.isConnected;}
 get offsetParent():El|null{return this.isConnected&&this.shown&&this.parentElement?.shown?this.parentElement:null;}
 get firstElementChild():El|null{return this.kids[0]??null;} get lastElementChild():El|null{return this.kids.at(-1)??null;}
 insertBefore(e:El,at:El|null){e.remove();const i=at?this.kids.indexOf(at):-1;this.kids.splice(i<0?this.kids.length:i,0,e);e.parentElement=this;put(e);}
 after(e:El){const p=this.parentElement!;p.insertBefore(e,p.kids[p.kids.indexOf(this)+1]??null);}
 remove(){const p=this.parentElement;if(p)p.kids.splice(p.kids.indexOf(this),1);this.parentElement=null;}
 querySelectorAll(){return this.kids;}
}
let job:El,wake:()=>void,moves:El[],woken:boolean;
const put=(e:El)=>{moves.push(e);woken=true;};
/** The watcher runs again after every move, as it does in a browser. Twenty goes stand in for ever. */
const settle=()=>{for(let i=0;woken&&i<20;i++){woken=false;wake();}};
/** `hides`: this job's stylesheet hides the ? in its header, as Truss and Hoists did sideways. */
function open(hides:boolean){
 job=new El();moves=[];woken=false;const header=new El(),back=new El(),words=new El();header.kids=[back,words];job.kids=[header];header.parentElement=job;back.parentElement=words.parentElement=header;
 vi.stubGlobal('HTMLButtonElement',class{});vi.stubGlobal('document',{createElement:()=>{const b=new El();b.shown=!hides;return b;}});
 vi.stubGlobal('MutationObserver',class{constructor(f:()=>void){wake=f;}observe(){}disconnect(){wake=()=>{};}});
 const away=addGuideButton(job as unknown as HTMLElement,'open-truss-hoists');settle();return {header,away};
}
afterEach(()=>vi.unstubAllGlobals());
describe('the ? in a job header',()=>{
 it('is put in once, and once only when the job hides it',()=>{for(const hides of [false,true]){open(hides);expect(moves,hides?'hidden':'on show').toHaveLength(1);}});
 it('stays put when the job changes something while it is hidden',()=>{open(true);for(let i=0;i<5;i++){woken=true;settle();}expect(moves).toHaveLength(1);});
 it('comes back once when the job draws its header afresh',()=>{const {header}=open(false);const words=new El();for(const k of [...header.kids])k.remove();header.kids=[words];words.parentElement=header;woken=true;settle();expect(moves).toHaveLength(2);expect(header.kids).toHaveLength(2);});
 it('goes with the job',()=>{const {header,away}=open(false);away();expect(header.kids).toHaveLength(2);});
});
