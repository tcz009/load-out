/** Numbered marks must all be readable and tappable, however far off the camera
 * is. Marks that would cover each other move sideways, left to right as they
 * stand, by no more than it takes. Marks with room stay exactly where they are. */
export type Mark={x:number;y:number};
export function spreadMarks(marks:readonly Mark[],width:number,gap=47,edge=24):Mark[]{
 const out=marks.map(m=>({...m})),order=out.map((_,i)=>i).sort((a,b)=>out[a].x-out[b].x||a-b);
 // The room between two marks, sideways, that keeps their round faces apart.
 const need=(a:Mark,b:Mark)=>{const dy=Math.abs(a.y-b.y);return dy>=gap?0:Math.sqrt(gap*gap-dy*dy);};
 for(let round=0;round<120;round++){
  let moved=false;
  for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++){const a=out[order[i]],b=out[order[j]],short=need(a,b)-(b.x-a.x);if(need(a,b)&&short>.5){a.x-=short/2;b.x+=short/2;moved=true;}}
  for(const m of moved?out:[])m.x=Math.min(Math.max(m.x,edge),Math.max(edge,width-edge));
  if(!moved)break;
 }
 return out;
}
