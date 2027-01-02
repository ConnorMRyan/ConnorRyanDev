import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { GITHUB } from '../components/Layout';
import MazeBuilder from '../components/MazeBuilder';
import Mazes from '../components/Mazes';
import { DEFAULT_SIZE, SIZES, TRAP_SIZES, type Maze, type Population } from '../live/sharing';
import ProjectFrame from '../components/ProjectFrame';

const ROUNDS = 600;
const SMOOTH = 15;
/** The round when one agent starts lying, late enough that most groups have learned the way out. */
const LIAR_FROM = 400;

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
  /** Agents copy one teacher at a time, and only if it pays off. */
  trust?: boolean;
  /** Agents choose which advice to take by how those moves went for them. */
  picky?: boolean;
  /** A line on how the group works, in place of its openness. */
  how?: string;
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
  /** One agent turns into a liar partway through. */
  liar?: boolean;
  /** Maze size to start with, if not the usual one. */
  size?: number;
  /** Show the maze builder. */
  builder?: boolean;
}

const SCENES: Scene[] = [
  {
    id: 'why-share',
    tab: '1. Why share',
    title: 'Alone they’re lost. Together they solve it.',
    text: 'The only reward is at the exit, and finding it takes real luck. Once one sharing agent gets there, the whole group learns from it, and you can watch the yellow trail race backward from the exit to the start. In 20 test runs, sharing agents finished by solving the 9 by 9 maze 95% of the time. Agents on their own managed 1%.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 0.5 }],
    traps: false,
    controls: ['size'],
  },
  {
    id: 'adapting',
    tab: '2. Adapting',
    title: 'Agents that learn when to listen',
    text: 'Now there are two routes to the exit, and each one is trapped for half of the agents, so good advice for one can hurt another. Openness sets how strongly agents learn from each other, and the adaptive ones set their own, shown by the bar under each maze. When a promising move leads into a trap, an adaptive agent cuts its openness in half, then opens up again while it’s still struggling. Averaged over whole runs of the 9 by 9 maze, they beat every fixed setting tested, and nobody had to tell them the traps were there.',
    groups: [{ name: 'Fixed openness', open: 'slider' }, { name: 'Adaptive openness', open: 'adaptive' }],
    traps: true,
    controls: ['openness', 'size'],
    more: (
      <details>
        <summary>See the numbers</summary>
        <p>The best fixed setting depends on the maze. Full openness is unbeaten without traps and comes last with them, while
          adaptive agents lead or tie in both. Here are the 9 by 9 results:</p>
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
          Adapting doesn’t win at every size. In 17 by 17 mazes with traps, a fixed 0.05 finished at 74%, compared with 53% for
          adaptive agents. But 0.05 is also the slowest way to share when there are no traps, and adaptive agents never need to
          be told which kind of maze they’re in. Round length matters too: with much longer rounds, agents can learn the way
          out on their own.
        </p>
      </details>
    ),
  },
  {
    id: 'picking-advice',
    tab: '3. Picking advice',
    title: 'Don’t listen less. Listen to what works for you.',
    text: 'In bigger trap mazes, adaptive agents often get stuck. Whichever route is found first fills the group’s shared memory, and the half that it traps keep being sent back into it. Openness can only turn all advice up or down. These agents stay fully open and choose between tips instead: they ignore any move that has ever trapped them, and put the moves from their own latest way out first.',
    groups: [
      { name: 'Adaptive openness', open: 'adaptive', how: 'Agents change how much they listen' },
      { name: 'Picking advice', open: 1, picky: true, how: 'Agents choose which tips to take' },
    ],
    traps: true,
    controls: ['size'],
    size: 17,
    more: (
      <details>
        <summary>See the numbers</summary>
        <p>
          These are the last 50 of 600 rounds. In 20 runs of the 17 by 17 maze, 99.7% of the agents that pick their advice got out, compared
          with 53% of adaptive agents. In 16 more runs at each of the 13 sizes, picking finished ahead or level at every one.
        </p>
        <p>
          It isn’t perfect. In the mazes 19, 27 and 31 cells wide, 63% to 88% got out. Agents also never retry a tip that trapped them,
          which would be a problem if the traps could move.
        </p>
      </details>
    ),
  },
  {
    id: 'when-it-hurts',
    tab: '4. When sharing hurts',
    title: 'Advice that helps one agent can trap another',
    text: 'Here the sharing agents can’t adapt, and the perfect route for one is a dead end for its neighbor. You set their openness. Turn it up and they lead each other straight into traps. Turn it down and some of them recover. Then try a bigger maze, where agents on their own rarely get out and even flawed advice beats none.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 'slider' }],
    traps: true,
    controls: ['openness', 'size'],
  },
  {
    id: 'who-to-trust',
    tab: '5. Who to trust',
    title: 'One agent starts lying. Who falls for it?',
    text: `At round ${LIAR_FROM}, one agent turns. It claims it gets out every time and passes off bad moves as the way to the exit. Agents that trust everyone follow it and forget what they knew. With earned trust, an agent copies one teacher at a time, only if that teacher claims to be doing better, and drops it if copying doesn’t pay off. By round ${LIAR_FROM} most of them know the way out, so they have no reason to listen.`,
    groups: [{ name: 'Trusting everyone', open: 'slider' }, { name: 'Earned trust', open: 'slider', trust: true }],
    traps: false,
    controls: ['openness', 'size'],
    liar: true,
    size: 7,
    more: (
      <details>
        <summary>See the numbers</summary>
        <p>
          These are averages from 20 runs of the 7 by 7 maze at openness 0.5. Before the lies, 89% of the agents that trust everyone got
          out, and 82% of those with earned trust. In the last 150 rounds, it was 5% and 94%. The liar isn’t counted.
        </p>
        <p>
          Earned trust has costs. Agents learn a little slower with one teacher at a time, and someone honest has to succeed
          first. With a liar from round 1 in the 9 by 9 maze, neither group got out. Bigger mazes blunt the lies, probably because longer
          rounds give agents time to unlearn them. Turn up the openness to make the lies stick.
        </p>
      </details>
    ),
  },
  {
    id: 'build',
    tab: '6. Build a maze',
    title: 'Draw a maze and see who gets out',
    text: 'Now it’s your turn. Draw winding corridors, leave it wide open or start from a random maze, and see when sharing makes a difference.',
    groups: [{ name: 'On their own', open: 0 }, { name: 'Sharing', open: 'slider' }],
    traps: false,
    controls: ['openness', 'size'],
    builder: true,
  },
];

