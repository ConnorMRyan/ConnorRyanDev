import { useEffect, useRef, type RefObject } from 'react';
import win from '../data/zetastar.json';
import { useCanvasSize, useLoop } from '../live/useLoop';

/** Game seconds shown per real second. */
const SPEED = 10;
const BOT = '#ffc93c';
const AI = '#ff7a61';
const color = (who: number) => (who === 1 ? BOT : AI);

type Building = [number, number | null, number, number, number, number, string];
type Death = [number, number, number, number, string, string];
/** Owner, type, when it left the game, and its path as a flat list of time, x, y. */
type ArmyUnit = [number, string, number | null, number[]];

export interface Game {
  end: number;
  /** The part of the map where the game was played. */
  view: { x: number; y: number; w: number; h: number };
  label: string;
  chart: string;
  buildings: Building[];
  deaths: Death[];
  army: ArmyUnit[];
  stats: number[][];
  chat: [number, string][];
}

const game = (data: unknown, rest: Pick<Game, 'view' | 'label' | 'chart'>): Game => {
  const d = data as Game;
  return { ...d, ...rest, end: Math.ceil(d.end) };
};

export const WIN = game(win, {
  view: { x: 8, y: 86, w: 160, h: 82 },
  label: 'Map of the game: ZetaStar’s base on the right, the AI’s on the left',
  chart: 'Army value over the game. ZetaStar falls behind, overtakes at 6:19 and ends far ahead.',
});

/** The loss to Terran, fetched only when somebody asks for it. */
export const loadLoss = async () =>
  game((await import('../data/zetastar-terran.json')).default, {
    view: { x: 8, y: 8, w: 160, h: 106 },
    label: 'Map of the game: ZetaStar’s base on the lower right, the AI’s on the lower left',
    chart: 'Army value over the game. ZetaStar leads from 6:19, collapses at 9:31 and never recovers.',
  });

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Army values at a moment, as [ZetaStar, AI]. */
export function armies({ stats }: Game, t: number): [number, number] {
  const row = stats.filter((s) => s[0] <= t).at(-1) ?? stats[0];
  return [row[1], row[3]];
}

/** Losses so far, by side and kind. */
export function losses({ deaths }: Game, t: number, who: number, kind: string): number {
  return deaths.filter((d) => d[0] <= t && d[1] === who && d[4] === kind).length;
}

/** Where a unit is at a moment, or nothing if it isn't in the game. */
function position([, , end, path]: ArmyUnit, t: number): [number, number] | undefined {
  if (path[0] > t || (end !== null && end <= t)) return;
  let i = 0;
  while (i + 3 < path.length && path[i + 3] <= t) i += 3;
  if (i + 3 >= path.length) return [path[i + 1], path[i + 2]];
  const k = (t - path[i]) / (path[i + 3] - path[i]);
  return [path[i + 1] + (path[i + 4] - path[i + 1]) * k, path[i + 2] + (path[i + 5] - path[i + 2]) * k];
}

