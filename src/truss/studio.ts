import {FESTIVAL_SITE_GRID,FESTIVAL_SITE_TAG} from '../festival/entrance-kit';
/**
 * Blueprint Studio — the reusable structure editor data model.
 *
 * A design is a versioned JSON document (same piece schema as a level target)
 * stored under its own localStorage key. Designs can be exported, imported,
 * validated and converted into playable Build It challenges.
 */
import { roomPreset, roomPlacementError, historicalPrintworks, isDrumsheds } from './room-blueprint';
import { findOrientationForDirs, getComponent, orientationCount, requireComponent } from './components';
import { equipmentSummary, dimensionsOf } from './drawings';
import { LEVELS } from './levels';
import { studioChallengeLevel, countStock, type MissingPlan } from './modes';
import { normalizedPieces, validateStructure } from './placement';
import { orderTargetPieces } from './engine';
import { TRUSS_STUDIO_KEY, defaultStorage, type StorageLike } from './progress';
import { checkHanging, copyFlown, parseFlown, type Flown } from './flown-bar';
import type { GridSize, LevelDef, PlacedPiece, StageTheme, Vec3 } from './types';
import { LEVEL_VERSION, SCHEMA_LEVEL } from './types';

export const DESIGN_SCHEMA = 'loadout.truss.design' as const;
export const DESIGN_VERSION = 1 as const;
export const STUDIO_MAX_PIECES = 220;
export const STUDIO_MAX_FILE_CHARS = 500_000;

export interface DesignDef {
  schema: typeof DESIGN_SCHEMA;
  version: typeof DESIGN_VERSION;
  id: string;
  name: string;
  description: string;
  theme: StageTheme;
  grid: GridSize;
  pieces: PlacedPiece[];
  createdAt: number;
  updatedAt: number;
  tags: string[];
  /** Optional player-authored game drawing notes. */
  drawingNotes?: string;
  /** Optional total stock for a received delivery; parts used are deducted on load. */
  deliveryStock?: Record<string,number>;
  /** A bar that hangs from motors instead of standing on a base. */
  flown?: Flown;
}

export const DEFAULT_STUDIO_GRID: GridSize = { width: 30, depth: 24, height: 16 };
export const STUDIO_GRID_LIMITS = { minW: 10, maxW: 48, minD: 10, maxD: 48, minH: 8, maxH: 28 };

const THEMES: StageTheme[] = ['warehouse', 'festival', 'expo', 'arena', 'night', 'outdoor'];

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'design';
}

export function nextDesignId(existing: Array<Pick<DesignDef, 'id'>>): string {
  const used = new Set(existing.map((d) => d.id));
  let n = 1;
  while (used.has(`design-${n}`)) n += 1;
  return `design-${n}`;
}

export function createDesign(init: Partial<DesignDef> & { existingIds?: string[]; now?: number } = {}): DesignDef {
  const now = init.now ?? Date.now();
  const existing = (init.existingIds ?? []).map((id) => ({ id }));
  const id = init.id ?? nextDesignId(existing);
  const grid = init.grid ?? { ...DEFAULT_STUDIO_GRID };
  return {
    schema: DESIGN_SCHEMA,
    version: DESIGN_VERSION,
    id,
    name: init.name ?? 'Untitled rig',
    description: init.description ?? '',
    theme: init.theme ?? 'warehouse',
    grid: { width: grid.width, depth: grid.depth, height: grid.height },
    pieces: init.pieces ? normalizedPieces(init.pieces) : [],
    createdAt: init.createdAt ?? now,
    updatedAt: init.updatedAt ?? now,
    tags: init.tags ?? [],
    ...(typeof init.drawingNotes==='string'&&init.drawingNotes?{drawingNotes:init.drawingNotes.slice(0,1200)}:{}),
    ...(init.deliveryStock?{deliveryStock:{...init.deliveryStock}}:{}),
    ...(init.flown?{flown:copyFlown(init.flown)}:{}),
  };
}

