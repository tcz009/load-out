/** The two trucks of The Get-In Road at their real size: `wide` is over the mirrors, metres. A real 7.5 tonne body is about 2.5 m wide. */
export const TRUCKS={
 /** The crane truck stands with its bed to the stack of mats and its cab at the far end, so no mat is swung over the cab. */
 parked:{model:'FB75',wide:2.98,x:-3.55,z:-3.05,yaw:Math.PI},
 /** Drives up the new road, which is 3.2 m wide, and stops under the gate. */
 arriving:{model:'BX75',wide:2.98,x:.7,from:8.7,to:-5.65},
} as const;
/** The crane on the bed of the parked truck: its foot, how high the elbow and the tip go, and how high a mat is swung. */
export const CRANE={x:-3.4,z:-2.6,top:2,elbow:4.1,tip:3.5,swing:1.7} as const;
/** The top of the truck goes under this bar with room to spare. */
export const GATE={road:4.95,walkway:2.5} as const;
