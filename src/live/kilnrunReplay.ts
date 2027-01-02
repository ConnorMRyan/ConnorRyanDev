import { KilnrunGame, recordedInput } from './kilnrunGame.ts';

export type Policy = 'bot' | 'random';
export type Run = { outcome: 'clear' | 'death' | 'timeout'; ticks: number; actions: string; crc: number };
export type Room = {
  level: number;
  blocks: [number, number][];
  /** x, y, kind, and ticks until it first acts. */
  enemies: [number, number, number, number][];
  runs: Record<Policy, Run>;
};
export type Recording = { preset: string; sourceCommit: string; rooms: Room[] };

/** What the room drawing needs. */
export type Frame = {
  tick: number;
  /** x, y, half-hearts, and ticks of safety left after a hit. */
  player: [number, number, number, number];
  enemies: { id: number; kind: number; at: [number, number]; r: number; dash: [number, number] }[];
  shots: [number, number][];
  bullets: [number, number][];
};

/** Plays a recorded run again from its actions. Going back in time starts the room over. */
export class RunPlayer {
  private game: KilnrunGame;
  private readonly room: Room;
  private readonly run: Run;

  constructor(room: Room, run: Run) {
    this.room = room;
    this.run = run;
    this.game = new KilnrunGame(room);
  }

  /** The game at the end of the tick that `tick` falls in. Copy it before changing it. */
  at(tick: number): KilnrunGame {
    const whole = Math.min(Math.ceil(tick), this.run.ticks);
    if (whole < this.game.tick) this.game = new KilnrunGame(this.room);
    while (this.game.tick < whole) this.game.advance(recordedInput(this.run.actions, this.game.tick));
    return this.game;
  }

  frame(tick: number): Frame {
    const game = this.at(tick);
    return game.view(Math.min(1, 1 - (game.tick - Math.min(tick, this.run.ticks))));
  }
}

export const timeLabel = (ticks: number, tps = 60) => {
  const seconds = Math.floor(ticks / tps);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const seconds = (ticks: number) => `${(ticks / 60).toFixed(1)} seconds`;

/** How a run you started yourself compares with the scripted bot's run in the same room. */
export function compareWithBot(bot: Run, outcome: Run['outcome'], ticks: number): string {
  if (bot.outcome !== 'clear') {
    return outcome === 'clear'
      ? `You cleared it in ${seconds(ticks)}. The bot never did: it was defeated after ${seconds(bot.ticks)}.`
      : `The bot didn’t clear this room either. It lasted ${seconds(bot.ticks)}, and you lasted ${seconds(ticks)}.`;
  }
  if (outcome !== 'clear') return `The bot cleared this room in ${seconds(bot.ticks)}.`;
  const gap = Math.abs(ticks - bot.ticks);
  if (gap < 6) return `You took ${seconds(ticks)}, neck and neck with the bot.`;
  return `You took ${seconds(ticks)}, ${seconds(gap)} ${ticks < bot.ticks ? 'faster' : 'slower'} than the bot.`;
}
