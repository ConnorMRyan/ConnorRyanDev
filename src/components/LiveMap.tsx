import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Annealer, compactness, efficiencyGap } from '../live/annealer';
import { useCanvasSize, useLoop } from '../live/useLoop';
import { DISTRICTS, plans, SIZE, voters } from '../redistricting';

export const FEWEST = 2;
export const MOST = 14;
const SEARCH_MS = 4200;
const SEARCH_STEPS = 3_000_000;
const TRIES = 3;
const BLUE = [31, 95, 214];
const RED = [242, 88, 62];

const even = plans.find((p) => p.wins === DISTRICTS / 2)!;

interface Props {
  /** Where the slider starts. The search runs by itself on load, unless the visitor prefers less motion. */
  initial: number;
  detailed?: boolean;
  children?: ReactNode;
}

/** Simulated annealing running in the page: pick a result, and the district lines move until it happens. */
export default function LiveMap({ initial, detailed = false, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const search = useRef<Annealer | null>(null);
  const shade = useRef(new Float32Array(SIZE * SIZE));
  const progress = useRef({ steps: 0, tries: 0 });
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [target, setTarget] = useState(initial);
  const [wins, setWins] = useState(even.wins);
  const [running, setRunning] = useState(false);
  const [settling, setSettling] = useState(false);
  const [onlyVoters, setOnlyVoters] = useState(false);
  const [facts, setFacts] = useState({ compact: even.compactness, spread: even.maxDeviation, gap: 0 });

  const annealer = () => (search.current ??= new Annealer(voters, even.map));

  function draw(snap = false) {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const { map, lead } = annealer();
    const unit = el.width / SIZE;
    const edge = (n: number) => Math.round(n * unit);
    for (let i = 0; i < map.length; i++) {
      const blueVoter = voters[i] === '0';
      const goal = (onlyVoters ? blueVoter : lead[map[i]] > 0) ? 1 : 0;
      const s = shade.current;
      s[i] = snap ? goal : s[i] + (goal - s[i]) * 0.22;
      // Voters on the losing side of their district show through as a lighter cell.
      const light = !onlyVoters && blueVoter !== goal > 0 ? 0.16 : 0;
      const mix = (k: number) => {
        const c = RED[k] + (BLUE[k] - RED[k]) * s[i];
        return Math.round(c + (255 - c) * light);
      };
      const x = i % SIZE;
      const y = Math.floor(i / SIZE);
      g.fillStyle = `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
      g.fillRect(edge(x), edge(y), edge(x + 1) - edge(x), edge(y + 1) - edge(y));
    }
    g.beginPath();
    for (let i = 0; i < map.length; i++) {
      const x = i % SIZE;
      const y = Math.floor(i / SIZE);
      if (x + 1 < SIZE && map[i] !== map[i + 1]) {
        g.moveTo(edge(x + 1), edge(y));
        g.lineTo(edge(x + 1), edge(y + 1));
      }
      if (y + 1 < SIZE && map[i] !== map[i + SIZE]) {
        g.moveTo(edge(x), edge(y + 1));
        g.lineTo(edge(x + 1), edge(y + 1));
      }
    }
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(2, unit * 0.26);
    g.lineCap = 'square';
    g.stroke();
  }

  function report() {
    const a = annealer();
    setWins(a.wins);
    setFacts({ compact: compactness(a.map), spread: a.maxDeviation, gap: efficiencyGap(a) });
  }

  function aim(next: number) {
    clearTimeout(opening.current);
    setTarget(next);
    annealer().aim(next, SEARCH_STEPS);
    progress.current = { steps: 0, tries: 0 };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < TRIES && (i === 0 || annealer().wins !== next); i++) {
        annealer().aim(next, SEARCH_STEPS);
        annealer().run(SEARCH_STEPS);
      }
      report();
      draw(true);
    } else {
      setRunning(true);
    }
  }

  useCanvasSize(canvas, () => draw(true));
  useEffect(() => draw(true), [onlyVoters]);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    opening.current = setTimeout(() => aim(initial), 900);
    return () => clearTimeout(opening.current);
  }, []);

  useLoop(
    canvas,
    (dt) => {
      const a = annealer();
      const p = progress.current;
      if (running) {
        const steps = Math.round((SEARCH_STEPS * dt) / SEARCH_MS);
        a.run(steps);
        p.steps += steps;
        report();
        if (p.steps >= SEARCH_STEPS) {
          if (a.wins !== target && ++p.tries < TRIES) {
            a.aim(target, SEARCH_STEPS);
            p.steps = 0;
          } else {
            setRunning(false);
            setSettling(true);
            setTimeout(() => setSettling(false), 600);
          }
        }
      }
      draw();
    },
    running || settling,
  );

  const missed = !running && wins !== target && progress.current.steps > 0;

  return (
    <div className="live-map">
      {children}
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Map of ${DISTRICTS} districts. Blue wins ${wins} and red wins ${DISTRICTS - wins}.`}
      />
      <div className="steer">
        <p className="score">
          <b className="blue">Blue {wins}</b>
          <b className="red">Red {DISTRICTS - wins}</b>
        </p>
        <div className="seats" aria-hidden="true">
          <i style={{ width: `${(wins / DISTRICTS) * 100}%` }} />
        </div>
        <label htmlFor="target">
          How many districts should blue win? <output>{target}</output>
        </label>
        <input
          id="target"
          type="range"
          min={FEWEST}
          max={MOST}
          value={target}
          onChange={(e) => aim(+e.target.value)}
        />
        <p className="note" role="status">
          {running
            ? 'Redrawing the districts…'
            : missed
              ? `The search got as close as ${wins}. Move the slider to try again.`
              : 'Each side has exactly 1,250 voters. Only the district lines move.'}
        </p>
        {detailed && (
          <>
            <dl className="facts">
              <div>
                <dt>Largest difference from equal population</dt>
                <dd>{(facts.spread * 100).toFixed(1)}%</dd>
              </div>
              <div>
                <dt>Compactness (a circle scores 1)</dt>
                <dd>{facts.compact.toFixed(2)}</dd>
              </div>
              <div>
                <dt>Efficiency gap</dt>
                <dd>{facts.gap === 0 ? '–' : `${Math.abs(facts.gap * 100).toFixed(0)}% to ${facts.gap > 0 ? 'blue' : 'red'}`}</dd>
              </div>
            </dl>
            <button aria-pressed={onlyVoters} onClick={() => setOnlyVoters(!onlyVoters)}>Show the voters</button>
          </>
        )}
      </div>
    </div>
  );
}
