import {describe,expect,it} from 'vitest';
import {designToLevel,ledWallStarterDesign,starterDesign} from '../src/truss/studio';
import {ConstructionEngine,computeHint} from '../src/truss/engine';

/** What a player does in Build it: follow the ghosts, one legal piece at a time. */
const build=(design:ReturnType<typeof ledWallStarterDesign>)=>{
 const level=designToLevel(design),engine=new ConstructionEngine({grid:level.grid,target:level.pieces});
 for(let n=0;n<level.pieces.length*2;n++){
  const hint=computeHint(engine,level.pieces);if(hint.kind!=='place')return {placed:engine.pieces.length,of:level.pieces.length,end:hint.message};
  const put=engine.place(hint.piece);if(!put.ok)return {placed:engine.pieces.length,of:level.pieces.length,end:'refused '+JSON.stringify([hint.piece,put]).slice(0,300)};
 }
 return {placed:engine.pieces.length,of:level.pieces.length,end:'too many steps'};
};
describe('a Blueprint design as a build job',()=>{
 for(const [name,design] of [['LED wall',ledWallStarterDesign()],['starter goalpost',starterDesign([],1)]] as const)
  it(`${name} can be built to the last piece`,()=>{const r=build(design);expect(r).toMatchObject({placed:r.of,end:'Nothing left to place — this rig is complete.'});});
});
