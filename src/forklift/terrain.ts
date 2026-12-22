/** Fictional driving modifiers for LOAD OUT. Not real machine operating limits. */
export type TerrainCourse='field'|'mud-lane'|'trackway'|'gravel';
export type Surface='paved'|'grass'|'mud'|'trackway'|'gravel';
export type SurfaceBand={surface:Surface;x0:number;x1:number;z0:number;z1:number};
export const TERRAIN_BANDS:Record<TerrainCourse,readonly SurfaceBand[]>={
 field:[{surface:'gravel',x0:-1.4,x1:2.2,z0:-9,z1:10}],
 'mud-lane':[{surface:'mud',x0:-3.7,x1:2.6,z0:-9,z1:10},{surface:'trackway',x0:-3.7,x1:2.6,z0:-4.4,z1:-1.5}],
 trackway:[{surface:'mud',x0:-4.2,x1:3,z0:-9,z1:10},{surface:'trackway',x0:-4.2,x1:3,z0:1.3,z1:4.3}],
 gravel:[{surface:'gravel',x0:-4.7,x1:3.1,z0:-9,z1:10},{surface:'mud',x0:-2.3,x1:1.3,z0:-2.6,z1:2.7},{surface:'trackway',x0:-4.7,x1:3.1,z0:-7.7,z1:-5.0}],
};
export function surfaceAt(course:TerrainCourse|undefined,x:number,z:number):Surface{
 if(!course)return 'paved';let surface:Surface='grass';for(const b of TERRAIN_BANDS[course])if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1)surface=b.surface;return surface;
}
export function surfaceGrip(surface:Surface,loaded:boolean){if(surface==='mud')return {speed:loaded?.45:.56,accel:.55,steer:.72};if(surface==='grass')return {speed:loaded?.73:.83,accel:.81,steer:.94};if(surface==='gravel')return {speed:.91,accel:.93,steer:.96};return {speed:1,accel:1,steer:1};}
export const SURFACE_LABEL:Record<Surface,string>={paved:'HARDSTANDING',grass:'GRASS',mud:'MUD · LOW GRIP',trackway:'TRACKWAY · FIRM',gravel:'GRAVEL'};
