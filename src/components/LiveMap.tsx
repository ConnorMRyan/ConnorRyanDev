import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Annealer, CITY, compactness, efficiencyGap, tally, type Place } from '../live/annealer';
import Districts from './Districts';
import { useCanvasSize, useLoop } from '../live/useLoop';

const SEARCH_MS = 4200;
const FRAME_MS = 12;
const SLICE = 10_000;
const BLUE = [31, 95, 214];
const RED = [242, 88, 62];

const PLACES = {
  city: {
    name: 'Made-up city',
    steps: 3_000_000,
    tries: 3,
    fewest: 2,
    most: 14,
    note: 'Each side has exactly 1,250 voters. Only the district lines move.',
  },
  ohio: {
    name: 'Ohio',
    steps: 10_000_000,
    tries: 6,
    fewest: 0,
    most: 12,
    note: 'Votes for president in 2016: 46% for Clinton (blue) and 54% for Trump (red), leaving out other candidates.',
  },
};
export type PlaceName = keyof typeof PLACES;
/** About the share of Ohio's districts that matches blue's share of its votes. */
const OHIO_FIRST = 7;
const ready = new Annealer(CITY);
const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The place and target in a shared link, such as ?place=ohio&blue=12. */
function shared(): { place: PlaceName; target: number } | null {
  const query = new URLSearchParams(window.location.search);
  const place = query.get('place') === 'ohio' ? 'ohio' : 'city';
  const blue = query.get('blue');
  if (!blue || !/^\d+$/.test(blue)) return null;
  const { fewest, most } = PLACES[place];
  return { place, target: Math.min(most, Math.max(fewest, +blue)) };
}

interface Props {
  /** Where the slider starts. The search runs by itself on load. With reduced motion, only its result is shown. */
  initial: number;
  detailed?: boolean;
  /** Called when the map switches between the made-up city and Ohio. */
  onPlace?: (place: PlaceName) => void;
  /** Called when a search ends, with the number of districts blue won. */
  onResult?: (place: PlaceName, wins: number) => void;
  children?: ReactNode;
}

