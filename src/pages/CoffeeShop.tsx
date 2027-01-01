import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { GITHUB } from '../components/Layout';
import Mazes from '../components/Mazes';
import { DEFAULT_SIZE, SIZES, TRAP_SIZES, type Population } from '../live/sharing';

const ROUNDS = 600;
const SMOOTH = 15;

/** Share of agents at the exit, averaged over the last few rounds. */
function curve(history: number[]): string {
  let sum = 0;
  return history
    .map((h, i) => {
      sum += h - (i >= SMOOTH ? history[i - SMOOTH] : 0);
      const y = 190 - (sum / Math.min(i + 1, SMOOTH)) * 170;
      return `${i ? 'L' : 'M'}${((i / (ROUNDS - 1)) * 600).toFixed(1)} ${y.toFixed(1)}`;
    })
    .join('');
}

/** 9 by 9, seeds 201 to 220: average share of agents at the exit over 600 rounds. */
const RESULTS: [string, number, number][] = [
  ['0, on their own', 0, 56],
  ['0.05', 46, 65],
  ['0.5', 53, 37],
  ['1', 54, 35],
  ['Adaptive', 54, 70],
];

interface Group {
  name: string;
  /** Openness, or 'slider' to follow the slider, or 'adaptive'. */
  open: number | 'slider' | 'adaptive';
}

interface Scene {
  id: string;
  tab: string;
  title: string;
  text: ReactNode;
  groups: [Group, Group];
  traps: boolean;
  controls: ('openness' | 'size')[];
  more?: ReactNode;
}

const SCENES: Scene[] = [
  {
    id: 'why-share',
    tab: '1. Why share',
    title: 'One lucky find can teach everyone',
    text: 'Only the exit pays, and wandering agents rarely reach it in time. Watch the yellow grow backward from the exit: an agent learns that the last cell is good, then the one before it, until the trail reaches the start. Sharing passes that trail around.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 0.5 }],
    traps: false,
    controls: ['size'],
  },
  {
    id: 'when-it-hurts',
    tab: '2. When sharing hurts',
    title: 'A good tip for one agent can trap another',
    text: 'Now two routes lead out, equally long. One is trapped for half the agents, and the other for the rest. Agents that listen too much keep following each other into traps. Lower the openness and see what changes.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 'slider' }],
    traps: true,
    controls: ['openness'],
  },
  {
    id: 'adapting',
    tab: '3. Adapting',
    title: 'Let each agent decide how much to listen',
    text: 'An adaptive agent starts fully open. It halves its openness when it walks into a trap it expected to be a good move, and opens up again slowly while it keeps failing. The bar under each maze shows how open that agent is.',
    groups: [{ name: 'Fixed openness', open: 'slider' }, { name: 'Adaptive openness', open: 'adaptive' }],
    traps: true,
    controls: ['openness', 'size'],
    more: (
      <details>
        <summary>Does adapting always win? No.</summary>
        <p>No fixed openness is right everywhere. In 9 by 9 mazes, full openness is the best setting without traps and the worst with them:</p>
        <table className="results">
          <thead>
            <tr><th scope="col">Openness</th><th scope="col">No traps</th><th scope="col">Traps</th></tr>
          </thead>
          <tbody>
            {RESULTS.map(([name, plain, trapped]) => (
              <tr key={name}><th scope="row">{name}</th><td>{plain}%</td><td>{trapped}%</td></tr>
            ))}
          </tbody>
        </table>
        <p>That is the share of agents reaching the exit, averaged over all 600 rounds of 20 runs, so learning sooner counts.</p>
        <p>
          With traps, though, a fixed 0.05 is hard to beat, and at some sizes it finishes well ahead. In the last 60 rounds
          of 17 by 17 it reached the exit 74% of the time, against 53% for adapting. But that same 0.05 is the slowest way
          to share when there are no traps. The adaptive agents never had to be told which kind of maze they were in.
        </p>
      </details>
    ),
  },
];

const EMPTY = { d: '', n: 0, open: 1 };

