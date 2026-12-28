/** Someone walking or standing in a crowd makes room for the people working in
 * it: they pass round on the side they are already on, and never through. */
export type Standing={x:number;z:number};
export function stepAside(p:Standing&{yaw:number},others:readonly Standing[],room=.46):Standing{
 let {x,z}=p;const ax=Math.cos(p.yaw),az=-Math.sin(p.yaw);
 for(const o of others){const dx=x-o.x,dz=z-o.z;if(Math.abs(dx)>=room||Math.abs(dz)>=room)continue;
  const side=dx*ax+dz*az,along=dx*az*-1+dz*ax;if(side*side+along*along>=room*room)continue;
  const wide=Math.sqrt(Math.max(0,room*room-along*along)),move=(side<0?-wide:wide)-side;x+=ax*move;z+=az*move;}
 return {x,z};
}
