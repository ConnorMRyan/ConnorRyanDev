import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Annealer, CITY, compactness, efficiencyGap, type Place } from '../live/annealer';
import { useCanvasSize, useLoop } from '../live/useLoop';

const SEARCH_MS = 4200;
const TRIES = 3;
const BLUE = [31, 95, 214];
const RED = [242, 88, 62];

const PLACES = {
  city: {
    name: 'Made-up city',
    steps: 3_000_000,
    fewest: 2,
    most: 14,
    note: 'Each side has exactly 1,250 voters. Only the district lines move.',
  },
  ohio: {
    name: 'Ohio',
    steps: 10_000_000,
    fewest: 2,
    most: 9,
    note: 'Votes for president in 2016: 46% for Clinton (blue) and 54% for Trump (red), leaving out other candidates.',
  },
};
type PlaceName = keyof typeof PLACES;
/** About the share of Ohio's districts that matches blue's share of its votes. */
const OHIO_FIRST = 7;
const ready = new Annealer(CITY);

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
  const shade = useRef(new Float32Array(CITY.at.length));
  const progress = useRef({ steps: 0, tries: 0 });
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [where, setWhere] = useState<PlaceName>('city');
  const [districts, setDistricts] = useState(CITY.districts);
  const [target, setTarget] = useState(initial);
  const [wins, setWins] = useState(ready.wins);
  const [running, setRunning] = useState(false);
  const [settling, setSettling] = useState(false);
  const [onlyVoters, setOnlyVoters] = useState(false);
  const [facts, setFacts] = useState({ compact: compactness(CITY.start), spread: ready.maxDeviation, gap: 0 });

  const { steps: SEARCH_STEPS, fewest, most, note } = PLACES[where];
  const annealer = () => (search.current ??= new Annealer(CITY));

  function draw(snap = false) {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const { map, lead, place } = annealer();
    const { at, around, side, blue, red } = place;
    const unit = el.width / side;
    const edge = (n: number) => Math.round(n * unit);
    g.clearRect(0, 0, el.width, el.height);
    for (let i = 0; i < map.length; i++) {
      const blueVoter = blue[i] > red[i];
      // Showing voters, a square with both kinds gets a color in between, at its strongest from a 3 to 1 lead.
      const lean = blue[i] + red[i] ? (blue[i] - red[i]) / (blue[i] + red[i]) : 0;
      const goal = onlyVoters ? Math.min(1, Math.max(0, 0.5 + lean)) : lead[map[i]] > 0 ? 1 : 0;
      const s = shade.current;
      s[i] = snap ? goal : s[i] + (goal - s[i]) * 0.22;
      // Voters on the losing side of their district show through as a lighter cell.
      const light = !onlyVoters && lean !== 0 && blueVoter !== goal > 0 ? 0.16 : 0;
      const mix = (k: number) => {
        const c = RED[k] + (BLUE[k] - RED[k]) * s[i];
        return Math.round(c + (255 - c) * light);
      };
      const x = at[i] % side;
      const y = Math.floor(at[i] / side);
      g.fillStyle = `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
      g.fillRect(edge(x), edge(y), edge(x + 1) - edge(x), edge(y + 1) - edge(y));
    }
    g.beginPath();
    for (let i = 0; i < map.length; i++) {
      const x = at[i] % side;
      const y = Math.floor(at[i] / side);
      for (const j of around[i]) {
        if (at[j] < at[i] || map[i] === map[j]) continue;
        g.moveTo(edge(at[j] === at[i] + 1 ? x + 1 : x), edge(at[j] === at[i] + 1 ? y : y + 1));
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
    setFacts({ compact: compactness(a.map, a.place), spread: a.maxDeviation, gap: efficiencyGap(a.map, a.place) });
  }

  async function go(next: PlaceName) {
    if (next === where) return;
    const place: Place = next === 'ohio' ? (await import('../live/ohio')).OHIO : CITY;
    search.current = new Annealer(place);
    shade.current = new Float32Array(place.at.length);
    setWhere(next);
    setDistricts(place.districts);
    draw(true);
    aim(next === 'ohio' ? OHIO_FIRST : initial, PLACES[next].steps);
  }

  function aim(next: number, SEARCH_STEPS = PLACES[where].steps) {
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
        className={where}
        role="img"
        aria-label={`Map of ${where === 'ohio' ? 'Ohio in ' : ''}${districts} districts. Blue wins ${wins} and red wins ${districts - wins}.`}
      />
      <div className="steer">
        {detailed && (
          <div className="places" role="group" aria-label="Place to divide">
            {(Object.keys(PLACES) as PlaceName[]).map((p) => (
              <button key={p} aria-pressed={p === where} onClick={() => go(p)}>{PLACES[p].name}</button>
            ))}
          </div>
        )}
        <p className="score">
          <b className="blue">Blue {wins}</b>
          <b className="red">Red {districts - wins}</b>
        </p>
        <div className="seats" aria-hidden="true">
          <i style={{ width: `${(wins / districts) * 100}%` }} />
        </div>
        <label htmlFor="target">
          How many districts should blue win? <output>{target}</output>
        </label>
        <input
          id="target"
          type="range"
          min={fewest}
          max={most}
          value={target}
          onChange={(e) => aim(+e.target.value)}
        />
        <p className="note" role="status">
          {running
            ? 'Redrawing the districts…'
            : missed
              ? `The search got as close as ${wins}. Move the slider to try again.`
              : note}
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