function Demo({ scene }: { scene: Scene }) {
  const { groups, traps, controls } = scene;
  const [openness, setOpenness] = useState(0.5);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [running, setRunning] = useState(true);
  const [round, setRound] = useState(0);
  const [first, setFirst] = useState(EMPTY);
  const [second, setSecond] = useState(EMPTY);
  const trackFirst = useCallback((p: Population) => setFirst({ d: curve(p.history), n: p.history.length, open: p.openness }), []);
  const trackSecond = useCallback((p: Population) => setSecond({ d: curve(p.history), n: p.history.length, open: p.openness }), []);
  const finished = first.n >= ROUNDS && second.n >= ROUNDS;
  const sizes = traps ? TRAP_SIZES : SIZES;
  const adapting = groups.some((g) => g.open === 'adaptive');

  const maze = ({ name, open }: Group, track: (p: Population) => void, now: number) => (
    <div>
      <h3>{name}</h3>
      <p>{open === 'adaptive' ? `Average openness now ${now.toFixed(2)}` : `Openness ${(open === 'slider' ? openness : open).toFixed(2)}`}</p>
      <Mazes
        openness={open === 'adaptive' ? 1 : open === 'slider' ? openness : open}
        adaptive={open === 'adaptive'}
        traps={traps}
        bars={adapting}
        size={size}
        running={running}
        limit={ROUNDS}
        restartKey={round}
        label={name}
        onEpisode={track}
      />
    </div>
  );

  return (
    <>
      <h2>{scene.title}</h2>
      <p className="scene-text">{scene.text}</p>
      <ul className="maze-key" aria-label="How to read the mazes">
        <li><i className="dot" aria-hidden="true" />An agent</li>
        <li><i className="exit" aria-hidden="true" />The exit</li>
        {traps && <li><i className="trap" aria-hidden="true" />A trap, which ends the round</li>}
        <li><i className="known" aria-hidden="true" />Cells it has learned lead to the exit, brighter when closer</li>
      </ul>
      <div className="pair">
        {maze(groups[0], trackFirst, first.open)}
        {maze(groups[1], trackSecond, second.open)}
      </div>
      <div className="cafe-foot">
        <div className="cafe-controls">
          {controls.includes('openness') && (
            <>
              <label htmlFor="openness">{groups.find((g) => g.open === 'slider')!.name === 'Sharing' ? 'Openness' : 'Fixed openness'} <output>{openness.toFixed(2)}</output></label>
              <input id="openness" type="range" min="0.05" max="1" step="0.05" value={openness} onChange={(e) => setOpenness(+e.target.value)} />
            </>
          )}
          {controls.includes('size') && (
            <>
              <label htmlFor="size">Maze size <output>{size} by {size}</output></label>
              <input
                id="size"
                type="range"
                min={sizes[0]}
                max={sizes[sizes.length - 1]}
                step="2"
                value={size}
                aria-valuetext={`${size} by ${size} cells`}
                onChange={(e) => {
                  setSize(+e.target.value);
                  setRunning(true);
                }}
              />
            </>
          )}
          <p>
            <button
              className="go"
              onClick={() => {
                setRound(round + 1);
                setRunning(true);
              }}
            >
              Start over
            </button>{' '}
            {!finished && <button onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Keep going'}</button>}
          </p>
        </div>
        <figure>
          <svg viewBox="-44 0 660 222" role="img" aria-label={`Share of agents reaching the exit, round by round: ${groups[0].name} and ${groups[1].name}.`}>
            <path d="M0 20H600M0 105H600M0 190H600" stroke="#fff" strokeOpacity="0.3" />
            <g fill="#fff" fontSize="15">
              <text x="-8" y="25" textAnchor="end">All</text>
              <text x="-8" y="195" textAnchor="end">0</text>
              <text x="0" y="214">Round 1</text>
              <text x="600" y="214" textAnchor="end">{ROUNDS}</text>
            </g>
            <path d={first.d} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
            <path d={second.d} fill="none" stroke="var(--yellow)" strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <figcaption>
            Agents reaching the exit: <b className="line-second">{groups[1].name.toLowerCase()}</b> and{' '}
            <b className="line-first">{groups[0].name.toLowerCase()}</b>
          </figcaption>
        </figure>
      </div>
      {scene.more}
    </>
  );
}

export default function CoffeeShop() {
  const [current, setCurrent] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = SCENES[current];

  // A link such as /coffeeshop/#adapting opens that tab.
  useEffect(() => {
    const follow = () => {
      const i = SCENES.findIndex((s) => `#${s.id}` === window.location.hash);
      if (i >= 0) setCurrent(i);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const show = (i: number) => {
    setCurrent(i);
    window.history.replaceState(null, '', `#${SCENES[i].id}`);
  };
  const onKey = (e: KeyboardEvent) => {
    const last = SCENES.length - 1;
    const to = { ArrowRight: current === last ? 0 : current + 1, ArrowLeft: current === 0 ? last : current - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
    tabs.current[to]?.focus();
  };

  return (
    <>
      <section className="cafe">
        <div className="cafe-head">
          <h1>What if agents could choose who to listen to?</h1>
          <p>
            CoffeeShop is a multi-agent reinforcement learning framework where agents share what they learn. Here is the
            idea at its smallest: eight agents, each in its own copy of one maze.
          </p>
        </div>
        <div className="tabs" role="tablist" aria-label="Maze demos" onKeyDown={onKey}>
          {SCENES.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              role="tab"
              id={`tab-${s.id}`}
              aria-selected={i === current}
              aria-controls="demo"
              tabIndex={i === current ? 0 : -1}
              onClick={() => show(i)}
            >
              {s.tab}
            </button>
          ))}
        </div>
        <div id="demo" role="tabpanel" aria-labelledby={`tab-${scene.id}`}>
          <Demo key={scene.id} scene={scene} />
        </div>
      </section>

      <section className="prose">
        <h2>It’s a toy</h2>
        <p>
          This is simple table-based Q-learning in mazes built to make rewards rare. It illustrates the idea and is no
          evidence about CoffeeShop itself, which uses neural networks and has no published results yet.
        </p>
        <p>
          How long a round lasts shapes what you see. Give lone agents much longer rounds and they learn the way out by
          themselves. Make rounds much shorter and nobody finds the exit of a big maze, so there is nothing to share.
        </p>
      </section>

      <section className="prose">
        <h2>The problem: rare rewards</h2>
        <p>
          PPO is stable partly because it throws its experience away after each update. When useful rewards are rare,
          that is wasteful: one agent may stumble onto a breakthrough that the others never see. Sharing everything
          isn’t the answer either, because off-policy data can destabilize agents that were learning well.
        </p>
      </section>

      <section className="prose">
        <h2>How sharing works in CoffeeShop</h2>
        <ol>
          <li><b>Score.</b> A central critic measures how surprising each experience was, using its TD error.</li>
          <li><b>Keep the best.</b> A fixed-size buffer holds the highest-priority experiences, and older ones fade over time.</li>
          <li><b>Imitate, gently.</b> Agents learn from the top of the buffer by behavior cloning. Each agent’s openness, ω, scales how strongly.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Where it stands</h2>
        <dl>
          <dt>Built</dt>
          <dd>The critic, the priority buffer, a PPO agent, openness-weighted imitation, a population diversity metric, and wrappers for Overcooked, Crafter, NetHack and Melting Pot.</dd>
          <dt>Proposed in the paper draft</dt>
          <dd>Openness that each agent adjusts itself, rising with its own uncertainty (the third demo above uses a simpler rule), filtering by each agent’s average reward, and a “gossip factor” that cuts sharing when the whole population gets worse.</dd>
          <dt>Next</dt>
          <dd>Benchmark runs on Crafter and Overcooked against a plain PPO baseline. Alongside it, I’m developing AIsaac, an environment inspired by The Binding of Isaac.</dd>
        </dl>
        <p>
          <a href={`${GITHUB}/CoffeeShop`}>Code on GitHub</a> and{' '}
          <a href={`${GITHUB}/CoffeeShop/blob/master/COFFEESHOP.MD`}>the paper draft</a>
        </p>
      </section>
    </>
  );
}
