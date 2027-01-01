import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {keep,lastButton} from './story-tea-moves';
/** The ending filmed a picture at a time, 24 a second of its own clock, with the very recordings it plays. Never joined. */
test('film',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium');test.setTimeout(3300000);await page.setViewportSize({width:390,height:844});await keep(page,lastButton());await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day'),press=async(id:string)=>{const b=job.locator('[data-tour-action="'+id+'"]');await expect(b).toBeEnabled({timeout:90000});await b.click();};await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 await press('open-story');
 await page.evaluate(()=>{const j=(window as any).__loadout.tourDayJob,F=(window as any).__film={now:0,cur:null as any,log:[] as any[],clips:{} as Record<string,any>};
  j.loop=()=>{};const a=j.audio,play=a.playCrewLine.bind(a),ask=a.requestVoice.bind(a),base=a.getVoicePlaybackState.bind(a),ctx=new OfflineAudioContext(1,48000,48000);
  const take=(d:any)=>{if(!d)return d;a.stopVoice();F.cur={d,at:F.now};F.log.push({t:F.now,url:d.url,event:d.event,seconds:d.seconds});F.clips[d.url]??=fetch(d.url).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>({s:b.getChannelData(0),r:b.sampleRate,d:b.duration})).then(c=>F.clips[d.url]=c);return d;};
  const state=()=>{const c=F.cur;if(!c)return null;const t=F.now-c.at,clip=F.clips[c.d.url],long=clip?.d??c.d.seconds;if(t>=long){F.cur=null;return null;}let rms=0;if(clip?.s){const i=Math.floor(t*clip.r),n=1024;for(let k=i;k<Math.min(clip.s.length,i+n);k++)rms+=clip.s[k]**2;rms=Math.sqrt(rms/n);}return {event:c.d.event,caption:c.d.caption,currentTime:t,duration:long,playing:true,audible:true,amplitude:Math.min(1,rms*5),rms,source:'analyser',token:c.at*1000|0,audition:false,fallback:'none',speaker:c.d.speaker,url:c.d.url};};
  a.playCrewLine=(e:string)=>take(play(e));a.requestVoice=(e:string[],o:any)=>take(ask(e,o));
  a.getVoicePlaybackState=()=>{const s=state();return s&&s.speaker==='gaffer'?s:{...base(),playing:false};};a.getCrewPlaybackState=()=>{const s=state();return s&&s.speaker!=='gaffer'?s:null;};
  const make=j.watchTea.bind(j);F.make=make;});
 await page.evaluate(()=>{const j=(window as any).__loadout.tourDayJob;j.endTea=()=>{};void j.watchTea();});
 await expect(job).toHaveAttribute('data-tea','on',{timeout:180000});
 const size=await page.evaluate(()=>{const j=(window as any).__loadout.tourDayJob;j.renderer.setPixelRatio(1.8);j.resize();const c=j.renderer.domElement;
  const t=j.tea,clang=t.clang.bind(t);t.clang=(v:number,r:number)=>{(window as any).__film.log.push({t:(window as any).__film.now,clang:t.clanged,v,r});clang(v,r);};return [c.width,c.height];});
 const frames:Buffer[]=[];let n=0;const began=Date.now();
 for(;n<900;n++){const r=await page.evaluate(async()=>{const j=(window as any).__loadout.tourDayJob,F=(window as any).__film,t=j.tea,lines=F.log.length;F.now+=1/24;t.update(1/24);if(F.log.length>lines&&F.cur?.at===F.now)await new Promise(r=>setTimeout(r,2500));
   j.renderer.render(t.scene,t.camera);const c=document.createElement('canvas'),s=j.renderer.domElement;c.width=s.width;c.height=s.height;const g=c.getContext('2d')!;g.drawImage(s,0,0);if(t.fade>0){g.fillStyle='rgba(5,8,13,'+t.fade+')';g.fillRect(0,0,c.width,c.height);}return {done:t.finished,pic:c.toDataURL('image/jpeg',.9).slice(23)};});
  frames.push(Buffer.from(r.pic,'base64'));if(r.done)break;}
 const log=await page.evaluate(()=>(window as any).__film.log);console.log('FILM',n,'frames',size.join('x'),((Date.now()-began)/1000/Math.max(1,n)).toFixed(2),'s each',JSON.stringify(log));
 await info.attach('tea-film.mjpeg',{body:Buffer.concat(frames),contentType:'application/octet-stream'});await info.attach('tea-film.json',{body:JSON.stringify({log,size,count:frames.length,sizes:frames.map(f=>f.length)}),contentType:'application/json'});expect(n).toBeGreaterThan(300);
});
