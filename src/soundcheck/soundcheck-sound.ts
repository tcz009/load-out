import type {Channel,Fault} from './soundcheck-plan';
/** The instruments, made here from nothing: plucked strings, struck skins and an electric piano, worked out by the usual
 * string and drum sums. No recordings, no downloads. Two bars that go round, all in one key and one time, so one alone is
 * a line check and all of them together are a tune. Every fault is in the sound itself. */
export const RATE=32000,BPM=100,BEATS=8,LOOP=BEATS*60/BPM;
type Player=Exclude<Channel,'voice'>;
const N=Math.round(LOOP*RATE),beat=(b:number)=>b*60/BPM;
/** When each is struck, in beats: what the hands on the stage go by as well. */
export const HITS:Record<Player,readonly number[]>={drums:[0,1,1.5,2,3,4,5,5.5,6,7,7.5],bass:[0,1.5,2,3,4,5.5,6,7],guitar:[0,1,1.5,2.5,3,4,5,5.5,6.5,7],keys:[.5,2,2.5,4.5,6,6.5]};
/** Which of the drum strikes are the snare: the right hand. The rest are the low tom, the left. */
export const SNARE:readonly number[]=[1,3,5,7,7.5];
const random=(seed:number)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1;};
/** Added round the end of the loop, so nothing is ever cut off. */
const mix=(out:Float32Array,note:Float32Array,at:number,loud:number)=>{const from=Math.round(at*RATE);for(let i=0;i<note.length;i++)out[(from+i)%N]+=note[i]*loud;};
/** A plucked string: a burst of noise going round a loop a little softer each time. */
function string(hz:number,seconds:number,soft:number,seed:number,ring=.996){
 const period=RATE/hz,len=Math.floor(period),part=period-len,line=new Float32Array(len+1),noise=random(seed),n=Math.floor(seconds*RATE),out=new Float32Array(n);let low=0;
 for(let i=0;i<=len;i++){low+=(noise()-low)*soft;line[i]=low;}let mean=0;for(const v of line)mean+=v/line.length;for(let i=0;i<line.length;i++)line[i]-=mean;
 let was=0;for(let i=0;i<n;i++){const p=i%(len+1),q=(p+1)%(len+1),v=line[p];out[i]=v*Math.min(1,(n-i)/(RATE*.05));const next=(v*(1-part)+line[q]*part);line[p]=ring*(.5*next+.5*was);was=next;}return out;
}
function tom(from:number,to:number,seconds:number,seed:number){const n=Math.floor(seconds*RATE),out=new Float32Array(n),noise=random(seed);let a=0;for(let i=0;i<n;i++){const t=i/RATE;a+=2*Math.PI*(to+(from-to)*Math.exp(-t*22))/RATE;out[i]=(Math.sin(a)+.32*Math.sin(a*1.59)*Math.exp(-t*9))*Math.exp(-t*6.5)*Math.min(1,i/40)+noise()*.35*Math.exp(-t*160);}return out;}
function snare(seed:number){const n=Math.floor(.32*RATE),out=new Float32Array(n),noise=random(seed);let band=0,low=0;for(let i=0;i<n;i++){const t=i/RATE,x=noise();low+=(x-low)*.55;band+=(low-band)*.12;out[i]=(low-band)*.95*Math.exp(-t*17)+(Math.sin(2*Math.PI*188*t)+.6*Math.sin(2*Math.PI*331*t))*.5*Math.exp(-t*26);out[i]*=Math.min(1,i/24);}return out;}
function tine(hz:number,seconds:number){const n=Math.floor(seconds*RATE),out=new Float32Array(n);for(let i=0;i<n;i++){const t=i/RATE,w=2*Math.PI*hz*t;out[i]=(Math.sin(w+1.1*Math.exp(-t*5)*Math.sin(w))+.16*Math.exp(-t*24)*Math.sin(w*7.01))*Math.exp(-t*2.6)*Math.min(1,i/70)*Math.min(1,(n-i)/(RATE*.06));}return out;}
const HZ=(n:number)=>440*2**((n-69)/12);
/** One line, clean, as it should be heard. */
export function clean(ch:Player):Float32Array{
 const out=new Float32Array(N),second=(b:number)=>b>=4;
 if(ch==='drums')HITS.drums.forEach((b,i)=>SNARE.includes(b)?mix(out,snare(91+i),beat(b),b===7.5?.5:.95):mix(out,tom(150,82,.6,17+i),beat(b),b%1?.7:1));
 if(ch==='bass')HITS.bass.forEach((b,i)=>mix(out,string(HZ(second(b)?[29,29,36,33][i%4]:[33,33,40,36][i%4]),.62,.2,31+i,.9975),beat(b),1.6));
 if(ch==='guitar')HITS.guitar.forEach((b,i)=>{const up=b%1>0;(second(b)?[41,48,53,57,60]:[45,52,57,60,64]).forEach((n,k)=>mix(out,string(HZ(n),.75,.55,57+i*7+k,.994),beat(b)+(up?4-k:k)*.011,up?.32:.42));});
 if(ch==='keys')HITS.keys.forEach(b=>(second(b)?[53,57,60,64]:[57,60,64,67]).forEach(n=>mix(out,tine(HZ(n),b%1?.5:1.1),beat(b),.24)));
 if(ch==='guitar')for(let i=0;i<N;i++)out[i]=Math.tanh(out[i]*1.6)*.75;
 return even(out,.7);
}
const even=(a:Float32Array,peak:number)=>{let m=0;for(const v of a)m=Math.max(m,Math.abs(v));if(m)for(let i=0;i<a.length;i++)a[i]*=peak/m;return a;};
/** The same line with something wrong. Goes round twice before it is kept, so the join is as smooth as the clean one. */
export function spoilt(ch:Player,fault:Fault):Float32Array{
 const dry=clean(ch),out=new Float32Array(N);if(fault==='dead')return out;
 if(fault==='thin'){// All its body gone, quiet, and more of the empty stage than of the thing itself.
  const taps=[[0,.5],[.031,.36],[.047,.3],[.071,.24],[.113,.18],[.163,.12]] as const;for(let i=0;i<N;i++)for(const [s,v] of taps)out[(i+Math.round(s*RATE))%N]+=dry[i]*v;
  for(let pass=0;pass<2;pass++){let x0=0,y=0;const k=Math.exp(-2*Math.PI*850/RATE);for(let round=0;round<2;round++)for(let i=0;i<N;i++){const x=out[i];y=k*(y+x-x0);x0=x;if(round)out[i]=y;}}
  return even(out,.16);
 }
 if(fault==='buzz'){// Mains: fifty a second and everything above it, sharp-edged. A whole number of turns fits the loop.
  for(let i=0;i<N;i++){const t=i/RATE,p=(t*50)%1;let v=.55*Math.sin(2*Math.PI*50*t)+.3*Math.sin(2*Math.PI*150*t);for(let h=5;h<40;h+=2)v+=.5/h*Math.sin(2*Math.PI*50*h*t+h);v+=Math.exp(-p*26)*.45;out[i]=dry[i]*.55+v*.3;}return even(out,.62);}
 const noise=random(77);let open=1,want=1,left=0;for(let i=0;i<N;i++){if(left--<=0){want=want?0:1;left=Math.floor(RATE*(want?.1+.2*Math.abs(noise()):.03+.17*Math.abs(noise())));if(i)out[i]+=.0;}open+=(want-open)*.02;const spit=Math.abs(open-want)>.02?noise()*.42*Math.abs(noise()):0;out[i]=dry[i]*open*.8+spit;}
 const fade=Math.floor(RATE*.004);for(let i=0;i<fade;i++){out[i]*=i/fade;out[N-1-i]*=i/fade;}return out;
}
const known=new Map<string,Float32Array>();
/** Worked out once: a line as it is, good or bad. */
export function line(ch:Player,fault:Fault|null):Float32Array{const k=ch+(fault??'');let a=known.get(k);if(!a)known.set(k,a=fault?spoilt(ch,fault):clean(ch));return a;}
/** How much there is of it, forty times a second: what a meter on the desk shows, from the sound itself. */
export const LOOKS=Math.round(LOOP*40);const looks=new Map<string,Float32Array>();
export function look(ch:Player,fault:Fault|null):Float32Array{
 const k=ch+(fault??'');let out=looks.get(k);if(out)return out;const a=line(ch,fault);out=new Float32Array(LOOKS);for(let i=0;i<LOOKS;i++){let sum=0;const from=Math.floor(i*N/LOOKS),to=Math.floor((i+1)*N/LOOKS);for(let q=from;q<to;q++)sum+=a[q]*a[q];out[i]=Math.min(1,Math.sqrt(sum/(to-from))/.3);}looks.set(k,out);return out;
}
/** What the sounds are played through: the game's own effects volume, from the engine. */
export interface Desk{context:AudioContext;out:AudioNode}
type Line={good:GainNode;bad:GainNode;push:WaveShaperNode;level:GainNode;sources:AudioBufferSourceNode[];fault:Fault|null};
/** The lines on the desk. Everything starts together and stays together; a fader only lets it be heard. */
export class StageSound{
 private lines=new Map<Player,Line>();private made=new Map<string,AudioBuffer>();private howl:{gain:GainNode;parts:OscillatorNode[]}|null=null;private born=0;private desk:Desk|null=null;private room:GainNode|null=null;private own=0;
 constructor(private readonly open:()=>Desk|null){}
 private buffer(ch:Player,fault:Fault|null){const key=ch+(fault??''),c=this.desk!.context;let b=this.made.get(key);if(!b){const data=line(ch,fault);b=c.createBuffer(1,data.length,RATE);b.copyToChannel(data as Float32Array<ArrayBuffer>,0);this.made.set(key,b);}return b;}
 private ready(){
  if(this.desk)return true;const d=this.open();if(!d||d.context.state!=='running')return false;this.desk=d;const c=d.context;this.room=c.createGain();this.room.gain.value=1;this.room.connect(d.out);this.born=c.currentTime+.05-this.own%LOOP;return true;
 }
 /** Seconds round the loop, for the hands on stage. */
 get at(){return this.desk?((this.desk.context.currentTime-this.born)%LOOP+LOOP)%LOOP:this.own%LOOP;}
 private line(ch:Player,fault:Fault|null){
  let l=this.lines.get(ch);if(l&&l.fault===fault)return l;if(l)this.drop(ch);const c=this.desk!.context,gain=(v:number)=>{const g=c.createGain();g.gain.value=v;return g;},push=c.createWaveShaper(),curve=new Float32Array(257);for(let i=0;i<257;i++){const x=(i-128)/128;curve[i]=Math.tanh(x*1.5)/1.2;}push.curve=curve;
  l={good:gain(fault?0:1),bad:gain(fault?1:0),push,level:gain(0),sources:[],fault};l.good.connect(push);l.bad.connect(push);push.connect(l.level);l.level.connect(this.room!);const when=c.currentTime+.02,off=((when-this.born)%LOOP+LOOP)%LOOP;
  for(const [f,g] of [[null,l.good],...fault?[[fault,l.bad]]:[]] as [Fault|null,GainNode][]){const s=c.createBufferSource();s.buffer=this.buffer(ch,f);s.loop=true;s.connect(g);s.start(when,off);l.sources.push(s);}this.lines.set(ch,l);return l;
 }
 private drop(ch:Player){const l=this.lines.get(ch);if(!l)return;for(const s of l.sources){try{s.stop();}catch{/* never started */}s.disconnect();}for(const n of [l.good,l.bad,l.push,l.level])n.disconnect();this.lines.delete(ch);}
 /** Once a frame. `loud` for each one playing, 0 to 1.3; `fault` with how far it has been put right. Anything left out is silent. */
 step(dt:number,play:Partial<Record<Player,{loud:number;fault?:Fault|null;mended?:number}>>,howl=0){
  this.own+=dt;if(!this.ready())return;const c=this.desk!.context,now=c.currentTime,to=(p:AudioParam,v:number,s=.04)=>p.setTargetAtTime(v,now,s);
  for(const ch of ['drums','bass','guitar','keys'] as const){const w=play[ch];if(!w){const l=this.lines.get(ch);if(l)to(l.level.gain,0,.07);continue;}const l=this.line(ch,w.fault??null),m=l.fault?w.mended??0:1;to(l.level.gain,w.loud*.62);to(l.good.gain,m);to(l.bad.gain,(1-m)**.7);}
  if(howl>0&&!this.howl){const gain=c.createGain();gain.gain.value=0;gain.connect(this.room!);const parts=[1240,2484,3105].map((hz,i)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz;g.gain.value=[.7,.22,.1][i];o.connect(g);g.connect(gain);o.start();return o;});this.howl={gain,parts};}
  /* it creeps up, the way it really does */if(this.howl){to(this.howl.gain.gain,Math.min(.11,howl*.11),howl?.35:.09);for(const [i,o] of this.howl.parts.entries())to(o.frequency,[1240,2484,3105][i]*(1+howl*.012),.3);}
 }
 hush(){for(const ch of [...this.lines.keys()])this.drop(ch);if(this.howl){for(const o of this.howl.parts){o.stop();o.disconnect();}this.howl.gain.disconnect();this.howl=null;}}
 dispose(){this.hush();this.room?.disconnect();this.made.clear();this.desk=null;}
}
