/** The lists of shifts to choose from. */
const LISTS='.bc-hub-grid,.ff-level-grid,.rr-job .rv-controls[data-kind=choose]';
/** Words that come out underneath their own card, in pixels. */
export function spill(card:HTMLElement):number{const range=document.createRange();range.selectNodeContents(card);let low=-Infinity;for(const r of range.getClientRects())if(r.width>0)low=Math.max(low,r.bottom);return low-card.getBoundingClientRect().bottom;}
/** When an iPhone is turned, Safari can keep the height a card had at the old width, and its last words then lie over the next card. Taken out and put back at once, such a list is measured afresh. A list that fits is left alone. */
export function fitCards(root:ParentNode=document):number{
 let mended=0;
 for(const list of root.querySelectorAll<HTMLElement>(LISTS)){
  if(!list.offsetWidth||![...list.querySelectorAll<HTMLElement>(':scope>button')].some(b=>spill(b)>0))continue;
  const at:[HTMLElement,number][]=[];for(let p:HTMLElement|null=list;p;p=p.parentElement)if(p.scrollTop)at.push([p,p.scrollTop]);
  const was=list.style.display;list.style.display='none';void list.offsetHeight;list.style.display=was;for(const [p,y] of at)p.scrollTop=y;mended++;
 }
 return mended;
}
/** Once for the whole game: looks after every turn of the phone, when the new size has been drawn. */
export function keepCardsFitting():void{let wait=0;window.addEventListener('resize',()=>{clearTimeout(wait);wait=window.setTimeout(()=>fitCards(),120);});}
