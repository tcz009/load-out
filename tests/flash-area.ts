/** How much of a picture flashes too often, all of it added up, second by second.
 *
 * The guideline is about area: flashes count together when they fill about a quarter of a ten degree field of view, which on a phone held at 30 cm is roughly 5% of the screen. A firework spark crossing one spot is nowhere near it. So every spot that goes over three flashes in the same second is added up, wherever it is, and together they stay under AREA. The same goes for strong red. */
export const AREA=.02,/** three flashes, there and back */MOST=6,STEP=.1;
const lin=Array.from({length:256},(_,v)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
/** `film` is red, green, blue, spot by spot and picture by picture. Gives the worst second's share of the picture, 0 to 1. */
export function flashArea(film:Uint8Array,spots:number,fps=60){
 const n=film.length/3/spots,over=new Uint32Array(n),overRed=new Uint32Array(n);
 for(let c=0;c<spots;c++){const at=new Uint8Array(n),red=new Uint8Array(n);let low=0,high=0,way=0,was=false;
  for(let i=0;i<n;i++){const k=(i*spots+c)*3,r=lin[film[k]],g=lin[film[k+1]],b=lin[film[k+2]],x=.2126*r+.7152*g+.0722*b;if(!i)low=high=x;low=Math.min(low,x);high=Math.max(high,x);
   /* a tenth of full white, and the darker side below .8 */if(way<=0&&x-low>=STEP&&low<.8){way=1;at[i]=1;high=x;}else if(way>=0&&high-x>=STEP&&x<.8){way=-1;at[i]=1;low=x;}if(way>0)low=x;if(way<0)high=x;
   const q=r+g+b>.06&&r/(r+g+b)>=.8;if(i&&q!==was)red[i]=1;was=q;}
  for(const [a,into] of [[at,over],[red,overRed]] as const){let z=0;for(let i=0;i<n;i++){z+=a[i]-(i>=fps?a[i-fps]:0);if(z>MOST)into[i]++;}}}
 return {light:Math.max(...over)/spots,red:Math.max(...overRed)/spots};
}
