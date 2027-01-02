export type Frame = {
  tick: number;
  player: [number, number, number, number, number];
  enemies: [number, number, number, number, number][];
  shots: [number, number][];
  bullets: [number, number][];
};

export type ReplayRun = {
  policy: 'bot' | 'random';
  outcome: 'clear' | 'death' | 'timeout';
  durationTicks: number;
  frames: Frame[];
};

export type Replay = {
  schema: 1;
  levelSeed: number;
  resetSeed: number;
  randomSeed: number;
  sourceCommit: string;
  width: number;
  height: number;
  ticksPerSecond: number;
  sampleEveryTicks: number;
  blocks: [number, number][];
  runs: ReplayRun[];
};

/** Show the last recorded frame at or before this time, including a short terminal frame. */
export function frameAtTick(run: ReplayRun, tick: number): Frame {
  let lo = 0;
  let hi = run.frames.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (run.frames[mid].tick <= tick) lo = mid;
    else hi = mid;
  }
  return run.frames[lo];
}

/** An enemy covers at most about one tile between samples, so a longer jump is a different enemy. */
const MAX_MOVE = 1.5;

/**
 * Find each enemy of one sample in the next. The recording lists enemies in no
 * fixed order, so the same position in the list can be a different enemy.
 * Enemies that are gone from the next sample come back undefined.
 */
function matchEnemies(from: Frame['enemies'], to: Frame['enemies']): (Frame['enemies'][number] | undefined)[] {
  const pairs = from.flatMap((a, i) => to.map((b, j) => ({ i, j, gap: Math.hypot(a[0] - b[0], a[1] - b[1]) }))
    .filter(({ j, gap }) => gap <= MAX_MOVE && a[2] === to[j][2] && a[4] === to[j][4] && to[j][3] <= a[3]));
  pairs.sort((p, q) => p.gap - q.gap);
  const found: (Frame['enemies'][number] | undefined)[] = from.map(() => undefined);
  const taken = new Set<number>();
  for (const { i, j } of pairs) {
    if (found[i] || taken.has(j)) continue;
    found[i] = to[j];
    taken.add(j);
  }
  return found;
}

/** Like frameAtTick, but moves players and enemies smoothly between the recorded frames. For showing, not for taking over. */
export function smoothFrame(run: ReplayRun, tick: number): Frame {
  const a = frameAtTick(run, tick);
  const b = run.frames[run.frames.indexOf(a) + 1];
  if (!b) return a;
  const t = Math.min((tick - a.tick) / (b.tick - a.tick), 1);
  const glide = <T extends number[]>(from: T, to: T) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, ...from.slice(2)] as T;
  const next = matchEnemies(a.enemies, b.enemies);
  return {
    ...a,
    player: glide(a.player, b.player),
    enemies: a.enemies.map((e, i) => glide(e, next[i] ?? e)),
  };
}

export const timeLabel = (ticks: number, tps: number) => {
  const seconds = Math.floor(ticks / tps);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