const EMPTY = { d: '', n: 0, open: 1 };

function Demo({ scene }: { scene: Scene }) {
  const { groups, traps, controls } = scene;
  const [openness, setOpenness] = useState(0.5);
  const [size, setSize] = useState(scene.size ?? DEFAULT_SIZE);
  const [custom, setCustom] = useState<Maze>();
  const [running, setRunning] = useState(true);
  const [round, setRound] = useState(0);
  const [first, setFirst] = useState(EMPTY);
  const [second, setSecond] = useState(EMPTY);
  const trackFirst = useCallback((p: Population) => setFirst({ d: curve(p.history), n: p.history.length, open: p.openness }), []);
  const trackSecond = useCallback((p: Population) => setSecond({ d: curve(p.history), n: p.history.length, open: p.openness }), []);
  const [alone, setAlone] = useState(EMPTY);
  const trackAlone = useCallback((p: Population) => setAlone({ d: curve(p.history), n: p.history.length, open: 0 }), []);
  // Every chart shows agents on their own. Where no group is, they run without being drawn.
  const hidden = groups.every((g) => g.open !== 0);
  const finished = first.n >= ROUNDS && second.n >= ROUNDS && (!hidden || alone.n >= ROUNDS);
  const sizes = traps ? TRAP_SIZES : SIZES;
  const adapting = groups.some((g) => g.open === 'adaptive');

  const maze = ({ name, open, trust, picky, how }: Group, track: (p: Population) => void, now: number, onAlone?: (p: Population) => void) => (
    <div>
      <h3>{name}</h3>
      {/* The first scene doesn't explain openness yet, so it describes the groups in words. */}
      <p>
        {how ?? (!controls.includes('openness')
          ? open === 0 ? 'Each agent learns only from itself' : 'Agents learn from each other’s finds'
          : open === 'adaptive' ? `Average openness now ${now.toFixed(2)}` : `Openness ${(open === 'slider' ? openness : open).toFixed(2)}`)}
      </p>
      <Mazes
        openness={open === 'adaptive' ? 1 : open === 'slider' ? openness : open}
        adaptive={open === 'adaptive'}
        traps={traps}
        picky={picky}
        bars={adapting && controls.includes('openness')}
        liarFrom={scene.liar ? LIAR_FROM : undefined}
        trust={trust}
        size={size}
        custom={custom}
        running={running}
        limit={ROUNDS}
        restartKey={round}
        label={name}
        onEpisode={track}
        onAlone={onAlone}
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
        {scene.liar && <li><i className="liar" aria-hidden="true" />The liar</li>}
        <li><i className="known" aria-hidden="true" />The path it has learned, brighter near the exit</li>
      </ul>
      {scene.builder && (
        <MazeBuilder
          key={size}
          size={size}
          onChange={(m) => {
            setCustom(m);
            setRunning(true);
          }}
        />
      )}
      <div className="pair">
        {maze(groups[0], trackFirst, first.open, hidden ? trackAlone : undefined)}
        {maze(groups[1], trackSecond, second.open)}
      </div>
      <div className="cafe-foot">
        <div className="cafe-controls">
          {controls.includes('openness') && (
            <>
              <label htmlFor="openness">{adapting ? 'Fixed openness' : 'Openness'} <output>{openness.toFixed(2)}</output></label>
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
                  setCustom(undefined);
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
          <svg viewBox="-44 0 660 222" role="img" aria-label={`Share of agents reaching the exit, round by round: ${hidden ? 'On their own, ' : ''}${groups[0].name} and ${groups[1].name}.`}>
            <path d="M0 20H600M0 105H600M0 190H600" stroke="#fff" strokeOpacity="0.3" />
            {scene.liar && <path d={`M${((LIAR_FROM / ROUNDS) * 600).toFixed(0)} 20V190`} stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />}
            <g fill="#fff" fontSize="15">
              {scene.liar && <text x={(LIAR_FROM / ROUNDS) * 600} y="214" textAnchor="middle">The lies start</text>}
              <text x="-8" y="25" textAnchor="end">All</text>
              <text x="-8" y="195" textAnchor="end">0</text>
              <text x="0" y="214">Round 1</text>
              <text x="600" y="214" textAnchor="end">{ROUNDS}</text>
            </g>
            {hidden && <path d={alone.d} fill="none" stroke="var(--alone)" strokeWidth="4" strokeDasharray="11 6" strokeLinejoin="round" />}
            <path d={first.d} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
            <path d={second.d} fill="none" stroke="var(--yellow)" strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <figcaption>
            Agents reaching the exit: <b className="line-second">{groups[1].name.toLowerCase()}</b>{hidden ? ', ' : ' and '}
            <b className="line-first">{groups[0].name.toLowerCase()}</b>
            {hidden && <> and <b className="line-alone">on their own</b></>}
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
    <ProjectFrame name="CoffeeShop">
      <section className="cafe">
        <div className="cafe-head">
          <h1>What if agents could choose who to listen to?</h1>
          <p>
            CoffeeShop is my framework for AI agents that learn together. Each one explores on its own, shares its biggest discoveries and
            learns from everyone else’s. Here’s the idea in action, with eight agents taking on a maze live.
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
          <li><b>Score each experience.</b> A central critic measures how much better things went from there on than it expected, so the whole way to a success gets credit.</li>
          <li><b>Keep the most useful ones.</b> A fixed-size buffer holds the highest-scoring experiences, and their scores fade as they age.</li>
          <li><b>Learn from them in moderation.</b> Agents imitate experiences drawn from the buffer, favoring high scores. The technique is called behavior cloning. Each agent’s openness, ω, controls how strongly.</li>
        </ol>
      </section>

      <section className="prose" id="results">
        <h2>What the first tests show</h2>
        <p>The mazes above use simple table-based learning. These tests use neural networks trained with PPO, and the results are mixed.</p>
        <dl>
          <dt>Sharing can pass on a skill</dt>
          <dd>In a small maze with one safe path, three agents learned the way from one that already knew it. Sharing took them from 0% to 98%. Copying strength matters, too: the original default was so gentle that they averaged 2%, so CoffeeShop now copies four times as fast by default and reaches 98% that way as well. <a href="/notes/finish-line/">Choosing what to share made the difference</a>.</dd>
          <dt>In Overcooked, it depends on the kitchen</dt>
          <dd>In a kitchen where neither cook can score alone, agents that shared whole routes averaged 59 points. Agents that relearned only from their own best steps averaged 33. In an easier kitchen the order flipped: 66 points with sharing and 135 without it. Each average covers ten runs. I haven’t tested why the kitchens differ.</dd>
          <dt>In Crafter, copying everyone hurt</dt>
          <dd>Crafter is a small survival game where agents gather, build and fight. Over a million steps each, agents that shared scored 3.7. Agents that relearned only from their own experience scored 4.9, and agents that did neither scored 5.1. Each figure averages five runs. The likely cause is that copying four players at once blurs their habits together: agents that shared ended up close to choosing at random. I looked for that after seeing the scores, so it’s a strong hint and not proof. <a href={`${GITHUB}/CoffeeShop/blob/92c883f/results/crafter_sharing.md`}>See the full results</a>.</dd>
          <dt>Choosing whom to trust undid the harm</dt>
          <dd>With earned trust, an agent copies one peer at a time, and only a peer that is doing better. In Crafter those agents scored 5.2, against 5.0 for agents that relearned only from their own experience, again over five runs each. That gap is small enough to be luck, so sharing still isn’t proven to help there. Copying everyone scored 3.7 on a slightly earlier version of the code. Earned trust is now CoffeeShop’s default wherever each agent plays its own game. <a href={`${GITHUB}/CoffeeShop/blob/b809e0c/results/crafter_gate.md`}>See the full results</a>.</dd>
          <dt>A gate needed one rule removed</dt>
          <dd>CoffeeShop also has a gate: an agent copies a peer only at something that peer is measurably better at, and only while copying pays off. In a small world where nobody is ahead, copying everyone scored 68%, the gate scored 89% and agents that never copied scored 94%. Where one agent knew the way, the gate passed it on just as well as copying everyone did, 61% each. It isn’t a cure-all: copying everyone did better in a trap maze, 57% to 44%. These are averages over 16 runs in toy worlds. In Crafter it first scored 4.7, below the 5.0 for relearning alone, because it counted a single lucky success as being ahead and rarely closed. Without that rule it scored 5.0, level with relearning alone. See the <a href={`${GITHUB}/CoffeeShop/blob/01081a7/results/gate.md`}>small worlds</a> and the <a href={`${GITHUB}/CoffeeShop/blob/b809e0c/results/crafter_gate.md`}>Crafter runs</a>.</dd>
          <dt>One bad agent can spoil it</dt>
          <dd>When one agent lied about its rewards, the two safeguards in the paper draft didn’t reliably stop it. Trusting others only when copying them pays off worked better, but it gives up too early on skills that are slow to learn. In later tests the gate beat it against a liar that joined halfway, 54% to 45%, but lost badly against one that was there from the start, 4% to 36%.</dd>
          <dt>Learned openness mostly guards against late lies</dt>
          <dd>The paper’s idea is that agents do better when each one sets its own openness from how unsure it is. As first written, that rule lost to the best fixed setting. Made ten times faster, it won on average over five maze tests, finishing at 88% against 61%, but only because agents had stopped listening by the time a liar turned up. In a trap maze, a fixed setting did better, 93% to 65%. Lowering everyone’s openness on a set schedule stopped late lies just as well. <a href={`${GITHUB}/CoffeeShop/blob/master/results/learned_openness.md`}>See the full results</a>.</dd>
        </dl>
      </section>

      <section className="prose">
        <h2>Where the project stands</h2>
        <dl>
          <dt>Built so far</dt>
          <dd>The critic, the priority buffer, a PPO agent, openness-weighted imitation, several defenses against bad agents, the gate, a population diversity metric, and wrappers for Overcooked, Crafter, NetHack and Isaac-RL.</dd>
          <dt>Still to prove</dt>
          <dd>The main claim in the paper draft: that agents do better when openness rises with their own uncertainty than when it’s fixed. The first test, in small mazes, gives it only narrow support, and it hasn’t been compared in a bigger world yet. Crafter has tested only a fixed openness. The adaptive demo above uses a simpler rule of its own.</dd>
          <dt>Next</dt>
          <dd>Find out why sharing helps in one Overcooked kitchen and not the other. I’m also building <a href="/isaac-rl/">Isaac-RL</a>, a fast JAX and Rust dungeon testbed for long-horizon exploration and cross-engine transfer.</dd>
        </dl>
        <p>
          See the <a href={`${GITHUB}/CoffeeShop`}>code on GitHub</a> or read{' '}
          <a href={`${GITHUB}/CoffeeShop/blob/master/COFFEESHOP.MD`}>the paper draft</a>.
        </p>
      </section>
    </ProjectFrame>
  );
}
