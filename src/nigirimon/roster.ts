import type { Move, Species } from './engine.ts';

const attack = (name: string, type: Move['type'], power: number, accuracy: number, pp: number, extra: Partial<Move> = {}): Move =>
  ({ name, type, power, accuracy, pp, ...extra });
const boost = (name: string, stat: NonNullable<Move['boost']>['stat'], by: number, target: 'self' | 'foe' = 'self'): Move =>
  ({ name, pp: 10, boost: { stat, by, target } });

const quickBite = attack('Quick Bite', 'normal', 40, 100, 20, { priority: 1 });

export const ROSTER: readonly Species[] = [
  {
    id: 'sakeshi', name: 'Sakeshi', topping: 'Salmon', types: ['water'],
    base: { hp: 80, atk: 75, def: 75, spc: 90, spd: 80 },
    moves: [attack('Upstream Rush', 'water', 80, 100, 12), attack('Cold Cut', 'ice', 65, 100, 10), quickBite, boost('Fresh Glaze', 'spc', 1)],
  },
  {
    id: 'wasabuff', name: 'Wasabuff', topping: 'Wasabi', types: ['fire'],
    base: { hp: 65, atk: 65, def: 60, spc: 95, spd: 90 },
    moves: [attack('Sinus Blaze', 'fire', 80, 95, 10, { burns: true }), attack('Root Grater', 'rock', 60, 95, 10), quickBite, boost('Extra Hot', 'spc', 2)],
  },
  {
    id: 'norikage', name: 'Norikage', topping: 'Seaweed', types: ['grass'],
    base: { hp: 85, atk: 85, def: 90, spc: 90, spd: 70 },
    moves: [attack('Kelp Lash', 'grass', 80, 100, 12), attack('Tight Roll', 'fighting', 65, 95, 10), attack('Swamp Wrap', 'poison', 60, 100, 12), boost('Crisp Up', 'def', 2)],
  },
  {
    id: 'unagizap', name: 'Unagizap', topping: 'Eel', types: ['electric'],
    base: { hp: 70, atk: 65, def: 60, spc: 95, spd: 110 },
    moves: [attack('Live Wire', 'electric', 80, 100, 12), attack('Tail Splash', 'water', 60, 100, 12), quickBite, boost('Slippery', 'spd', 1)],
  },
  {
    id: 'tamagolem', name: 'Tamagolem', topping: 'Omelette', types: ['rock'],
    base: { hp: 120, atk: 110, def: 120, spc: 70, spd: 35 },
    moves: [attack('Hard Boil', 'rock', 85, 90, 10), attack('Yolk Quake', 'ground', 80, 95, 10), attack('Heavy Fold', 'normal', 75, 100, 12), boost('Set Firm', 'def', 1)],
  },
  {
    id: 'ebiblade', name: 'Ebiblade', topping: 'Shrimp', types: ['fighting'],
    base: { hp: 75, atk: 110, def: 75, spc: 60, spd: 95 },
    moves: [attack('Claw Combo', 'fighting', 80, 95, 10), attack('Shell Shot', 'rock', 60, 95, 10), attack('Night Tide', 'ghost', 60, 100, 10), boost('Sharpen Tail', 'atk', 2)],
  },
  {
    id: 'ikurai', name: 'Ikurai', topping: 'Salmon roe', types: ['ice', 'water'],
    base: { hp: 85, atk: 50, def: 85, spc: 95, spd: 60 },
    moves: [attack('Frozen Pearls', 'ice', 80, 95, 10), attack('Brine Burst', 'water', 75, 100, 12), attack('Pop Rocks', 'rock', 60, 95, 10), boost('Shimmer', 'spc', 1)],
  },
  {
    id: 'takogeist', name: 'Takogeist', topping: 'Octopus', types: ['ghost'],
    base: { hp: 70, atk: 95, def: 65, spc: 85, spd: 85 },
    moves: [attack('Eight Haunts', 'ghost', 80, 100, 12), attack('Ink Curse', 'psychic', 70, 100, 10), attack('Sucker Slam', 'fighting', 65, 95, 10), boost('Ink Cloud', 'atk', -1, 'foe')],
  },
  {
    id: 'fugufu', name: 'Fugufu', topping: 'Pufferfish', types: ['poison'],
    base: { hp: 100, atk: 100, def: 95, spc: 70, spd: 50 },
    moves: [attack('Toxic Slice', 'poison', 85, 95, 10), attack('Belly Bounce', 'ground', 75, 95, 10), attack('Puff Up Punch', 'normal', 70, 100, 12), boost('Inflate', 'def', 2)],
  },
  {
    id: 'tobikite', name: 'Tobikite', topping: 'Flying fish', types: ['flying', 'water'],
    base: { hp: 65, atk: 80, def: 60, spc: 70, spd: 105 },
    moves: [attack('Wave Glider', 'flying', 75, 100, 12), attack('Spray Dive', 'water', 70, 100, 12), quickBite, boost('Tailwind', 'atk', 1)],
  },
  {
    id: 'garirin', name: 'Garirin', topping: 'Pickled ginger', types: ['psychic'],
    base: { hp: 60, atk: 45, def: 55, spc: 92, spd: 78 },
    moves: [attack('Palate Cleanse', 'psychic', 80, 100, 12), attack('Pink Bloom', 'grass', 65, 100, 10), attack('Vinegar Snap', 'poison', 60, 100, 10), boost('Clear Mind', 'spc', 1)],
  },
  {
    id: 'maguroar', name: 'Maguroar', topping: 'Tuna', types: ['dragon'],
    base: { hp: 90, atk: 90, def: 80, spc: 90, spd: 65 },
    moves: [attack('Bluefin Breath', 'dragon', 80, 100, 10), attack('Torched Belly', 'fire', 65, 95, 10, { burns: true }), attack('Body Check', 'normal', 75, 100, 12), boost('Deep Roar', 'def', -1, 'foe')],
  },
];