function validGrid(grid: unknown, tags?: readonly string[]): grid is GridSize {
  if (typeof grid !== 'object' || grid === null) return false;
  const g = grid as Record<string, unknown>;
  if(tags?.includes(FESTIVAL_SITE_TAG))return g.width===FESTIVAL_SITE_GRID.width&&g.depth===FESTIVAL_SITE_GRID.depth&&g.height===FESTIVAL_SITE_GRID.height;
  const room=roomPreset(tags);
  if((historicalPrintworks(room)||isDrumsheds(room))&&room)return g.width===room.grid.width&&g.depth===room.grid.depth&&g.height===room.grid.height;
  return (
    typeof g.width === 'number' &&
    typeof g.depth === 'number' &&
    typeof g.height === 'number' &&
    Number.isInteger(g.width) &&
    Number.isInteger(g.depth) &&
    Number.isInteger(g.height) &&
    g.width >= STUDIO_GRID_LIMITS.minW &&
    g.width <= STUDIO_GRID_LIMITS.maxW &&
    g.depth >= STUDIO_GRID_LIMITS.minD &&
    g.depth <= STUDIO_GRID_LIMITS.maxD &&
    g.height >= STUDIO_GRID_LIMITS.minH &&
    g.height <= STUDIO_GRID_LIMITS.maxH
  );
}

/** Validate a parsed piece list; returns normalised pieces and human errors. */
export function validatePieceArray(raw: unknown, maxAnchor=200): { pieces: PlacedPiece[]; errors: string[] } {
  const errors: string[] = [];
  const pieces: PlacedPiece[] = [];
  if (!Array.isArray(raw)) return { pieces, errors: ['"pieces" must be an array.'] };
  if (raw.length > STUDIO_MAX_PIECES) errors.push(`Too many pieces (${raw.length}); the limit is ${STUDIO_MAX_PIECES}.`);
  raw.slice(0, STUDIO_MAX_PIECES).forEach((entry, i) => {
    const label = `Piece ${i + 1}`;
    if (typeof entry !== 'object' || entry === null) {
      errors.push(`${label}: must be an object { componentId, anchor, orientation }.`);
      return;
    }
    const p = entry as Record<string, unknown>;
    if (typeof p.componentId !== 'string') {
      errors.push(`${label}: "componentId" must be a string.`);
      return;
    }
    const comp = getComponent(p.componentId);
    if (!comp) {
      errors.push(`${label}: unknown component "${p.componentId}".`);
      return;
    }
    if (!Array.isArray(p.anchor) || p.anchor.length !== 3 || !p.anchor.every((n) => typeof n === 'number' && Number.isInteger(n))) {
      errors.push(`${label} (${comp.name}): "anchor" must be three integers on the 0.5 m grid.`);
      return;
    }
    const anchor = p.anchor as [number, number, number];
    if (anchor.some((n) => Math.abs(n) > maxAnchor)) {
      errors.push(`${label} (${comp.name}): anchor is outside the usable range.`);
      return;
    }
    if (typeof p.orientation !== 'number' || !Number.isInteger(p.orientation)) {
      errors.push(`${label} (${comp.name}): "orientation" must be an integer.`);
      return;
    }
    const max = orientationCount(comp.orientationMode);
    if (p.orientation < 0 || p.orientation >= max) {
      errors.push(`${label} (${comp.name}): orientation ${p.orientation} is out of range (0–${max - 1}).`);
      return;
    }
    pieces.push({ componentId: comp.id, anchor: [...anchor] as [number, number, number], orientation: p.orientation });
  });
  return { pieces, errors };
}

export interface DesignValidation {
  ok: boolean;
  errors: string[];
  warnings: string[];
  pieceCount: number;
  canPlay: boolean;
  summary: {
    widthM: number;
    depthM: number;
    heightM: number;
    weightKg: number;
    lights: number;
    leds: number;
    stock: Record<string, number>;
  };
}

