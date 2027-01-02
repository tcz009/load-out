/** A name on the plan: its middle and its size, in pixels. */
export interface PlanName{x:number;y:number;w:number;h:number}
/** Names on a plan that would lie over one another step aside, each by half, the shorter way. The same places always give the same answer, so nothing trembles. */
export function apart(names:readonly PlanName[],wide:number,high:number,gap=2):PlanName[]{
 const out=names.map(n=>({...n}));
 for(let turn=0;turn<40;turn++){let moved=false;
  for(let i=0;i<out.length;i++)for(let k=i+1;k<out.length;k++){const a=out[i],b=out[k],x=(a.w+b.w)/2+gap-Math.abs(a.x-b.x),y=(a.h+b.h)/2+gap-Math.abs(a.y-b.y);if(x<=.01||y<=.01)continue;moved=true;
   if(x<y){const s=(a.x<=b.x?-1:1)*x/2;a.x+=s;b.x-=s;}else{const s=(a.y<=b.y?-1:1)*y/2;a.y+=s;b.y-=s;}}
  for(const n of out){if(n.w<wide)n.x=Math.min(wide-n.w/2,Math.max(n.w/2,n.x));if(n.h<high)n.y=Math.min(high-n.h/2,Math.max(n.h/2,n.y));}
  if(!moved)break;}
 return out;
}
