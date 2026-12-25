import {describe,it,expect} from 'vitest';
import {gameDrawingPack,paperRuns,GAME_PLAN_NOTICE} from '../src/truss/blueprint-paper';
import {createDesign,exportDesignJson,importDesignJson,duplicateDesign,starterDesign} from '../src/truss/studio';
import {basisFor} from '../src/truss/components';
import type {PlacedPiece} from '../src/truss/types';
const axis=[0,1,2,3,4,5].find(i=>basisFor('axis',i).ex.join(',')==='1,0,0')!;
const p=(id:string,x:number,y:number,z:number):PlacedPiece=>({componentId:id,anchor:[x,y,z],orientation:axis});
describe('Blueprint game paper pack',()=>{
 it('groups only adjoining collinear horizontal virtual pieces at the same height and family',()=>{
  const parts=[p('box-2',0,4,5),p('box-1',4,4,5),p('box-2',8,4,5),p('box-2',0,6,5),p('ladder-2',0,4,5)];
  const runs=paperRuns(parts);expect(runs).toHaveLength(4);expect(runs.flatMap(r=>r.pieces)).toHaveLength(5);expect(runs.find(r=>r.pieces.length===2)?.counts.reduce((n,c)=>n+c.quantity,0)).toBe(2);
 });
 it('exports all sheets with game-only warning, escaped notes and exact visible layer counts',()=>{
  const d=createDesign({name:'<script>alert(1)</script>',pieces:[p('box-2',1,4,2),p('box-1',5,4,2),p('ladder-2',1,4,6)]});
  const pack=gameDrawingPack(d,'box','my <crew> & notes');expect(pack.sheets).toHaveLength(4);expect(pack.sheets.every(s=>s.includes(GAME_PLAN_NOTICE))).toBe(true);expect(pack.sheets[0]).toContain('2 virtual pieces shown / 3 placed');expect(pack.sheets[1]).toContain('R01');expect(pack.sheets[2]).not.toContain('ladder');expect(pack.html).toContain('my &lt;crew&gt; &amp; notes');expect(pack.html).not.toContain('<script>');expect(pack.html).toContain('Print / Save as PDF');
 });
 it('preserves optional notes when importing and duplicating designs',()=>{
  const d=starterDesign();d.drawingNotes='Virtual crew notes';const r=importDesignJson(exportDesignJson(d));expect(r.ok&&r.value.drawingNotes).toBe(d.drawingNotes);expect(duplicateDesign([d],d.id).some(x=>x.id!==d.id&&x.drawingNotes===d.drawingNotes)).toBe(true);const legacy=starterDesign();expect(importDesignJson(exportDesignJson(legacy)).ok).toBe(true);
 });
 it('paginates many isolated game runs instead of clipping or dropping them',()=>{
  const parts=Array.from({length:70},(_,i)=>p('box-1',1+(i%7)*4,2,1+Math.floor(i/7)*3));const d=createDesign({pieces:parts,grid:{width:48,depth:48,height:16}});const pack=gameDrawingPack(d);expect(paperRuns(parts)).toHaveLength(70);expect(pack.sheets.length).toBeGreaterThan(5);expect(pack.html).toContain('R70');expect(pack.sheets.every(s=>s.includes(GAME_PLAN_NOTICE))).toBe(true);
 });
});
