/**
 * A background person is a small list of choices: the "recipe". The builder page (scripts/crew-builder) makes and saves
 * them; crowd-people.ts turns one into somebody who can stand in the game.
 */
export interface Choice { readonly id: string; readonly label: string }
export interface Tint extends Choice { readonly colour: string }
const tint = (id: string, label: string, colour: string): Tint => ({ id, label, colour }), pick = (id: string, label: string): Choice => ({ id, label });

export const FACES = ['Al', 'Bev', 'Cal', 'Dee', 'Ed', 'Fay', 'Gus', 'Hana', 'Ike', 'Joy'] as const;
const WOMEN = new Set<string>(['Bev', 'Dee', 'Fay', 'Hana', 'Joy']);
const CLOTH = [tint('black', 'Black', '#26272b'), tint('navy', 'Navy', '#2b3a5c'), tint('grey', 'Grey', '#6c7177'), tint('white', 'White', '#c6c4bc'), tint('red', 'Red', '#a3322c'), tint('green', 'Green', '#3c6247'), tint('blue', 'Blue', '#3f6fa3'), tint('sand', 'Sand', '#b39a72'), tint('plum', 'Plum', '#6b3b5c'), tint('mustard', 'Mustard', '#bb8a2b')];
export const CHOICES = {
  face: FACES.map((f, i) => pick(f, `Face ${i + 1}`)),
  build: [pick('slim', 'Slim'), pick('average', 'Average'), pick('broad', 'Broad'), pick('stout', 'Stout'), pick('narrow', 'Narrow shoulders')],
  height: [pick('short', 'Short'), pick('medium', 'Medium'), pick('tall', 'Tall'), pick('very-tall', 'Very tall')],
  skin: [tint('s1', 'Very fair', '#dba48a'), tint('s2', 'Fair', '#cc8f72'), tint('s3', 'Olive', '#b87a55'), tint('s4', 'Tan', '#9a6040'), tint('s5', 'Brown', '#774729'), tint('s6', 'Deep brown', '#52301f'), tint('s7', 'Very dark', '#3a2319')],
  hair: [pick('bald', 'None'), pick('shaved', 'Shaved'), pick('crop', 'Short crop'), pick('side', 'Side parting'), pick('messy', 'Messy'), pick('sweep', 'Swept over'), pick('bob', 'Bob'), pick('tied', 'Tied back'), pick('braids', 'Curly bun')],
  hairColour: [tint('black', 'Black', '#1d1816'), tint('dark', 'Dark brown', '#3a261b'), tint('brown', 'Brown', '#65432b'), tint('fair', 'Fair', '#b78d55'), tint('ginger', 'Ginger', '#a4501f'), tint('grey', 'Grey', '#8b8a87'), tint('white', 'White', '#cfccc5')],
  beard: [pick('none', 'None'), pick('stubble', 'Stubble'), pick('short', 'Short beard')],
  eyes: [tint('brown', 'Brown', '#5b3218'), tint('hazel', 'Hazel', '#7a5a26'), tint('green', 'Green', '#4d7348'), tint('blue', 'Blue', '#3d79a8'), tint('grey', 'Grey', '#6c7f88')],
  hat: [pick('none', 'None'), pick('hardhat', 'Hard hat'), pick('beanie', 'Woolly hat'), pick('cap', 'Cap')],
  hatColour: [tint('white', 'White', '#e9e8e1'), tint('yellow', 'Yellow', '#edbd23'), tint('orange', 'Orange', '#e4702a'), tint('blue', 'Blue', '#2c62a8'), tint('red', 'Red', '#b5322b'), tint('green', 'Green', '#33704a'), tint('black', 'Black', '#26272b')],
  top: [pick('tee', 'T-shirt'), pick('polo', 'Polo shirt'), pick('shirt', 'Check shirt'), pick('party', 'Loose shirt'), pick('jumper', 'Fitted top'), pick('hoodie', 'Hoodie'), pick('puffer', 'Puffer jacket'), pick('coat', 'Long coat')],
  topColour: CLOTH,
  vest: [pick('none', 'None'), pick('yellow', 'Yellow'), pick('orange', 'Orange')],
  trousers: [pick('cargo', 'Cargo'), pick('work', 'Knee pads'), pick('jeans', 'Jeans'), pick('joggers', 'Joggers'), pick('plain', 'Plain')],
  trousersColour: [tint('black', 'Black', '#26272b'), tint('navy', 'Navy', '#2b3650'), tint('denim', 'Denim', '#5277a0'), tint('grey', 'Grey', '#75797e'), tint('sand', 'Sand', '#a28a64'), tint('olive', 'Olive', '#565b3e')],
  boots: [pick('workboots', 'Work boots'), pick('blackboots', 'Smart boots'), pick('trainers', 'Trainers'), pick('wellies', 'Wellies')],
  bootsColour: [tint('tan', 'Tan', '#b3793f'), tint('brown', 'Brown', '#5d3d28'), tint('black', 'Black', '#26262a'), tint('white', 'White', '#dcdcd8'), tint('green', 'Green', '#3f5a3b')],
  headset: [pick('no', 'No'), pick('yes', 'Yes')],
  radio: [pick('no', 'No'), pick('yes', 'Yes')],
} as const satisfies Record<string, readonly Choice[]>;
export type Part = keyof typeof CHOICES;
export const PARTS = Object.keys(CHOICES) as Part[];
export type Recipe = { readonly version: 1; name: string } & Record<Part, string>;