/**
 * Validate a Studio design: schema, grid, catalogue lookups, bounds, overlap,
 * socket compatibility, grounding, stability and build order.
 */
export function validateDesign(design: DesignDef): DesignValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const site=design.tags.includes(FESTIVAL_SITE_TAG);
  const name = typeof design.name === 'string' ? design.name.trim() : '';
  if (!name) errors.push('Give the design a name.');
  if (name.length > 60) errors.push('Keep the design name under 60 characters.');
  if (design.schema !== DESIGN_SCHEMA || design.version !== DESIGN_VERSION) errors.push('Unrecognised design schema or version.');
  if (!validGrid(design.grid,design.tags)) errors.push('The grid size is out of range (width/depth 10–48 cells, height 8–28 cells).');
  const { pieces, errors: pieceErrors } = validatePieceArray(design.pieces,historicalPrintworks(roomPreset(design.tags))?236:200);
  errors.push(...pieceErrors);
  if(design.deliveryStock&&parseDeliveryStock(design.deliveryStock,pieces)===null)errors.push('This design exceeds its delivered stock.');
  const grid = validGrid(design.grid,design.tags) ? design.grid : DEFAULT_STUDIO_GRID;
  if (design.flown && pieces.length > 0 && pieceErrors.length === 0) {
    errors.push(...(site||roomPreset(design.tags)?['A hanging bar is a drawing of its own, not part of a room or site plan.']:checkHanging({pieces,grid,flown:design.flown})));
  } else if (pieces.length > 0 && pieceErrors.length === 0) {
    const room=roomPreset(design.tags);
    const structural=room||site?pieces.filter(p=>!getComponent(p.componentId)?.cosmetic):pieces;
    if(room)for(let i=0;i<pieces.length;i++){
      const error=roomPlacementError(pieces[i],pieces.filter((_,j)=>j!==i),grid,room);
      if(error&&!errors.includes(error))errors.push(error);
    }
    // A site drawing of independent scenery needs no imaginary structural mast.
    const structure = site&&structural.length===0?undefined:validateStructure(structural, grid);
    for (const issue of structure?.issues??[]) {
      if (issue.severity === 'error') errors.push(issue.message);
    }
    const ordered = orderTargetPieces(site?pieces:structural, grid);
    if (!ordered.ok) {
      errors.push('Some pieces cannot be assembled in a legal order — check that every part reaches a grounded support.');
    }
    if (structure&&!structure.report.ok) warnings.push('Stability warning.');
  } else if (pieces.length === 0) {
    errors.push(site?'Add festival kit to the game drawing.':roomPreset(design.tags)?'Add room kit to the plan.':'Add at least a base plate and a truss before playing.');
  }
  if (!site&&!roomPreset(design.tags)&&pieces.length > 0 && pieces.length < 2) errors.push('A playable rig needs at least two pieces.');
  const summary = equipmentSummary(pieces);
  const dims = dimensionsOf(pieces);
  const ok = errors.length === 0;
  return {
    ok,
    errors,
    warnings,
    pieceCount: pieces.length,
    canPlay: ok && !site && !design.flown && !roomPreset(design.tags) && pieces.length >= 2,
    summary: {
      widthM: dims.widthM,
      depthM: dims.depthM,
      heightM: dims.heightM,
      weightKg: summary.totalWeightKg,
      lights: summary.lights,
      leds: summary.leds,
      stock: countStock(pieces),
    },
  };
}

/** Convert a validated design into a playable level definition. */
export function designToLevel(design: DesignDef): LevelDef {
  const pieces = normalizedPieces(design.pieces);
  const ordered = orderTargetPieces(pieces, design.grid);
  return studioChallengeLevel({
    id: design.id,
    name: design.name,
    description: design.description,
    grid: design.grid,
    pieces: ordered.ordered,
    theme: design.theme,
  });
}