/** Simulated annealing running in the page: pick a result, and the district lines move until it happens. */
export default function LiveMap({ initial, detailed = false, onPlace, onResult, children }: Props) {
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
  const [attempt, setAttempt] = useState(1);
  const [settling, setSettling] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const going = useRef<PlaceName>('city');
  const [onlyVoters, setOnlyVoters] = useState(false);
  const [facts, setFacts] = useState({ compact: compactness(CITY.start), spread: ready.maxDeviation, gap: 0, tallies: tally(CITY.start) });

  const { steps: SEARCH_STEPS, tries: TRIES, fewest, most, note } = PLACES[where];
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
    if (selected === null) return;
    g.beginPath();
    for (let i = 0; i < map.length; i++) {
      if (map[i] !== selected) continue;
      const x = at[i] % side;
      const y = Math.floor(at[i] / side);
      const same = (n: number) => around[i].some((j) => at[j] === n && map[j] === selected);
      const line = (x0: number, y0: number, x1: number, y1: number) => {
        g.moveTo(edge(x0), edge(y0));
        g.lineTo(edge(x1), edge(y1));
      };
      if (!same(at[i] - side)) line(x, y, x + 1, y);
      if (!same(at[i] + side)) line(x, y + 1, x + 1, y + 1);
      if (!same(at[i] - 1)) line(x, y, x, y + 1);
      if (!same(at[i] + 1)) line(x + 1, y, x + 1, y + 1);
    }
    g.strokeStyle = '#ffc93c';
    g.lineWidth = Math.max(5, unit * 0.5);
    g.stroke();
  }

  function report() {
    const a = annealer();
    setWins(a.wins);
    setFacts({ compact: compactness(a.map, a.place), spread: a.maxDeviation, gap: efficiencyGap(a.map, a.place), tallies: tally(a.map, a.place) });
  }

  async function go(next: PlaceName, goal = next === 'ohio' ? OHIO_FIRST : initial) {
    if (next === going.current) return;
    going.current = next;
    clearTimeout(opening.current);
    setRunning(false);
    const place: Place = next === 'ohio' ? (await import('../live/ohio')).OHIO : CITY;
    if (going.current !== next) return; // The visitor switched back while Ohio was loading.
    search.current = new Annealer(place);
    shade.current = new Float32Array(place.at.length);
    setWhere(next);
    onPlace?.(next);
    setDistricts(place.districts);
    draw(true);
    aim(goal, PLACES[next].steps, next);
  }

  function aim(next: number, SEARCH_STEPS = PLACES[where].steps, place = where) {
    clearTimeout(opening.current);
    setSelected(null);
    setCopied(false);
    // The address always matches the map, so it can be shared. Before the first choice, leave it alone.
    if (detailed && (window.location.search || place !== 'city' || next !== initial)) {
      window.history.replaceState(null, '', `?place=${place}&blue=${next}${window.location.hash}`);
    }
    setTarget(next);
    annealer().aim(next, SEARCH_STEPS);
    progress.current = { steps: 0, tries: 0 };
    setAttempt(1);
    setRunning(true);
  }

  useCanvasSize(canvas, () => draw(true));
  useEffect(() => draw(true), [onlyVoters, selected]);
  useEffect(() => {
    const link = detailed ? shared() : null;
    if (link?.place === 'ohio') go('ohio', link.target);
    else {
      const goal = link?.target ?? initial;
      setTarget(goal);
      opening.current = setTimeout(() => aim(goal), lessMotion() ? 0 : 900);
    }
    return () => clearTimeout(opening.current);
  }, []);

  useLoop(
    canvas,
    (dt) => {
      const a = annealer();
      const p = progress.current;
      if (running) {
        const steps = Math.round((SEARCH_STEPS * dt) / SEARCH_MS);
        // Hard searches take longer per step. Stop in time for the next frame, so that the page stays smooth.
        const stop = performance.now() + FRAME_MS;
        for (let done = 0; done < steps && performance.now() < stop; done += SLICE) {
          const n = Math.min(SLICE, steps - done);
          a.run(n);
          p.steps += n;
        }
        if (!lessMotion() || p.steps >= SEARCH_STEPS) report();
        if (p.steps >= SEARCH_STEPS) {
          if (a.wins !== target && ++p.tries < TRIES) {
            a.aim(target, SEARCH_STEPS);
            p.steps = 0;
            setAttempt(p.tries + 1);
          } else {
            setRunning(false);
            onResult?.(where, a.wins);
            setSettling(true);
            setTimeout(() => setSettling(false), 600);
          }
        }
      }
      // With reduced motion, show only the finished map.
      if (!lessMotion()) draw();
      else if (p.steps >= SEARCH_STEPS) draw(true);
    },
    running || settling,
  );

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}?place=${where}&blue=${target}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.history.replaceState(null, '', url); // No clipboard access: leave it in the address bar to copy.
    }
  }

  const missed = !running && wins !== target && progress.current.steps > 0;

  return (
    <div className="live-map">
      {children}
      <canvas
        ref={canvas}
        className={where}
        role="img"
        aria-label={`Map of ${where === 'ohio' ? 'Ohio in ' : ''}${districts} districts. Blue wins ${wins} and red wins ${districts - wins}.`}
        onClick={detailed && !running ? (e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const { map, place } = annealer();
          const x = Math.floor(((e.clientX - box.left) / box.width) * place.side);
          const y = Math.floor(((e.clientY - box.top) / box.height) * place.side);
          const d = map[place.at.indexOf(y * place.side + x)];
          setSelected(d === undefined || d === selected ? null : d);
        } : undefined}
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
            ? attempt === 1 ? 'Redrawing the districts…' : `This one is hard to reach. Trying again, attempt ${attempt} of ${TRIES}…`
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
            <div className="map-actions">
              <button aria-pressed={onlyVoters} onClick={() => setOnlyVoters(!onlyVoters)}>Show the voters</button>
              <button onClick={share}>{copied ? 'Link copied' : 'Copy a link'}</button>
            </div>
          </>
        )}
      </div>
      {detailed && (
        <Districts tallies={facts.tallies} selected={selected} onSelect={setSelected} busy={running} voters={where === 'city'} />
      )}
    </div>
  );
}
