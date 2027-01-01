import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { drawn, maze, randomMaze, type Maze } from '../live/sharing';
import { useTheme } from '../live/theme';
import { useCanvasSize } from '../live/useLoop';

interface Props {
  size: number;
  /** Called with each finished edit that leaves a way to the exit. */
  onChange: (m: Maze) => void;
}

/** A maze to draw on. Press a cell to add or remove a wall, or drag to draw a line of them. */
export default function MazeBuilder({ size, onChange }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [walls, setWalls] = useState(() => maze(size).walls);
  const [blocked, setBlocked] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  /** The edit being drawn: whether it adds walls, and the last cell it reached. */
  const stroke = useRef<{ wall: boolean; at: number; walls: boolean[] } | null>(null);
  const [theme] = useTheme();
  const [floor, wall, agent] = theme === 'dark' ? ['#43527c', '#0a0f1c', '#8fb6ff'] : ['#fff', '#11182b', '#1f5fd6'];
  const exit = size * size - 1;
  const fixed = (s: number) => s === 0 || s === exit;

  function draw() {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const cell = el.width / size;
    g.fillStyle = floor;
    g.fillRect(0, 0, el.width, el.height);
    for (let s = 0; s <= exit; s++) {
      if (!walls[s] && s !== exit) continue;
      g.fillStyle = s === exit ? '#f2583e' : wall;
      // Whole pixels, so neighboring walls join without a seam.
      const [x, y] = [Math.floor((s % size) * cell), Math.floor(Math.floor(s / size) * cell)];
      g.fillRect(x, y, Math.ceil(cell) + 1, Math.ceil(cell) + 1);
    }
    g.fillStyle = agent;
    g.beginPath();
    g.arc(cell / 2, cell / 2, cell * 0.38, 0, Math.PI * 2);
    g.fill();
    if (focused) {
      g.strokeStyle = '#ffc93c';
      g.lineWidth = Math.max(3, cell * 0.16);
      g.strokeRect((cursor % size) * cell, Math.floor(cursor / size) * cell, cell, cell);
    }
  }
  useEffect(draw, [walls, theme, cursor, focused]);
  useCanvasSize(canvas, draw);

  const finish = (next: boolean[]) => {
    const m = drawn(size, next);
    setWalls(next);
    setBlocked(m.route < 0);
    if (m.route > 0) onChange(m);
  };

  const cellAt = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const along = (v: number, length: number) => Math.min(size - 1, Math.max(0, Math.floor((v / length) * size)));
    return along(e.clientY - box.top, box.height) * size + along(e.clientX - box.left, box.width);
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button || stroke.current) return;
    const s = cellAt(e);
    if (fixed(s)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = walls.slice();
    next[s] = !walls[s];
    stroke.current = { wall: next[s], at: s, walls: next };
    setCursor(s);
    setWalls(next);
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const now = stroke.current;
    if (!now) return;
    const s = cellAt(e);
    if (s === now.at) return;
    // Fast drags skip cells, so fill in the line between the last one and this one.
    const [r0, c0, r1, c1] = [Math.floor(now.at / size), now.at % size, Math.floor(s / size), s % size];
    const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
    const next = now.walls.slice();
    for (let i = 1; i <= steps; i++) {
      const at = Math.round(r0 + ((r1 - r0) * i) / steps) * size + Math.round(c0 + ((c1 - c0) * i) / steps);
      if (!fixed(at)) next[at] = now.wall;
    }
    stroke.current = { wall: now.wall, at: s, walls: next };
    setWalls(next);
  };

  const onUp = () => {
    const now = stroke.current;
    stroke.current = null;
    if (now) finish(now.walls);
  };

  const onKey = (e: KeyboardEvent) => {
    const [r, c] = [Math.floor(cursor / size), cursor % size];
    const to = { ArrowUp: [r - 1, c], ArrowDown: [r + 1, c], ArrowLeft: [r, c - 1], ArrowRight: [r, c + 1] }[e.key];
    if (to) {
      e.preventDefault();
      setFocused(true);
      if (to.every((v) => v >= 0 && v < size)) setCursor(to[0] * size + to[1]);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!fixed(cursor)) finish(walls.map((w, s) => (s === cursor ? !w : w)));
    }
  };

  const here = cursor === 0 ? 'the start' : cursor === exit ? 'the exit' : walls[cursor] ? 'a wall' : 'open';
  return (
    <div className="builder">
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-label="Maze builder. Use the arrow keys to move and Space to add or remove a wall."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
      />
      <div>
        <h3>Your maze</h3>
        <p>Click a square to add or remove a wall, or drag to draw. When you let go, both groups start fresh on your maze.</p>
        <p>
          <button onClick={() => finish(randomMaze(size).walls)}>Random maze</button>{' '}
          <button onClick={() => finish(Array<boolean>(size * size).fill(false))}>Clear the walls</button>
        </p>
        <p role="status" className="builder-status">
          {blocked && 'There’s no way to the exit, so the agents are staying on your last maze. Open up a path to let them in.'}
        </p>
        {focused && <p className="hidden" aria-live="polite">{`Row ${Math.floor(cursor / size) + 1}, column ${(cursor % size) + 1}, ${here}`}</p>}
      </div>
    </div>
  );
}