/** Copy a career blueprint (or imported level) into an editable Studio design. */
export function designFromLevel(level: LevelDef, existingIds: string[] = [], now = Date.now()): DesignDef {
  return createDesign({
    id: nextDesignId(existingIds.map((id) => ({ id }))),
    name: `${level.name} (Studio copy)`.slice(0, 60),
    description: level.description,
    theme: level.theme,
    grid: { ...level.grid },
    pieces: normalizedPieces(level.pieces),
    now,
  });
}

/* -------------------------------------------------------------------------- */
/* Export / import                                                            */
/* -------------------------------------------------------------------------- */

export interface ImportOk<T> {
  ok: true;
  value: T;
}

export interface ImportFail {
  ok: false;
  errors: string[];
}

export type ImportResult<T> = ImportOk<T> | ImportFail;

export function exportDesignJson(design: DesignDef, pretty = true): string {
  return JSON.stringify(design, null, pretty ? 2 : 0);
}

export function exportLevelJson(level: LevelDef, pretty = true): string {
  return JSON.stringify(level, null, pretty ? 2 : 0);
}

function parseJson(text: string): { value: unknown; error?: string } {
  if (typeof text !== 'string') return { value: null, error: 'Import must be JSON text.' };
  if (text.length === 0) return { value: null, error: 'The file is empty.' };
  if (text.length > STUDIO_MAX_FILE_CHARS) return { value: null, error: `File is too large (${Math.round(text.length / 1024)} KB); the limit is ${Math.round(STUDIO_MAX_FILE_CHARS / 1024)} KB.` };
  try {
    return { value: JSON.parse(text) };
  } catch {
    return { value: null, error: 'That file is not valid JSON.' };
  }
}

/** Parse + validate a level definition file (`loadout.truss.level`, version 1). */
export function importLevelJson(text: string): ImportResult<LevelDef> {
  const { value, error } = parseJson(text);
  if (error) return { ok: false, errors: [error] };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, errors: ['A level file must be a JSON object.'] };
  const raw = value as Record<string, unknown>;
  const errors: string[] = [];

  if (raw.schema !== SCHEMA_LEVEL) errors.push(`"schema" must be "${SCHEMA_LEVEL}" (got ${JSON.stringify(raw.schema)}).`);
  if (raw.version !== LEVEL_VERSION) errors.push(`"version" must be ${LEVEL_VERSION}.`);
  if (typeof raw.name !== 'string' || !raw.name.trim()) errors.push('"name" must be a non-empty string.');
  if (!validGrid(raw.grid)) errors.push(`"grid" must be { width, depth, height } within ${STUDIO_GRID_LIMITS.minW}–${STUDIO_GRID_LIMITS.maxW} wide/deep and ${STUDIO_GRID_LIMITS.minH}–${STUDIO_GRID_LIMITS.maxH} high.`);
  const theme: StageTheme = THEMES.includes(raw.theme as StageTheme) ? (raw.theme as StageTheme) : 'warehouse';

  const { pieces, errors: pieceErrors } = validatePieceArray(raw.pieces);
  errors.push(...pieceErrors);

  if (errors.length > 0) return { ok: false, errors };

  const grid = raw.grid as GridSize;
  // Round-trip through the construction rules: canonicalise, order, validate.
  const structure = validateStructure(pieces, grid);
  for (const issue of structure.issues) {
    if (issue.severity === 'error') errors.push(issue.message);
  }
  if (pieces.length < 2) errors.push('A playable level needs at least two pieces.');
  const ordered = orderTargetPieces(pieces, grid);
  if (!ordered.ok) errors.push('These pieces cannot be assembled in a legal order (supports first, then snapped connections).');
  if (errors.length > 0) return { ok: false, errors };

  const id = typeof raw.id === 'string' && /^[a-z0-9][a-z0-9-]{0,58}$/i.test(raw.id) ? raw.id : `imported-${slugify(String(raw.name ?? 'level')).slice(0, 24)}`;
  const n = ordered.ordered.length;
  const timeSec = Math.max(60, Math.round(30 + n * 6));
  const rawPar = typeof raw.par === 'object' && raw.par !== null ? (raw.par as Record<string, unknown>) : {};
  const parTime = typeof rawPar.timeSec === 'number' && Number.isFinite(rawPar.timeSec) && rawPar.timeSec >= 20 ? Math.round(rawPar.timeSec) : timeSec;
  const level: LevelDef = {
    schema: SCHEMA_LEVEL,
    version: LEVEL_VERSION,
    id,
    name: String(raw.name).trim().slice(0, 60),
    tagline: typeof raw.tagline === 'string' ? raw.tagline.slice(0, 140) : 'Imported blueprint',
    description: typeof raw.description === 'string' ? raw.description.slice(0, 600) : '',
    difficulty: ([1, 2, 3, 4, 5] as const).includes(raw.difficulty as 1 | 2 | 3 | 4 | 5) ? (raw.difficulty as 1 | 2 | 3 | 4 | 5) : 2,
    theme,
    grid: { ...grid },
    pieces: ordered.ordered,
    par: { timeSec: parTime, buildSeconds: parTime },
    skills: Array.isArray(raw.skills) ? raw.skills.filter((s): s is string => typeof s === 'string').slice(0, 8) : undefined,
    technicalNotes: typeof raw.technicalNotes === 'string' ? raw.technicalNotes.slice(0, 500) : undefined,
    kind: 'studio',
  };
  return { ok: true, value: level };
}

