import {jointAt,lengthAt,runEnd,runMiddle,type KitList,type ShiftPlan} from './truss-plan';
/** The drawing on the brief: the run from above and from the side. Made up for
 * the game from the shift's own numbers. It copies no real venue or drawing. */
const n=(v:number)=>v.toFixed(1);
export function drawingOf(s:ShiftPlan):string{
 const x0=s.x0-1.1,w=runEnd(s)-s.x0+2.2,k=340/w,X=(x:number)=>10+(x-x0)*k,mid=X(runMiddle(s)),y=54,h=Math.max(9,Math.min(22,.5*k));let o='';
 s.lengths.forEach((l,i)=>{const a=X(lengthAt(s,i)-l/2),b=X(lengthAt(s,i)+l/2),cells=l===3?4:2;o+='<rect x="'+n(a)+'" y="'+n(y-h/2)+'" width="'+n(b-a)+'" height="'+n(h)+'"/>';let p='';for(let c=0;c<cells;c++){const q=a+(b-a)*c/cells,r=a+(b-a)*(c+1)/cells;p+='M'+n(q)+' '+n(c%2?y-h/2:y+h/2)+'L'+n(r)+' '+n(c%2?y+h/2:y-h/2);}o+='<path class="thin" d="'+p+'"/>';});
 for(let j=0;j<s.lengths.length-1;j++)o+='<path class="joint" d="M'+n(X(jointAt(s,j)))+' '+n(y-h/2-4)+'v'+n(h+8)+'"/>';
 s.hoists.forEach((x,i)=>{o+='<path class="hoist" d="M'+n(X(x))+' '+n(y-h/2)+'V24"/><circle class="hoist" cx="'+n(X(x))+'" cy="17" r="8"/><text x="'+n(X(x))+'" y="20.5" class="h">'+(i+1)+'</text>';});
 s.lamps.forEach(l=>{const x=X(l.x);o+='<path class="lamp" d="M'+n(x)+' '+n(y+h/2+3)+'l5 9h-10z"/>';});
 return '<svg class="th-drawing" viewBox="0 0 360 96" role="img" aria-label="Drawing of the truss: count the lengths and the hoists"><rect class="sheet" x="1" y="1" width="358" height="94" rx="3"/>'+o+'<text x="'+n(mid)+'" y="90">UNDERSIDE AT '+s.trim.toFixed(1)+' m'+(s.lamps.length?' · △ LIGHT':'')+' · ○ HOIST</text></svg>';
}
const count=(k:number,one:string)=>k+' × '+one;
export const kitWords=(k:KitList)=>[count(k.long,'3 m'),...(k.short?[count(k.short,'1 m')]:[]),k.hoists+' hoists'].join(' · ');
