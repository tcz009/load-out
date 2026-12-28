import { readFileSync } from 'node:fs';
import { JIM_V3_FILENAME } from '../src/render/jim-v3';

export const jimV3Glb = readFileSync(new URL(`../public/assets/models/gaffer/${JIM_V3_FILENAME}`, import.meta.url));

/** The shipped rig, clips and morphs; only its pictures are left out, as Node cannot decode them. */
export function jimV3WithoutPictures(b: Buffer = jimV3Glb): ArrayBuffer {
  const n = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + n).toString());
  delete g.images; delete g.textures; delete g.samplers;
  for (const m of g.materials) {
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    delete m.pbrMetallicRoughness?.baseColorTexture; delete m.pbrMetallicRoughness?.metallicRoughnessTexture;
  }
  let json = Buffer.from(JSON.stringify(g));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const rest = b.subarray(20 + n);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + json.length + rest.length, 8);
  head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return new Uint8Array(Buffer.concat([head, json, rest])).buffer as ArrayBuffer;
}