function parseDeliveryStock(raw:unknown,pieces:PlacedPiece[]):Record<string,number>|null{
 if(typeof raw!=='object'||raw===null||Array.isArray(raw))return null;
 const out:Record<string,number>={};
 for(const [id,count] of Object.entries(raw)){if(!getComponent(id)||typeof count!=='number'||!Number.isInteger(count)||count<1||count>1000)return null;out[id]=count;}
 for(const [id,count] of Object.entries(countStock(pieces)))if(count>(out[id]??0))return null;
 return out;
}
export function remainingDeliveryStock(design:DesignDef):Record<string,number>|null{
 if(!design.deliveryStock)return null;const out={...design.deliveryStock};for(const p of design.pieces)out[p.componentId]=Math.max(0,(out[p.componentId]??0)-1);return out;
}
function sanitizeDesign(raw: unknown): DesignDef | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.schema !== DESIGN_SCHEMA || r.version !== DESIGN_VERSION) return null;
  const tags=Array.isArray(r.tags)?r.tags.filter((t): t is string=>typeof t==='string').slice(0,8):[];
  if (!validGrid(r.grid,tags)) return null;
  const grid = gridOf(r.grid as GridSize);
  const { pieces, errors } = validatePieceArray(r.pieces,historicalPrintworks(roomPreset(tags))?236:200);
  if (errors.length > 0) return null;
  const stock=r.deliveryStock===undefined?undefined:parseDeliveryStock(r.deliveryStock,pieces);
  if(stock===null)return null;
  const flown=r.flown===undefined?undefined:parseFlown(r.flown,pieces);
  if(flown===null)return null;
  const now = Date.now();
  return {
    schema: DESIGN_SCHEMA,
    version: DESIGN_VERSION,
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 64) : `design-${now}`,
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 60) : 'Untitled rig',
    description: typeof r.description === 'string' ? r.description.slice(0, 400) : '',
    theme: THEMES.includes(r.theme as StageTheme) ? (r.theme as StageTheme) : 'warehouse',
    grid,
    pieces,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string').slice(0, 8) : [],
    ...(typeof r.drawingNotes==='string'&&r.drawingNotes?{drawingNotes:r.drawingNotes.slice(0,1200)}:{}),
    ...(stock?{deliveryStock:stock}:{}),
    ...(flown?{flown}:{}),
  };
}

