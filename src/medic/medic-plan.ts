import type {PedestrianPoint,PedestrianSolid} from '../render/pedestrian-nav';
/** Somebody's gone dizzy: one short call for Nia, the medic, in front of a festival stage.
 * Everything that stands somewhere, every distance and every time is in this one file. The crowd looks along +z at the stage.
 *
 * KNOWN (Tommy, 1 January 2027): you play the medic, somebody is dizzy at the front, walk through the crowd, sit them down,
 * give them water, and later they are back dancing and give you a wave. */
export const GUESSES:readonly string[]=[
 'Does a medic go out into the crowd on their own, or always in twos?',
 'Is somebody who feels faint walked out through the crowd, or lifted over the pit barrier to the crew in the pit?',
 'Is there a quiet spot with a rug by the crowd, or is everybody taken straight to the first aid tent?',
 'Is the drinking water for the crowd on a table like this one, and who keeps it filled?',
];
/** Half of a front-of-stage barrier and the plate its people stand on is left to the picture; nobody gets nearer than this line. */
export const FRONT={z:0,x0:-12.65,x1:12.65,half:.12} as const;
export const STAGE={z0:3.4,z1:10.4,x0:-7,x1:7,h:1.5} as const;
/** The live crowd. Left of it is open grass with the tree; right of it the sound delay tower closes it off. */
export const CROWD={x0:-5.6,x1:6.2,z0:-12.2,z1:-1.15,gap:1.22} as const;
/** Where the site stops: fence lines the player meets. */
export const SITE={x0:-14,x1:8.6,z0:-20,z1:0} as const;
export const TENT={x:-10.4,z:-16.4,hx:3.1,hz:3.15} as const;
export const TREE={x:-12.1,z:-6.4,r:.34} as const;
export const TABLE={x:-9.2,z:-9.6,hx:.36,hz:.8,h:.74} as const;
/** Two boards on legs: where the rug is, and where the water is. */
export const BOARDS=[{x:-11.5,z:-4.1,yaw:1.9},{x:-9.75,z:-10.75,yaw:Math.PI/2}] as const;
/** The delay tower on the right. */
export const TOWER={x:7.7,z:-7.6,hx:.95,hz:.95} as const;
/** Nia comes out from the first aid tent. */
export const START={x:-4.6,z:-15.4,heading:.42} as const;
export const DIZZY={x:2.1,z:-.72,yaw:.0} as const;
export const FRIEND={x:3.02,z:-.86,yaw:Math.PI} as const;
/** Where they sit: boots here, facing this way, bottom on the rug behind them. */
export const SEAT={x:-9.55,z:-6.1,yaw:Math.PI*.5,/** boots to bottom */back:.5,rug:{x:-10.15,z:-6.1,hx:1.05,hz:1.15}} as const;
/** Side by side: middle of the two of them to each. */
export const PAIR={half:.29,grow:.3,keep:.84} as const;
export const PACE={nia:1.75,/** rad/s, under 240 degrees a second */turn:3.5,lead:1.05,leadTurn:1.5,guest:1.35,friend:1.5} as const;
export const REACH={hello:1.25,seat:1.5,table:1.15,hand:1.45} as const;
/** Seconds. */
export const TIME={arm:.55,lower:1.9,rise:.7,grab:1.25,offer:1.5,drink:4.4,/** from her hello to walking off, so she has finished saying it */hello:4.1,/** the bottle waits for the picture to come round */ready:1.1,fade:2.6,wave:1.9,last:2.6} as const;
/** Radius of a bottle of water, and how tall it is, metres. */
export const BOTTLE={r:.036,h:.225} as const;
/** Later on, back in the crowd, a few steps from each other with the lit stage behind them, and where that is seen from. */
export const LATER={nia:{x:.1,z:-8.6},dizzy:{x:-1.1,z:-6.75},friend:{x:-1.85,z:-5.8},eye:{x:-.5,y:1.8,z:-12}} as const;
/** Everything that stands still. Made from the same numbers the picture is made from. */
export function grounds():PedestrianSolid[]{
 const wall=(id:string,x:number,z:number,halfX:number,halfZ:number):PedestrianSolid=>({id,x,z,halfX,halfZ,yaw:0});
 const {x0,x1,z0}=SITE;
 return [wall('barrier',(x0+x1)/2,FRONT.z+FRONT.half,(x1-x0)/2+1,FRONT.half),wall('fence-left',x0-.1,z0/2,.1,-z0/2+.3),wall('fence-right',x1+.1,z0/2,.1,-z0/2+.3),wall('fence-back',(x0+x1)/2,z0-.1,(x1-x0)/2+.3,.1),
  wall('tent',TENT.x,TENT.z,TENT.hx,TENT.hz),wall('tree',TREE.x,TREE.z,TREE.r,TREE.r),wall('table',TABLE.x,TABLE.z,TABLE.hx,TABLE.hz),...BOARDS.map((b,i)=>wall('board-'+i,b.x,b.z,.16,.5)),wall('tower',TOWER.x,TOWER.z,TOWER.hx,TOWER.hz)];
}
export const hash=(n:number)=>{const a=Math.sin(n*127.1+31.7)*43758.5453;return a-Math.floor(a);};
/** Where the crowd stands, leaving room round the two friends and off every solid. */
export function crowdHomes():PedestrianPoint[]{
 const out:PedestrianPoint[]=[],rows=Math.floor((CROWD.z1-CROWD.z0)/CROWD.gap),cols=Math.floor((CROWD.x1-CROWD.x0)/CROWD.gap);
 for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){const n=r*31+c*7;if(hash(n+.5)>.86-.018*r)continue;
  const p={x:CROWD.x0+c*CROWD.gap+(r%2?.5:0)+(hash(n)-.5)*.46,z:CROWD.z1-r*CROWD.gap+(hash(n+9)-.5)*.42};
  if(Math.hypot(p.x-DIZZY.x,p.z-DIZZY.z)<1.5||Math.hypot(p.x-FRIEND.x,p.z-FRIEND.z)<1.05)continue;
  if(Math.hypot(p.x-TOWER.x,p.z-TOWER.z)<1.9||p.x>CROWD.x1+.4)continue;out.push(p);}
 return out;
}
