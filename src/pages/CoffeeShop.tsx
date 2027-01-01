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
    title: 'One agent’s lucky find can teach the rest',
    text: 'Agents earn a reward only at the exit, and wandering at random rarely gets them there before the round ends. When an agent does make it, a yellow trail shows what it has learned, growing backward from the exit toward the start. Agents that share can all learn from that one success.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 0.5 }],
    traps: false,
    controls: ['size'],
  },
  {
    id: 'when-it-hurts',
    tab: '2. When sharing hurts',
    title: 'Advice that helps one agent can trap another',
    text: 'This maze has two equally long routes to the exit. One has a trap for half of the agents, and the other has a trap for the rest, so a route that works for one agent can be a dead end for its neighbor. Openness sets how strongly agents learn from each other. When it’s high, they keep leading each other into traps. Try lowering it.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 'slider' }],
    traps: true,
    controls: ['openness'],
  },
  {
    id: 'adapting',
    tab: '3. Adapting',
    title: 'Letting each agent decide how much to listen',
    text: 'Adaptive agents set their own openness, shown by the bar under each maze. They start out fully open. When a move that looked promising leads into a trap, an agent cuts its openness in half, then gradually opens up again for as long as it keeps failing.',
    groups: [{ name: 'Fixed openness', open: 'slider' }, { name: 'Adaptive openness', open: 'adaptive' }],
    traps: true,
    controls: ['openness', 'size'],
    more: (
      <details>
        <summary>Does adapting always win?</summary>
        <p>Not always, because the right amount of openness depends on the maze. In the 9 by 9 mazes, full openness works best when
          there are no traps and worst when there are:</p>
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
        <p>Each figure is the share of agents that reached the exit, averaged over all 600 rounds of 20 runs, so groups that learn
          sooner score higher.</p>
        <p>
          In mazes with traps, a low fixed openness of 0.05 is hard to beat, and at some sizes it finishes well ahead. In the last
          60 rounds of the 17 by 17 mazes, those agents reached the exit 74% of the time, compared with 53% for adaptive agents.
          Without traps, though, 0.05 is the slowest way to share. The advantage of adapting is that nobody has to tell the
          agents which kind of maze they’re in.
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
      {/* The first scene doesn't explain openness yet, so it describes the groups in words. */}
      <p>
        {!controls.includes('openness')
          ? open === 0 ? 'Each agent learns only from itself' : 'Agents learn from each other’s finds'
          : open === 'adaptive' ? `Average openness now ${now.toFixed(2)}` : `Openness ${(open === 'slider' ? openness : open).toFixed(2)}`}
      </p>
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
        {traps && <li><i className="trap" aria-hidden="true" />A trap that ends the round</li>}
        <li><i className="known" aria-hidden="true" />The path it has learned, brighter near the exit</li>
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
            CoffeeShop is my framework for training groups of AI agents that learn from each other’s experience. This demo
            shrinks the idea down to eight agents, each solving its own copy of the same maze.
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
        <h2>What this demo can’t tell you</h2>
        <p>
          The demo uses simple, table-based Q-learning in mazes designed to make rewards rare. It’s there to illustrate the idea,
          and it isn’t evidence that CoffeeShop itself works. The framework uses neural networks, and I haven’t published any
          results for it yet.
        </p>
        <p>
          The length of a round also affects the outcome. With much longer rounds, agents learn the way out on their own. With
          much shorter ones, no agent ever finds the exit of a large maze, so there is nothing to share.
        </p>
      </section>

      <section className="prose">
        <h2>The problem with rare rewards</h2>
        <p>
          CoffeeShop’s agents train with PPO, a widely used algorithm that stays stable partly by discarding its experience after
          every update. When rewards are rare, that’s wasteful, because one agent may stumble onto a breakthrough that the
          others never see. Sharing everything isn’t the answer either, since learning from another agent’s experience can
          destabilize one that was doing well.
        </p>
      </section>

      <section className="prose">
        <h2>How sharing works in CoffeeShop</h2>
        <ol>
          <li><b>Score each experience.</b> A central critic measures how surprising it was, based on how far the outcome was from the critic’s prediction (the TD error).</li>
          <li><b>Keep the most useful ones.</b> A fixed-size buffer holds the highest-scoring experiences, and their priority fades as they age.</li>
          <li><b>Learn from them in moderation.</b> Agents imitate the experiences at the top of the buffer, a technique called behavior cloning. Each agent’s openness, ω, controls how strongly.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Where the project stands</h2>
        <dl>
          <dt>Built so far</dt>
          <dd>The critic, the priority buffer, a PPO agent, openness-weighted imitation, a population diversity metric, and wrappers for Overcooked, Crafter, NetHack and Melting Pot.</dd>
          <dt>Proposed in the paper draft</dt>
          <dd>Three ways to control sharing: openness that rises with an agent’s own uncertainty, a filter based on each agent’s average reward, and a “gossip factor” that reduces sharing when the whole population gets worse. The adaptive demo above uses a simpler rule of its own.</dd>
          <dt>Next</dt>
          <dd>Benchmarks on Crafter and Overcooked, compared with a plain PPO baseline. I’m also developing AIsaac, a training environment inspired by The Binding of Isaac.</dd>
        </dl>
        <p>
          See the <a href={`${GITHUB}/CoffeeShop`}>code on GitHub</a> or read{' '}
          <a href={`${GITHUB}/CoffeeShop/blob/master/COFFEESHOP.MD`}>the paper draft</a>.
        </p>
      </section>
    </>
  );
}
