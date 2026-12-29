import './shift-photo.css';
import {shutter} from '../render/shutter';
/** End of shift photo: one tap on a finish card gives a clean picture of the site as it
 * stands, no buttons in it, to keep or to share. It is made and kept on this device;
 * nothing is sent anywhere unless the player shares it from their own phone. */
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/** Goes on any finish card of a job that calls the shutter (JobQuality does it for you). */
export const photoButton=(job:string,cls='')=>'<button type="button"'+(cls?' class="'+cls+'"':'')+' data-shift-photo="'+esc(job)+'">Photo</button>';
export const photoName=(job:string)=>'LOAD-OUT-'+(job.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')||'Shift')+'.jpg';
/** The strip under the picture: how tall it is and how big the words are, so that the
 * longest job name still fits beside the game's own. */
export function stripFor(w:number,h:number){const tall=Math.round(Math.max(56,Math.min(w,h)*.13));return {tall,pad:Math.round(tall*.36),name:Math.round(tall*.36),job:Math.round(tall*.27)};}
function dress(shot:HTMLCanvasElement,job:string):HTMLCanvasElement{
 const w=shot.width,h=shot.height,k=stripFor(w,h),out=document.createElement('canvas');out.width=w;out.height=h+k.tall;const c=out.getContext('2d')!;c.drawImage(shot,0,0);
 c.fillStyle='#0b1a33';c.fillRect(0,h,w,k.tall);c.fillStyle='#ffce49';c.fillRect(0,h,w,Math.max(3,Math.round(k.tall*.05)));
 const font=(n:number,size:number)=>n+' '+size+'px system-ui, -apple-system, "Segoe UI", Arial, sans-serif',mid=h+k.tall*.54;c.textBaseline='middle';c.font=font(900,k.name);c.fillStyle='#ffce49';c.fillText('LOAD OUT',k.pad,mid);
 const left=k.pad*2+c.measureText('LOAD OUT').width,room=w-left-k.pad;let size=k.job;c.fillStyle='#fff';c.textAlign='right';do c.font=font(700,size);while(c.measureText(job).width>room&&--size>9);c.fillText(job,w-k.pad,mid,room);return out;
}
let open:HTMLDialogElement|null=null;
async function take(from:HTMLElement,job:string){
 if(open)return;const shot=shutter.photo();if(!shot)return;
 const box=open=document.createElement('dialog');box.className='shift-photo';box.setAttribute('aria-label','Your shift photo');
 box.innerHTML='<img alt="'+esc(job)+', finished"/><p role="status" aria-live="polite"></p><div><button type="button" data-do="share" hidden>Share</button><button type="button" data-do="save" disabled>Save</button><button type="button" data-do="back">Back</button></div>';
 const q=<E extends HTMLElement>(s:string)=>box.querySelector<E>(s)!,say=(t:string)=>{q('p').textContent=t;},img=q<HTMLImageElement>('img');let url='',file:File|null=null;
 // The job's own keys and drags stay out of it while the picture is up.
 for(const e of ['keydown','keyup','pointerdown','pointerup','click'] as const)box.addEventListener(e,ev=>ev.stopPropagation());
 box.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);box.remove();open=null;if(from.isConnected)from.focus({preventScroll:true});});
 q('[data-do=back]').onclick=()=>box.close();
 q('[data-do=save]').onclick=()=>{const a=document.createElement('a');a.href=url;a.download=photoName(job);box.append(a);a.click();a.remove();say('Saved to your downloads.');};
 q('[data-do=share]').onclick=()=>{void navigator.share({files:[file!],title:'LOAD OUT · '+job}).catch((e:unknown)=>{if((e as {name?:string}).name!=='AbortError')say('Sharing did not work here. Save it instead.');});};
 document.body.append(box);box.showModal();
 try{
  const blob=await shot.then(c=>new Promise<Blob|null>(r=>dress(c,job).toBlob(r,'image/jpeg',.92)));if(!blob)throw 0;if(!box.open)return;
  url=URL.createObjectURL(blob);img.src=url;file=new File([blob],photoName(job),{type:'image/jpeg'});q<HTMLButtonElement>('[data-do=save]').disabled=false;
  const can=!!navigator.canShare?.({files:[file]});q('[data-do=share]').hidden=!can;q(can?'[data-do=share]':'[data-do=save]').focus();
 }catch{say('The photo did not come out. Go back and try again.');}
}
if(typeof document!=='undefined')document.addEventListener?.('click',e=>{const b=(e.target as Element|null)?.closest?.<HTMLElement>('[data-shift-photo]');if(!b)return;e.preventDefault();e.stopPropagation();void take(b,b.dataset.shiftPhoto!);},true);
