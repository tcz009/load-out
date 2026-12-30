type Glb = { json: any; bin: Buffer; rest: Buffer };
export const ROOT: string;
export function originals(): string[];
export function models(): string[];
export function webpSize(b: Buffer): [number, number] | null;
export function openGlb(d: Buffer): Glb;
export function pngTextures(g: Glb): Array<{ i: number; bytes: Buffer }>;
export function repack(g: Glb, swaps: Map<number, Buffer>): Buffer;
export function check(): string[];
