/** Folding linkage of one pit section, in its own side view. Two rigid rear
 * braces pivot on the ground plate while the foot of the leaf slides in its
 * track. t is 0 flat and 1 upright; metres. */
export const FOLD={base:{y:.065,z:-.49},reach:.905,depth:.035,length:Math.hypot(.905,.455)} as const;
export function foldLinkage(t:number){
 const a=Math.max(0,Math.min(1,t))*Math.PI/2,rise=FOLD.reach*Math.sin(a)+FOLD.depth*Math.cos(a),run=Math.sqrt(FOLD.length**2-rise*rise);
 return {angle:a,rise,run,hinge:FOLD.base.z+run-FOLD.reach*Math.cos(a)+FOLD.depth*Math.sin(a),brace:Math.hypot(rise,run)};
}
