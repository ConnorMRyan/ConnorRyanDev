import raw from './data/redistricting.json' with { type: 'json' };

export const SIZE = 50;
export const DISTRICTS = 18;

export interface Plan {
  wins: number;
  compactness: number;
  maxDeviation: number;
  hits: number;
  runs: number;
  map: string;
}

/** '0' is a Party A voter, '1' is a Party B voter, row by row. */
export const voters: string = raw.voters;
export const plans: Plan[] = Object.values(raw.plans).sort((a, b) => a.wins - b.wins);

/** Whether Party A holds more than half of each district. */
export function winners(plan: Plan): boolean[] {
  const margin = Array<number>(DISTRICTS).fill(0);
  for (let i = 0; i < voters.length; i++) {
    margin[plan.map.charCodeAt(i) - 97] += voters[i] === '0' ? 1 : -1;
  }
  return margin.map((m) => m > 0);
}

/** SVG path covering every cell that passes the test, merging runs along each row. */
export function cellPath(test: (i: number) => boolean): string {
  let d = '';
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!test(r * SIZE + c)) continue;
      const start = c;
      while (c + 1 < SIZE && test(r * SIZE + c + 1)) c++;
      d += `M${start} ${r}h${c - start + 1}v1H${start}z`;
    }
  }
  return d;
}

/** SVG path tracing the lines between districts. */
export function borderPath(map: string): string {
  let d = '';
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const i = r * SIZE + c;
      if (c + 1 < SIZE && map[i] !== map[i + 1]) d += `M${c + 1} ${r}v1`;
      if (r + 1 < SIZE && map[i] !== map[i + SIZE]) d += `M${c} ${r + 1}h1`;
    }
  }
  return d;
}
