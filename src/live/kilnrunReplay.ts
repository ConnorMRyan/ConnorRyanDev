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

export const timeLabel = (ticks: number, tps: number) => {
  const seconds = Math.floor(ticks / tps);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
