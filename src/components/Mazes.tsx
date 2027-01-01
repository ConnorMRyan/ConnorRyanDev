import { useEffect, useRef, useState } from 'react';
import { AGENTS, MAZE, MAZE_SIZE, Population } from '../live/sharing';
import { useCanvasSize, useLoop } from '../live/useLoop';

const TICKS_PER_SECOND = 5000;
const GAP = 0.09;

interface Props {
  openness: number;
  running: boolean;
  label: string;
  /** Stop after this many episodes. */
  limit: number;
  restartKey?: unknown;
  onEpisode?: (p: Population) => void;
}

/** Eight agents, each in its own copy of the maze. Cells fill in as an agent learns they lead to the exit. */
export default function Mazes({ openness, running, label, limit, restartKey, onEpisode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const population = useRef<Population | null>(null);
  const [solved, setSolved] = useState(0);

  function draw() {
    const el = canvas.current;
    const p = population.current;
    if (!el || !p) return;
    const g = el.getContext('2d')!;
    const across = el.width / el.height > 1.4 ? 4 : 2;
    const down = AGENTS / across;
    const cell = Math.min(el.width / (across + (across - 1) * GAP), el.height / (down + (down - 1) * GAP)) / MAZE_SIZE;
    const side = cell * MAZE_SIZE;
    const left = (el.width - side * (across + (across - 1) * GAP)) / 2;
    g.clearRect(0, 0, el.width, el.height);
    for (let n = 0; n < AGENTS; n++) {
      const ox = left + (n % across) * side * (1 + GAP);
      const oy = Math.floor(n / across) * side * (1 + GAP);
      g.fillStyle = '#fff';
      g.fillRect(ox, oy, side, side);
      for (let s = 0; s < MAZE_SIZE ** 2; s++) {
        const [r, c] = [Math.floor(s / MAZE_SIZE), s % MAZE_SIZE];
        if (MAZE[r][c] === '#') g.fillStyle = '#11182b';
        else if (MAZE[r][c] === 'G') g.fillStyle = '#f2583e';
        else g.fillStyle = `rgb(255 201 60 / ${Math.min(1, p.value(n, s) * 1.15)})`;
        g.fillRect(ox + c * cell, oy + r * cell, cell + 0.5, cell + 0.5);
      }
      const at = p.at[n];
      g.fillStyle = '#1f5fd6';
      g.beginPath();
      g.arc(ox + ((at % MAZE_SIZE) + 0.5) * cell, oy + (Math.floor(at / MAZE_SIZE) + 0.5) * cell, cell * 0.38, 0, Math.PI * 2);
      g.fill();
    }
  }

  const report = () => {
    const p = population.current!;
    setSolved(p.solved.filter(Boolean).length);
    onEpisode?.(p);
  };

  useEffect(() => {
    population.current = new Population(openness);
    report();
    draw();
  }, [restartKey]);
  useEffect(() => {
    population.current!.openness = openness;
  }, [openness]);
  useCanvasSize(canvas, draw);
  useLoop(
    canvas,
    (dt) => {
      const p = population.current!;
      let ended = false;
      for (let i = 0; i < (TICKS_PER_SECOND * dt) / 1000 && p.history.length < limit; i++) ended = p.tick() || ended;
      if (ended) report();
      draw();
    },
    running,
  );

  return (
    <canvas ref={canvas} className="mazes" role="img" aria-label={`${label}: ${solved} of ${AGENTS} agents reached the exit in the last round.`} />
  );
}
