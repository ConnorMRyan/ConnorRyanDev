import { useEffect, useRef, useState } from 'react';
import { AGENTS, DEFAULT_SIZE, Population, ROUTE } from '../live/sharing';
import { useCanvasSize, useLoop } from '../live/useLoop';

/** At 9 by 9. Bigger mazes run faster, so a round takes the same time at any size. */
const TICKS_PER_SECOND = 5000;
const STEPS = 120;
const GAP = 0.09;

interface Props {
  openness: number;
  running: boolean;
  label: string;
  /** Stop after this many episodes. */
  limit: number;
  /** Cells per side. Changing it starts over. */
  size?: number;
  restartKey?: unknown;
  onEpisode?: (p: Population) => void;
}

/** Eight agents, each in its own copy of the maze. Cells fill in as an agent learns they lead to the exit. */
export default function Mazes({ openness, running, label, limit, size = DEFAULT_SIZE, restartKey, onEpisode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const population = useRef<Population | null>(null);
  const [solved, setSolved] = useState(0);

  function draw() {
    const el = canvas.current;
    const p = population.current;
    if (!el || !p) return;
    const g = el.getContext('2d')!;
    const { size: width, walls, route } = p.maze;
    const across = el.width / el.height > 1.4 ? 4 : 2;
    const down = AGENTS / across;
    const cell = Math.min(el.width / (across + (across - 1) * GAP), el.height / (down + (down - 1) * GAP)) / width;
    const side = cell * width;
    const left = (el.width - side * (across + (across - 1) * GAP)) / 2;
    g.clearRect(0, 0, el.width, el.height);
    for (let n = 0; n < AGENTS; n++) {
      const ox = left + (n % across) * side * (1 + GAP);
      const oy = Math.floor(n / across) * side * (1 + GAP);
      g.fillStyle = '#fff';
      g.fillRect(ox, oy, side, side);
      for (let s = 0; s < width * width; s++) {
        const [r, c] = [Math.floor(s / width), s % width];
        if (walls[s]) g.fillStyle = '#11182b';
        else if (s === width * width - 1) g.fillStyle = '#f2583e';
        else g.fillStyle = `rgb(255 201 60 / ${Math.min(1, p.value(n, s) ** (ROUTE / route) * 1.15)})`;
        g.fillRect(ox + c * cell, oy + r * cell, cell + 0.5, cell + 0.5);
      }
      const at = p.at[n];
      g.fillStyle = '#1f5fd6';
      g.beginPath();
      g.arc(ox + ((at % width) + 0.5) * cell, oy + (Math.floor(at / width) + 0.5) * cell, cell * 0.38, 0, Math.PI * 2);
      g.fill();
    }
  }

  const report = () => {
    const p = population.current!;
    setSolved(p.solved.filter(Boolean).length);
    onEpisode?.(p);
  };

  useEffect(() => {
    population.current = new Population(openness, Math.random, size);
    report();
    draw();
  }, [restartKey, size]);
  useEffect(() => {
    population.current!.openness = openness;
  }, [openness]);
  useCanvasSize(canvas, draw);
  useLoop(
    canvas,
    (dt) => {
      const p = population.current!;
      let ended = false;
      for (let i = 0; i < (TICKS_PER_SECOND * (p.maxSteps / STEPS) * dt) / 1000 && p.history.length < limit; i++) ended = p.tick() || ended;
      if (ended) report();
      draw();
    },
    running,
  );

  return (
    <canvas ref={canvas} className="mazes" role="img" aria-label={`${label}: ${solved} of ${AGENTS} agents reached the exit in the last round.`} />
  );
}
