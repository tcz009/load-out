import * as T from 'three';
/** Where the pointer's label goes on the screen: above the thing or beside it,
 * never over the player and never over what they are being sent to. A second,
 * quieter label gives way to the first and goes to the edge of the screen. */
export type Box={x0:number;y0:number;x1:number;y1:number};
/** Something in the world the label has to know about: its middle on the floor, half its width, and its top. */
export type Outline={x:number;z:number;half:number;top:number};
/** A person on foot, hard hat and all. */
export const PERSON={half:.38,top:1.95} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const boxOver=(a:Box,b:Box)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
/** What it covers on the screen, null when any of it is behind the camera. */
export function boxOf(o:Outline,camera:T.PerspectiveCamera,w:number,h:number):Box|null{
 const q=new T.Vector3(),b={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
 for(const x of [-o.half,o.half])for(const z of [-o.half,o.half])for(const y of [0,o.top]){q.set(o.x+x,y,o.z+z).applyMatrix4(camera.matrixWorldInverse);if(q.z>-.1)return null;q.applyMatrix4(camera.projectionMatrix);const sx=(q.x*.5+.5)*w,sy=(-q.y*.5+.5)*h;b.x0=Math.min(b.x0,sx);b.x1=Math.max(b.x1,sx);b.y0=Math.min(b.y0,sy);b.y1=Math.max(b.y1,sy);}
 return b;
}
export type Label={/** half its size */hx:number;hy:number;/** where its middle may be */area:Box;/** what it points at, on the screen: the thing, or a corner on the way there */at:Box;/** that is out of the picture: it waits at the edge, here, pointing this way */edge:{x:number;y:number;turn:number}|null;/** never on top of these */clear:readonly Box[];/** the second pointer: off to the edge as soon as there is no room */quiet?:boolean;/** the place it had last time; it stays while that is free, so that it does not hop about */was?:number};
const GAP=5;
export function placeLabel(l:Label):{x:number;y:number;turn:number;place:number}{
 const {hx,hy,area,at,edge,clear}=l,cx=(at.x0+at.x1)/2,cy=(at.y0+at.y1)/2,spots:{x:number;y:number}[]=[],add=(x:number,y:number)=>spots.push({x:clamp(x,area.x0,area.x1),y:clamp(y,area.y0,area.y1)}),up=at.y0-hy-GAP;
 if(edge)add(edge.x,edge.y);else{add(cx,up);add(at.x1+hx+GAP,cy);add(at.x0-hx-GAP,cy);}
 const y=edge?edge.y:up,x=edge?edge.x:cx,near=(a:number,b:number)=>Math.abs(a-x)-Math.abs(b-x);
 if(l.quiet){const sides=[area.x0,area.x1].sort(near),step=2*hy+GAP;for(const s of sides)for(let i=0;i<14;i++)add(s,(edge?y:cy)+(i%2?-1:1)*Math.ceil(i/2)*step);}
 else for(const b of clear){for(const s of [b.x0-hx-GAP,b.x1+hx+GAP].sort(near))add(s,y);add(x,b.y0-hy-GAP);add(x,b.y1+hy+GAP);}
 const over=(p:{x:number;y:number})=>clear.reduce((n,b)=>n+boxOver({x0:p.x-hx,x1:p.x+hx,y0:p.y-hy,y1:p.y+hy},b),0);
 let best=0,least=Infinity;const kept=l.was!==undefined&&l.was<spots.length&&over(spots[l.was])===0;if(kept)best=l.was!;else for(let i=0;i<spots.length&&least>0;i++){const n=over(spots[i]);if(n<least-1e-6){least=n;best=i;}}
 const p=spots[best];return {...p,place:best,turn:edge?edge.turn:Math.atan2(cy-p.y,cx-p.x)*180/Math.PI};
}