function gridOf(grid: GridSize): GridSize {
  return { width: grid.width, depth: grid.depth, height: grid.height };
}

/** Import a `loadout.truss.design` JSON file into a Studio design. */
export function importDesignJson(text: string): ImportResult<DesignDef> {
  const { value, error } = parseJson(text);
  if (error) return { ok: false, errors: [error] };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, errors: ['A design file must be a JSON object.'] };
  const r = value as Record<string, unknown>;
  if (r.schema !== DESIGN_SCHEMA) return { ok: false, errors: [`"schema" must be "${DESIGN_SCHEMA}" (or import a level file instead).`] };
  if (r.version !== DESIGN_VERSION) return { ok: false, errors: [`"version" must be ${DESIGN_VERSION}.`] };
  const errors: string[] = [];
  const tags=Array.isArray(r.tags)?r.tags.filter((t): t is string=>typeof t==='string').slice(0,8):[];
  if (!validGrid(r.grid,tags)) errors.push('The grid size is out of range.');
  const { pieces, errors: pieceErrors } = validatePieceArray(r.pieces,historicalPrintworks(roomPreset(tags))?236:200);
  errors.push(...pieceErrors);
  if (errors.length > 0) return { ok: false, errors };
  const stock=r.deliveryStock===undefined?undefined:parseDeliveryStock(r.deliveryStock,pieces);
  if(stock===null)return {ok:false,errors:['Invalid delivered stock or more pieces than delivered.']};
  const flown=r.flown===undefined?undefined:parseFlown(r.flown,pieces,false);
  if(flown===null)return {ok:false,errors:['The hanging bar in this file is damaged.']};
  const now = Date.now();
  const design: DesignDef = {
    schema: DESIGN_SCHEMA,
    version: DESIGN_VERSION,
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 64) : `design-${now}`,
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 60) : 'Imported rig',
    description: typeof r.description === 'string' ? r.description.slice(0, 400) : '',
    theme: THEMES.includes(r.theme as StageTheme) ? (r.theme as StageTheme) : 'warehouse',
    grid: gridOf(r.grid as GridSize),
    pieces: normalizedPieces(pieces),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : now,
    updatedAt: now,
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string').slice(0, 8) : [],
    ...(typeof r.drawingNotes==='string'&&r.drawingNotes?{drawingNotes:r.drawingNotes.slice(0,1200)}:{}),
    ...(stock?{deliveryStock:stock}:{}),
    ...(flown?{flown}:{}),
  };
  return { ok: true, value: design };
}

/**
 * Import either a level definition or a design file: whichever schema the
 * file declares. Level files become playable challenges.
 */
export function importAnyBlueprint(text: string): ImportResult<{ kind: 'level'; level: LevelDef } | { kind: 'design'; design: DesignDef }> {
  const { value, error } = parseJson(text);
  if (error) return { ok: false, errors: [error] };
  const schema = typeof value === 'object' && value !== null ? (value as Record<string, unknown>).schema : undefined;
  if (schema === DESIGN_SCHEMA) {
    const res = importDesignJson(text);
    return res.ok ? { ok: true, value: { kind: 'design', design: res.value } } : res;
  }
  if (schema === SCHEMA_LEVEL) {
    const res = importLevelJson(text);
    return res.ok ? { ok: true, value: { kind: 'level', level: res.value } } : res;
  }
  return { ok: false, errors: [`Unknown blueprint schema ${JSON.stringify(schema)}. Expected "${SCHEMA_LEVEL}" or "${DESIGN_SCHEMA}".`] };
}

/* -------------------------------------------------------------------------- */
/* Local design library                                                       */
/* -------------------------------------------------------------------------- */

interface DesignStoreFile {
  version: 1;
  designs: DesignDef[];
}

