import {existsSync,readFileSync} from 'node:fs';
import {expect,test} from 'vitest';
import {check,openGlb,pngTextures,repack} from '../scripts/shrink-pictures.mjs';
import {listAssets,assetUrl} from '../src/assets';
import {smallPicture} from '../src/assets/small-picture';
import {KIT_COMPONENT_THUMBNAILS} from '../src/truss/kit-bench';
import {FESTIVAL_THUMBNAILS} from '../src/festival/festival-kit';
import {TOURING_THUMBNAILS} from '../src/touring/touring-kit';

test('every picture has an up to date small copy and none is far too big',()=>{expect(check()).toEqual([]);});

test('the small copy is asked for by the same name, and icons stay PNG',()=>{
 expect(smallPicture('/x/assets/a/b.png?v=1')).toBe('/x/assets/a/b.webp?v=1');
 expect(smallPicture('https://game.test/assets/a/b-0.5.png')).toBe('https://game.test/assets/a/b-0.5.webp');
 for(const same of ['icons/icon-512.png?v=2','/assets/a/b.glb','/assets/a/b.svg','data:image/png;base64,assets'])expect(smallPicture(same)).toBe(same);
});

test('every picture the kit tables ask for is there, and its old name still is too',()=>{
 const urls=[...Object.values(KIT_COMPONENT_THUMBNAILS),...Object.values(FESTIVAL_THUMBNAILS),...Object.values(TOURING_THUMBNAILS)].map(u=>u.split('?')[0]);
 expect(urls.length).toBeGreaterThan(400);
 for(const url of new Set(urls)){expect(url).not.toMatch(/\.png$/);expect(existsSync('public'+url),url).toBe(true);if(url.endsWith('.webp'))expect(existsSync('public'+url.replace(/webp$/,'png')),url).toBe(true);}
 for(const a of listAssets().filter(a=>a.kind==='image'&&a.path?.startsWith('assets/'))){const url=assetUrl(a.id).split('?')[0];expect(url,a.id).not.toMatch(/\.png$/);expect(existsSync('public'+url),a.id).toBe(true);}
});

test('no code asks for a full-size original',()=>{
 for(const [file,text] of Object.entries(import.meta.glob<string>('../src/**/*.{ts,css}',{eager:true,query:'?raw',import:'default'}))){
  if(/generated|src\/assets\//.test(file))continue;
  for(const line of text.split('\n'))if(/assets\/[^'"`\s]*(?:\.png|\/['"`]\+[\w.[\]]+\+['"`]\.png|\$\{[\w.]+\}\.png)/.test(line))expect(line.includes('smallPicture('),file+': '+line.trim().slice(0,160)).toBe(true);
 }
});

test('swapping a texture leaves the shape of a model exactly as it was',()=>{
 const g=openGlb(readFileSync('tests/fixtures/png-texture.glb')),[t]=pngTextures(g);expect(t).toBeTruthy();
 const small=Buffer.from('a smaller picture'),out=openGlb(repack(g,new Map([[t.i,small]])));
 const view=(m:ReturnType<typeof openGlb>,i:number)=>{const v=m.json.bufferViews[i];return m.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
 const image=out.json.images[t.i].bufferView;expect(view(out,image).equals(small)).toBe(true);expect(out.json.images[t.i].mimeType).toBe('image/webp');
 g.json.bufferViews.forEach((_:unknown,i:number)=>{if(i!==image)expect(view(out,i).equals(view(g,i)),'view '+i).toBe(true);expect((out.json.bufferViews[i].byteOffset??0)%4).toBe(0);});
 for(const k of ['nodes','meshes','accessors','materials','animations','skins'])expect(out.json[k]).toEqual(g.json[k]);
 expect(out.json.extensionsRequired).toContain('EXT_texture_webp');
});