function drawMap(canvas: HTMLCanvasElement, { view: VIEW, buildings, deaths, army }: Game, t: number) {
  const ctx = canvas.getContext('2d')!;
  const k = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  const left = (canvas.width - VIEW.w * k) / 2;
  const top = (canvas.height - VIEW.h * k) / 2;
  const X = (x: number) => left + (x - VIEW.x) * k;
  const Y = (y: number) => top + (VIEW.y + VIEW.h - y) * k;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#2b3654';
  for (let x = VIEW.x + 8; x < VIEW.x + VIEW.w; x += 8) for (let y = VIEW.y + 4; y < VIEW.y + VIEW.h; y += 8) ctx.fillRect(X(x), Y(y), Math.max(1, k * 0.25), Math.max(1, k * 0.25));

  // Where things died earlier stays as a faint mark.
  for (const [at, who, x, y] of deaths) {
    if (at > t) break;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = color(who);
    ctx.fillRect(X(x) - k * 0.3, Y(y) - k * 0.3, k * 0.6, k * 0.6);
  }
  ctx.globalAlpha = 1;

  // Buildings stay dim, so the armies stand out.
  ctx.globalAlpha = 0.5;
  for (const [from, to, who, x, y, size] of buildings) {
    if (from > t || (to !== null && to <= t)) continue;
    const grow = Math.min(1, 0.4 + (t - from) / 20);
    const s = size * k * grow;
    ctx.fillStyle = color(who);
    ctx.fillRect(X(x) - s / 2, Y(y) - s / 2, s, s);
  }

  ctx.globalAlpha = 1;

  // Units often share a spot, so each one is nudged a little to keep them all visible.
  ctx.strokeStyle = '#11182b';
  ctx.lineWidth = Math.max(1, k * 0.2);
  army.forEach((unit, i) => {
    const at = position(unit, t);
    if (!at) return;
    const nudge = 0.55 * Math.sqrt(i % 30);
    ctx.fillStyle = color(unit[0]);
    ctx.beginPath();
    ctx.arc(X(at[0] + nudge * Math.cos(i * 2.4)), Y(at[1] + nudge * Math.sin(i * 2.4)), Math.max(2, k * 0.75), 0, 7);
    ctx.fill();
    ctx.stroke();
  });

  for (const [at, who, x, y, kind] of deaths) {
    if (at > t) break;
    const age = (t - at) / 9;
    if (age > 1) continue;
    const r = k * (kind === 'building' ? 3 : kind === 'army' ? 1.7 : 1) * (0.6 + age * 0.6);
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = color(who);
    ctx.lineWidth = Math.max(1.5, k * 0.5);
    ctx.beginPath();
    ctx.moveTo(X(x) - r, Y(y) - r);
    ctx.lineTo(X(x) + r, Y(y) + r);
    ctx.moveTo(X(x) + r, Y(y) - r);
    ctx.lineTo(X(x) - r, Y(y) + r);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawChart(canvas: HTMLCanvasElement, { stats, end: END }: Game, t: number) {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const dpr = w / canvas.clientWidth;
  const top = 26 * dpr;
  const max = Math.max(...stats.map((s) => Math.max(s[1], s[3])));
  const X = (at: number) => (at / END) * w;
  const Y = (v: number) => h - 2 * dpr - (v / max) * (h - top);
  ctx.clearRect(0, 0, w, h);
  for (const [who, col] of [[2, 3], [1, 1]] as const) {
    for (const played of [false, true]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(played ? 0 : X(t), 0, played ? X(t) : w, h);
      ctx.clip();
      ctx.beginPath();
      stats.forEach((s, i) => ctx[i ? 'lineTo' : 'moveTo'](X(s[0]), Y(s[col])));
      ctx.strokeStyle = color(who);
      ctx.globalAlpha = played ? 1 : 0.4;
      ctx.lineWidth = 3 * dpr;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(X(t) - dpr, 0, 2 * dpr, h);
}

/** Plays from `t`, calling `onTime` as it goes. Give it a chart to draw the army values too. */
export default function Battle({ game = WIN, t, playing, onTime, chart = false }: { game?: Game; t: number; playing: boolean; onTime: (t: number) => void; chart?: boolean }) {
  const map = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLCanvasElement>(null);
  const draw = () => {
    if (map.current?.width) drawMap(map.current, game, t);
    if (line.current?.width) drawChart(line.current, game, t);
  };
  useCanvasSize(map, draw);
  useEffect(draw);
  useLoop(map, (dt) => onTime(Math.min(game.end, t + (dt / 1000) * SPEED)), playing);

  return (
    <>
      <canvas ref={map} className="battle" style={{ aspectRatio: `${game.view.w} / ${game.view.h}` }} role="img" aria-label={game.label} />
      {chart && <Chart canvas={line} draw={draw} label={game.chart} />}
    </>
  );
}

function Chart({ canvas, draw, label }: { canvas: RefObject<HTMLCanvasElement | null>; draw: () => void; label: string }) {
  useCanvasSize(canvas, draw);
  return <canvas ref={canvas} className="army-chart" role="img" aria-label={label} />;
}