export function loadDesigns(storage: StorageLike | null = defaultStorage()): DesignDef[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(TRUSS_STUDIO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    const arr = Array.isArray(parsed) ? parsed : typeof parsed === 'object' && parsed !== null ? (parsed as DesignStoreFile).designs : [];
    if (!Array.isArray(arr)) return [];
    const out: DesignDef[] = [];
    for (const entry of arr.slice(0, 100)) {
      const d = sanitizeDesign(entry);
      if (d) out.push(d);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveDesigns(designs: DesignDef[], storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  const file: DesignStoreFile = { version: 1, designs: designs.slice(0, 100) };
  try {
    storage.setItem(TRUSS_STUDIO_KEY, JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

/** Insert or replace (by id) and return a new array sorted newest-first. */
export function upsertDesign(designs: DesignDef[], design: DesignDef): DesignDef[] {
  const idx = designs.findIndex((d) => d.id === design.id);
  const next = idx >= 0 ? designs.map((d) => (d.id === design.id ? design : d)) : [...designs, design];
  return next.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteDesign(designs: DesignDef[], id: string): DesignDef[] {
  return designs.filter((d) => d.id !== id);
}

export function duplicateDesign(designs: DesignDef[], id: string, now = Date.now()): DesignDef[] {
  const src = designs.find((d) => d.id === id);
  if (!src) return designs;
  const copy = createDesign({
    existingIds: designs.map((d) => d.id),
    name: `${src.name} copy`.slice(0, 60),
    description: src.description,
    theme: src.theme,
    grid: src.grid,
    pieces: src.pieces,
    createdAt: now,
    updatedAt: now,
    tags: src.tags,
    drawingNotes:src.drawingNotes,
    deliveryStock:src.deliveryStock,
    ...(src.flown?{flown:copyFlown(src.flown,false)}:{}),
  });
  return upsertDesign(designs, copy);
}

/** Starter design so the Studio is never an empty puzzle box. */
export function starterDesign(existingIds: string[] = [], now = 0): DesignDef {
  const corner = (componentId: string, anchor: [number, number, number], dirs: Array<[number, number, number]>): PlacedPiece => {
    const comp = requireComponent(componentId);
    const orientation = findOrientationForDirs(comp, dirs);
    if (orientation === undefined) throw new Error(`starterDesign: no orientation for ${componentId}`);
    return { componentId, anchor, orientation };
  };
  const pieces: PlacedPiece[] = [
    { componentId: 'base-plate', anchor: [11, 0, 10], orientation: 0 },
    { componentId: 'box-2', anchor: [11, 0, 10], orientation: 4 },
    corner('box-corner-2way', [11, 4, 10], [[0, -1, 0], [1, 0, 0]]),
    { componentId: 'box-4', anchor: [11, 4, 10], orientation: 0 },
    corner('box-corner-2way', [19, 4, 10], [[0, -1, 0], [-1, 0, 0]]),
    { componentId: 'base-plate', anchor: [19, 0, 10], orientation: 0 },
    { componentId: 'box-2', anchor: [19, 0, 10], orientation: 4 },
    { componentId: 'clamp', anchor: [13, 4, 10], orientation: 0 },
    { componentId: 'light-par', anchor: [13, 4, 10], orientation: 0 },
    { componentId: 'clamp', anchor: [17, 4, 10], orientation: 0 },
    { componentId: 'light-beam', anchor: [17, 4, 10], orientation: 0 },
  ];
  return createDesign({
    existingIds,
    name: 'Starter Goalpost',
    description: 'A tiny two-leg goalpost with two lights to edit, extend and play.',
    grid: { width: 30, depth: 20, height: 14 },
    pieces: normalizedPieces(pieces),
    now,
  });
}

/** The LED dolly's eight cabinets make exactly one 2 × 1 m wall. */
export const LED_WALL_CABINET_COUNT = 8;

/**
 * A ready-to-edit LED wall using eight separate led-cabinet-500 units. The
 * legacy led-panel component is deliberately not used or modified.
 */
export function ledWallStarterDesign(existingIds: string[] = [], now = 0): DesignDef {
  const corner = (anchor: [number, number, number], dirs: Vec3[]): PlacedPiece => ({
    componentId: 'box-corner-2way',
    anchor,
    orientation: findOrientationForDirs(requireComponent('box-corner-2way'), dirs)!,
  });
  const pieces: PlacedPiece[] = [
    { componentId: 'base-plate', anchor: [11, 0, 10], orientation: 0 },
    { componentId: 'base-plate', anchor: [19, 0, 10], orientation: 0 },
    { componentId: 'box-2', anchor: [11, 0, 10], orientation: 4 },
    { componentId: 'box-2', anchor: [19, 0, 10], orientation: 4 },
    corner([11, 4, 10], [[0, -1, 0], [1, 0, 0]]),
    corner([19, 4, 10], [[0, -1, 0], [-1, 0, 0]]),
    { componentId: 'box-4', anchor: [11, 4, 10], orientation: 0 },
    { componentId: 'clamp', anchor: [15, 4, 10], orientation: 0 },
  ];
  for (let row = 0; row < 2; row += 1) {
    // Start at the centre clamp and snap outwards. The wall fills x=13 through x=17.
    for (const x of [15, 16, 14, 13]) {
      pieces.push({ componentId: 'led-cabinet-500', anchor: [x, 4 - row, 10], orientation: 0 });
    }
  }
  return createDesign({
    existingIds,
    name: 'LED wall · 2 × 1 m',
    description: 'Eight 500 mm LED cabinets from the LED dolly on a goalpost. The legacy LED panel is untouched.',
    theme: 'warehouse',
    grid: { width: 30, depth: 20, height: 14 },
    pieces: normalizedPieces(pieces),
    now,
  });
}

/**
 * Build one 2.00 m Pipe & Drape bay in clip/start order: both weighted bases,
 * both uprights, the 2 m crossbar, then the hanging black drape. The drape has
 * only a crossbar eye — no truss socket — so it stands behind the rig freely.
 */
export function pipeDrapeBayDesign(existingIds: string[] = [], now = 0): DesignDef {
  const pieces: PlacedPiece[] = [
    { componentId: 'pipe-drape-base', anchor: [10, 0, 10], orientation: 0 },
    { componentId: 'pipe-drape-base', anchor: [14, 0, 10], orientation: 0 },
    { componentId: 'pipe-drape-upright', anchor: [10, 0, 10], orientation: 2 },
    { componentId: 'pipe-drape-upright', anchor: [14, 0, 10], orientation: 0 },
    { componentId: 'pipe-drape-crossbar', anchor: [12, 4, 10], orientation: 0 },
    { componentId: 'pipe-drape-black', anchor: [12, 4, 10], orientation: 0 },
  ];
  return createDesign({
    existingIds,
    name: 'Pipe & drape · one bay',
    description: 'One 2.00 m pipe-and-drape bay: two weighted bases, two uprights, one 2 m crossbar and one pleated black drape. Packed cargo is three carriers, metadata only.',
    theme: 'warehouse',
    grid: { width: 30, depth: 20, height: 14 },
    pieces: normalizedPieces(pieces),
    now,
  });
}

/** Quick stats for the Studio list. */
export function designStats(design: DesignDef): { pieces: number; valid: boolean; widthM: number; heightM: number; weightKg: number } {
  const v = validateDesign(design);
  const dims = dimensionsOf(design.pieces);
  const eq = equipmentSummary(design.pieces);
  return { pieces: design.pieces.length, valid: v.ok, widthM: dims.widthM, heightM: dims.heightM, weightKg: eq.totalWeightKg };
}

/** Convenience re-exports for callers that only import studio. */
export { LEVELS, studioChallengeLevel, countStock };
export type { MissingPlan };
