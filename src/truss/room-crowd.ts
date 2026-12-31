/** The simple standing guests of a finished room: a rounded body from the floor up with a head on top, 1.54 to 1.92 m tall. */
export const ROOM_GUEST={radius:.17,body:.895,bodyY:.6175,head:.13,headY:1.32} as const;
/** How much bigger than that model one guest is drawn. `varied`: rooms where they differ in height. */
export const roomGuestSize=(ix:number,iz:number,varied:boolean)=>1.18*(varied?.90+((ix*17+iz*11)%12)*.02:1);
