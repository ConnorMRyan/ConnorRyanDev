import { useEffect, useRef, useState } from 'react';
import { AGENTS, DEFAULT_SIZE, LIAR, Population, ROUTE, type Maze } from '../live/sharing';
import { useTheme } from '../live/theme';
import { useCanvasSize, useLoop } from '../live/useLoop';

/** At 9 by 9. Bigger mazes run faster, so a round takes the same time at any size. */
const TICKS_PER_SECOND = 5000;
const STEPS = 120;
/** The longest a frame may spend learning, in milliseconds. Slow devices fall behind in huge mazes, but the page stays responsive. */
const BUDGET = 7;
const GAP = 0.09;

interface Props {
  openness: number;
  running: boolean;
  label: string;
  /** Stop after this many episodes. */
  limit: number;
  /** Cells per side. Changing it starts over. */
  size?: number;
  /** A drawn maze, used in place of the usual one. Changing it starts over. */
  custom?: Maze;
  /** Use the two-route mazes, where each route kills half the agents. */
  traps?: boolean;
  /** Let each agent set its own openness. */
  adaptive?: boolean;
  /** Agents favor advice that has worked for them, and ignore moves that trapped them. */
  picky?: boolean;
  /** The last agent starts lying at this round. */
  liarFrom?: number;
  /** Agents copy one teacher at a time, and only if it pays off. */
  trust?: boolean;
  /** Draw each agent's openness as a bar under its maze. */
  bars?: boolean;
  restartKey?: unknown;
  onEpisode?: (p: Population) => void;
  /** Also run agents that don't share through the same maze, undrawn, and report their rounds here. Keep it stable. */
  onAlone?: (p: Population) => void;
}

/** Eight agents, each in its own copy of the maze. Cells fill in as an agent learns they lead to the exit. */
export default function Mazes({ openness, running, label, limit, size = DEFAULT_SIZE, custom, traps = false, adaptive = false, picky = false, bars = false, liarFrom, trust = false, restartKey, onEpisode, onAlone }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const population = useRef<Population | null>(null);
  const alone = useRef<Population | null>(null);
  const [solved, setSolved] = useState(0);
  const [theme] = useTheme();
  const [floor, wall, agent] = theme === 'dark' ? ['#43527c', '#0a0f1c', '#8fb6ff'] : ['#fff', '#11182b', '#1f5fd6'];

  function draw() {
    const el = canvas.current;
    const p = population.current;
    if (!el || !p) return;
    const g = el.getContext('2d')!;
    const { size: width, walls, route } = p.maze;
    const across = el.width / el.height > 1.1 ? 4 : 2;
    const down = AGENTS / across;
    const cell = Math.min(el.width / (across + (across - 1) * GAP), el.height / (down + (bars ? down : down - 1) * GAP)) / width;
    const side = cell * width;
    const left = (el.width - side * (across + (across - 1) * GAP)) / 2;
    g.clearRect(0, 0, el.width, el.height);
    for (let n = 0; n < AGENTS; n++) {
      const ox = left + (n % across) * side * (1 + GAP);
      const oy = Math.floor(n / across) * side * (1 + GAP);
      g.fillStyle = floor;
      g.fillRect(ox, oy, side, side);
      for (let s = 0; s < width * width; s++) {
        const [r, c] = [Math.floor(s / width), s % width];
        if (walls[s]) g.fillStyle = wall;
        else if (s === width * width - 1) g.fillStyle = '#f2583e';
        else g.fillStyle = `rgb(255 201 60 / ${Math.min(1, p.value(n, s) ** (ROUTE / route) * 1.15)})`;
        g.fillRect(ox + c * cell, oy + r * cell, cell + 0.5, cell + 0.5);
      }
      if (bars) {
        const top = oy + side * (1 + GAP * 0.3);
        g.fillStyle = 'rgb(255 255 255 / 0.28)';
        g.fillRect(ox, top, side, side * GAP * 0.45);
        g.fillStyle = '#fff';
        g.fillRect(ox, top, side * p.open[n], side * GAP * 0.45);
      }
      const trap = p.trap(n);
      if (trap >= 0) {
        const [x, y] = [ox + (trap % width) * cell, oy + Math.floor(trap / width) * cell];
        g.fillStyle = '#8a1538';
        g.fillRect(x, y, cell + 0.5, cell + 0.5);
        g.strokeStyle = '#fff';
        g.lineWidth = Math.max(1, cell * 0.14);
        g.beginPath();
        g.moveTo(x + cell * 0.25, y + cell * 0.25);
        g.lineTo(x + cell * 0.75, y + cell * 0.75);
        g.moveTo(x + cell * 0.75, y + cell * 0.25);
        g.lineTo(x + cell * 0.25, y + cell * 0.75);
        g.stroke();
      }
      const at = p.at[n];
      const lying = n === LIAR && p.lying;
      g.fillStyle = lying ? '#8a1538' : agent;
      g.beginPath();
      g.arc(ox + ((at % width) + 0.5) * cell, oy + (Math.floor(at / width) + 0.5) * cell, cell * 0.38, 0, Math.PI * 2);
      g.fill();
      if (lying) {
        const edge = Math.max(3, side * 0.035);
        g.strokeStyle = '#8a1538';
        g.lineWidth = edge;
        g.strokeRect(ox + edge / 2, oy + edge / 2, side - edge, side - edge);
      }
    }
  }

  const report = () => {
    const p = population.current!;
    setSolved(p.solved.slice(0, p.honest).filter(Boolean).length);
    onEpisode?.(p);
  };

  useEffect(() => {
    population.current = new Population(openness, Math.random, { size, traps, adaptive, picky, custom, liarFrom, trust });
    alone.current = onAlone ? new Population(0, Math.random, { size, traps, custom }) : null;
    if (alone.current) onAlone!(alone.current);
    report();
    draw();
  }, [restartKey, size, traps, adaptive, picky, custom, liarFrom, trust]);
  useEffect(() => {
    population.current!.openness = openness;
  }, [openness]);
  useEffect(draw, [theme]);
  useCanvasSize(canvas, draw);
  useLoop(
    canvas,
    (dt) => {
      const learn = (p: Population, budget: number) => {
        let ended = false;
        const until = performance.now() + budget;
        const ticks = (TICKS_PER_SECOND * (p.maxSteps / STEPS) * dt) / 1000;
        for (let i = 0; i < ticks && p.history.length < limit; i++) {
          ended = p.tick() || ended;
          if (i % 64 === 63 && performance.now() > until) break;
        }
        return ended;
      };
      const extra = alone.current;
      if (learn(population.current!, extra ? BUDGET / 2 : BUDGET)) report();
      if (extra && learn(extra, BUDGET / 2)) onAlone!(extra);
      draw();
    },
    running,
  );

  return (
    <canvas ref={canvas} className="mazes" role="img" aria-label={`${label}: ${solved} of ${liarFrom === undefined ? AGENTS : LIAR} agents reached the exit in the last round.`} />
  );
}
