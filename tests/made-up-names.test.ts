import {readFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import ts from 'typescript';
import {describe,expect,it} from 'vitest';
import {JOBS_INDEX} from '../src/ops-index/jobs-index';
import {MEDIA_INDEX} from '../src/ops-index/media-index';
import {ROOM_PRESETS} from '../src/truss/room-blueprint';
import {THEATRE_NAME,THEATRE_TALE} from '../src/truss/theatre-name';

/** Rule 38: no real brands or venues in anything a player can read. These are
 * the ones already swapped for made-up names. Ids and file names stay in small
 * letters, so they never match. "Roller Express" is allowed: the owner says it
 * is a general name for roller skating places. Heras, Steeldeck and Transit are
 * allowed too, as ordinary site words: "We just call them that." */
const PLACES=/Borde Hill|Brockwell|Printworks|Press Halls?\b|Inkwells|Drumsheds|DRUMSHEDS|Ministry of Sound|Bagley|The Rocket\b|Holloway|King[’']s Cross|Edmonton|Future Myth|Ancient Mystics|KOKO|Koko|Camden|CAMDEN|London Eye|\bthe Eye\b|South Bank|SOUTH BANK|London Stadium|O2 Arena|Royal Albert|Horse Guards|Roundhouse|Latitude Festival|Shoreditch Design|Hampshire County/;
const PRODUCTS=/\bCDJ|(?<![-\w])1210\b|Layher|Terram|DeepSeek|Tangerine Dream|Truck Tetris|TRUCK TETRIS|Tetris With/;
const NAMES=new RegExp(PLACES.source+'|'+PRODUCTS.source);

/** Waiting for the owner, or not shown to players. Take a line out once it is settled. */
const HELD:Record<string,RegExp>={
 'game/dialogue.ts':/Truck Tetris/, // Jim's recorded words
 'game/voice-clips.ts':/Truck Tetris/, // Jim's recorded words
 'game/levels/career.ts':/Camden Carnival Club/, // made-up firm, generated file
 'ops-index/roadmap-index.ts':NAMES, // developer list, no longer in the game's menus
};
const SRC=join(process.cwd(),'src');
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(join(dir,f.name)):/\.(ts|json)$/.test(f.name)&&!/\.generated\./.test(f.name)?[join(dir,f.name)]:[]);

function wording(file:string):{line:number;text:string}[]{
 const source=readFileSync(file,'utf8');
 if(file.endsWith('.json'))return source.split('\n').map((text,i)=>({line:i+1,text}));
 if(!NAMES.test(source))return [];
 const out:{line:number;text:string}[]=[],tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
 const visit=(n:ts.Node)=>{
  if(ts.isStringLiteralLike(n)||ts.isTemplateHead(n)||ts.isTemplateMiddle(n)||ts.isTemplateTail(n))out.push({line:tree.getLineAndCharacterOfPosition(n.getStart()).line+1,text:n.text});
  ts.forEachChild(n,visit);
 };
 visit(tree);return out;
}

describe('made-up names stay made up',()=>{
 it('finds no replaced real name in any wording in the game',()=>{
  const found=files(SRC).flatMap(f=>{
   const name=relative(SRC,f).replaceAll('\\','/'),held=HELD[name];
   return wording(f).flatMap(({line,text})=>{
    const rest=held?text.replace(new RegExp(held.source,'g'),''):text,hit=rest.match(NAMES);
    return hit?[name+':'+line+' '+hit[0]]:[];
   });
  });
  expect(found).toEqual([]);
 });
 it('finds none in the finished Operations Manual or the room list',()=>{
  const rows=[...JOBS_INDEX,...MEDIA_INDEX].map(r=>[r.title,r.description,r.status,r.credits].join(' ')).filter(t=>!/Camden Carnival Club/.test(t));
  const rooms=ROOM_PRESETS.map(r=>r.label+' '+r.description);
  expect([...rows,...rooms].filter(t=>PLACES.test(t))).toEqual([]);
 });
 it('still knows a real name when it sees one, and lets the allowed words through',()=>{
  for(const real of ['KOKO','Camden Palace','Future Myth','Ancient Mystics','CDJ Case','London Eye NYE'])expect(NAMES.test(real)).toBe(true);
  for(const fine of ['Roller Express 1993/94','Heras Fence Panel','Steeldeck 8 × 4','Transit Panel Van'])expect(NAMES.test(fine)).toBe(false);
 });
 it('keeps the old theatre name in one place, with no real history',()=>{
  const uses=files(SRC).filter(f=>readFileSync(f,'utf8').includes(THEATRE_NAME)).map(f=>relative(SRC,f).replaceAll('\\','/'));
  expect(uses).toEqual(['truss/theatre-name.ts']);
  expect(ROOM_PRESETS.filter(r=>r.label.startsWith(THEATRE_NAME)).map(r=>r.id)).toEqual(['koko-inspired','koko-theatre-2025']);
  expect(THEATRE_TALE).not.toMatch(/\d|listed|architect/i);
 });
});