export const isWoman = (r: Pick<Recipe, 'face'>): boolean => WOMEN.has(r.face);
export const colourOf = (part: Part, id: string): string => (CHOICES[part] as readonly (Choice & { colour?: string })[]).find((c) => c.id === id)?.colour ?? '#888888';
/** Which choices have nothing to do at the moment, so the page can show them as such. */
export const idle = (r: Recipe, part: Part): boolean => (part === 'hatColour' && r.hat === 'none');

export const plainRecipe = (): Recipe => ({ version: 1, name: 'New person', face: 'Al', build: 'average', height: 'medium', skin: 's2', hair: 'crop', hairColour: 'dark', beard: 'none', eyes: 'brown', hat: 'none', hatColour: 'white', top: 'hoodie', topColour: 'navy', vest: 'none', trousers: 'jeans', trousersColour: 'denim', boots: 'workboots', bootsColour: 'tan', headset: 'no', radio: 'no' });

/** Reads a saved person. Anything missing or no longer on offer falls back to the plain choice, so an old save always opens. Throws only if it is not a person at all. */
export function readRecipe(from: unknown): Recipe {
  const raw: unknown = typeof from === 'string' ? JSON.parse(from) : from;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('That is not a saved person');
  const given = raw as Record<string, unknown>, out = plainRecipe();
  if (!PARTS.some((p) => typeof given[p] === 'string')) throw new Error('That is not a saved person');
  if (typeof given.name === 'string' && given.name.trim()) out.name = given.name.trim().slice(0, 40);
  for (const p of PARTS) if (CHOICES[p].some((c) => c.id === given[p])) out[p] = given[p] as string;
  return out;
}

const NAMES = { him: ['Dave', 'Kev', 'Winston', 'Raj', 'Mick', 'Tunde', 'Baz', 'Omar', 'Stu', 'Leon'], her: ['Shaz', 'Priya', 'Donna', 'Grace', 'Kel', 'Aisha', 'Bev', 'Mei', 'Nat', 'Ruth'] };
/** Somebody new who looks as if they belong: likely hair for the face, and clothes that go together. `chance` gives 0 to 1. */
export function surprise(chance: () => number = Math.random, kind: 'crew' | 'crowd' | 'any' = 'any'): Recipe {
  const of = <X>(list: readonly X[]): X => list[Math.min(list.length - 1, Math.floor(chance() * list.length))], ids = (p: Part) => CHOICES[p].map((c) => c.id), out = plainRecipe(), crew = kind === 'any' ? chance() < 0.5 : kind === 'crew';
  out.face = of(FACES); const her = isWoman(out);
  out.name = of(her ? NAMES.her : NAMES.him); out.skin = of(ids('skin'));
  out.build = of(her ? ['narrow', 'narrow', 'slim', 'average', 'stout'] : ['slim', 'average', 'average', 'broad', 'stout']); out.height = of(her ? ['short', 'short', 'medium', 'tall'] : ['short', 'medium', 'medium', 'tall', 'very-tall']);
  out.hair = of(her ? ['bob', 'tied', 'braids', 'sweep', 'messy'] : ['bald', 'shaved', 'crop', 'side', 'messy', 'sweep', 'crop']); const dark = Number(out.skin.slice(1)) >= 4;
  out.hairColour = of(dark ? ['black', 'black', 'dark', 'grey'] : ids('hairColour')); out.eyes = of(dark ? ['brown', 'brown', 'hazel'] : ids('eyes')); out.beard = her ? 'none' : of(['none', 'none', 'stubble', 'short']);
  out.top = of(crew ? ['tee', 'polo', 'shirt', 'jumper', 'hoodie', 'coat'] : ['tee', 'polo', 'shirt', 'party', 'jumper', 'hoodie', 'puffer']); out.topColour = of(ids('topColour')); out.vest = crew ? of(['yellow', 'orange']) : 'none';
  out.trousers = of(crew ? ['cargo', 'work', 'jeans', 'plain'] : ['jeans', 'joggers', 'plain', 'cargo']); out.trousersColour = out.trousers === 'jeans' ? of(['denim', 'navy', 'black']) : of(['black', 'navy', 'grey', 'sand', 'olive']);
  out.boots = of(crew ? ['workboots', 'blackboots'] : ['trainers', 'trainers', 'blackboots', 'wellies']); out.bootsColour = out.boots === 'trainers' ? of(['white', 'black']) : out.boots === 'wellies' ? of(['green', 'black']) : of(['tan', 'brown', 'black']);
  out.hat = crew ? of(['hardhat', 'hardhat', 'none']) : of(['none', 'none', 'beanie', 'cap']); out.hatColour = of(crew ? ['white', 'yellow', 'orange', 'blue'] : ids('hatColour'));
  out.headset = crew && chance() < 0.3 ? 'yes' : 'no'; out.radio = crew && chance() < 0.5 ? 'yes' : 'no';
  return out;
}
