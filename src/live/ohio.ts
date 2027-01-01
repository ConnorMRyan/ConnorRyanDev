import raw from '../data/ohio.json' with { type: 'json' };
import { letters, type Place } from './annealer.ts';

/** Ohio in squares. Each one adds up the people and the 2016 presidential votes of the precincts inside it. */
const index = new Map(raw.cells.map((at, i) => [at, i]));
export const KM = raw.km;
export const OHIO: Place = {
  side: raw.size,
  at: raw.cells,
  around: raw.cells.map((at) => {
    const c = at % raw.size;
    const near = [at - raw.size, at + raw.size, c > 0 ? at - 1 : -1, c < raw.size - 1 ? at + 1 : -1];
    return near.map((n) => index.get(n)).filter((n) => n !== undefined);
  }),
  people: raw.people,
  blue: raw.dem,
  red: raw.rep,
  districts: 15,
  start: letters(raw.map),
  tidy: [2, 9],
};
