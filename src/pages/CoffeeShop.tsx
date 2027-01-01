import { useCallback, useState } from 'react';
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

export default function CoffeeShop() {
  const [openness, setOpenness] = useState(0.5);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [running, setRunning] = useState(true);
  const [round, setRound] = useState(0);
  const [traps, setTraps] = useState(true);
  const [alone, setAlone] = useState({ d: '', n: 0 });
  const [fixed, setFixed] = useState({ d: '', n: 0 });
  const [adaptive, setAdaptive] = useState({ d: '', n: 0, open: 1, lowest: 1 });

  const trackAlone = useCallback((p: Population) => setAlone({ d: curve(p.history), n: p.history.length }), []);
  const trackFixed = useCallback((p: Population) => setFixed({ d: curve(p.history), n: p.history.length }), []);
  const trackAdaptive = useCallback(
    (p: Population) => setAdaptive({ d: curve(p.history), n: p.history.length, open: p.openness, lowest: p.lowest }),
    [],
  );
  const finished = [alone, fixed, adaptive].every((g) => g.n >= ROUNDS);
  const sizes = traps ? TRAP_SIZES : SIZES;
  const shared = { running, limit: ROUNDS, size, traps, bars: true, restartKey: round };
  const restart = () => {
    setRound(round + 1);
    setRunning(true);
  };

  return (
    <>
      <section className="cafe">
        <div className="cafe-head">
          <h1>What if agents could choose who to listen to?</h1>
          <p>
            CoffeeShop is a multi-agent reinforcement learning framework. Agents train on their own, post what they
            learned to a shared pool, and take in other agents’ experience according to how open they are. Here is the
            idea at its smallest: the same maze, learned alone, learned together, and learned by agents that decide how far to trust each other.
          </p>
        </div>
        <ul className="maze-key" aria-label="How to read the mazes">
          <li>
            <i className="dot" aria-hidden="true" />
            <p><b>Blue dot</b> An agent. There are eight, each in its own copy of the same maze.</p>
          </li>
          <li>
            <i className="exit" aria-hidden="true" />
            <p><b>Red square</b> The exit, and the only place that pays a reward.</p>
          </li>
          {traps && (
            <li>
              <i className="trap" aria-hidden="true" />
              <p><b>Crossed square</b> A trap. Stepping on it ends the round.</p>
            </li>
          )}
          <li>
            <i className="known" aria-hidden="true" />
            <p>
              <b>Yellow squares</b> Cells this agent has learned lead to the exit. Brighter means it expects to get
              there sooner. White means it hasn’t learned that yet.
            </p>
          </li>
        </ul>
        <p className="maze-watch">
          {traps ? (
            <>
              Two routes lead out, equally long. One is trapped for half the agents, and the other for the rest. So a tip
              that’s true for one agent sends its neighbor into a trap. Too much listening spreads the wrong route, and
              too little means learning everything the hard way.
            </>
          ) : (
            <>
              Watch the yellow grow backward from the exit. An agent first learns that the cell beside the exit is good,
              then the cell before that, until the trail reaches the start and it can walk straight out.
            </>
          )}
        </p>
        <div className="trio">
          <div>
            <h2>On their own</h2>
            <p>Openness stays at 0</p>
            <Mazes {...shared} openness={0} label="On their own" onEpisode={trackAlone} />
          </div>
          <div>
            <h2>Fixed openness</h2>
            <p>Openness stays at {openness.toFixed(2)}</p>
            <Mazes {...shared} openness={openness} label="Fixed openness" onEpisode={trackFixed} />
          </div>
          <div>
            <h2>Adaptive openness</h2>
            <p>Average {adaptive.open.toFixed(2)} now, {adaptive.lowest.toFixed(2)} at its lowest</p>
            <Mazes {...shared} openness={1} adaptive label="Adaptive openness" onEpisode={trackAdaptive} />
          </div>
        </div>
        <div className="cafe-foot">
          <div className="cafe-controls">
            <label className="check">
              <input
                id="traps"
                type="checkbox"
                checked={traps}
                onChange={(e) => {
                  setTraps(e.target.checked);
                  setSize(Math.max(size, TRAP_SIZES[0]));
                  setRunning(true);
                }}
              />
              Traps that differ between agents
            </label>
            <label htmlFor="openness">Fixed openness <output>{openness.toFixed(2)}</output></label>
            <input id="openness" type="range" min="0.05" max="1" step="0.05" value={openness} onChange={(e) => setOpenness(+e.target.value)} />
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
            <p>
              <button className="go" onClick={restart}>Start over</button>{' '}
              {!finished && <button onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Keep going'}</button>}
            </p>
            <p className="note">
              The white bar under each maze is how open that agent is right now. An adaptive agent starts fully open. It halves its openness each time it walks into a trap it expected to
              be a good move, and opens up again slowly while it keeps failing. Changing the traps or the maze size starts
              everyone over.
            </p>
          </div>
          <figure>
            <svg viewBox="-44 0 660 222" role="img" aria-label="Share of agents reaching the exit, round by round, for each of the three groups.">
              <path d="M0 20H600M0 105H600M0 190H600" stroke="#fff" strokeOpacity="0.3" />
              <g fill="#fff" fontSize="15">
                <text x="-8" y="25" textAnchor="end">All</text>
                <text x="-8" y="195" textAnchor="end">0</text>
                <text x="0" y="214">Round 1</text>
                <text x="600" y="214" textAnchor="end">{ROUNDS}</text>
              </g>
              <path d={alone.d} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
              <path d={fixed.d} fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round" />
              <path d={adaptive.d} fill="none" stroke="var(--yellow)" strokeWidth="4" strokeLinejoin="round" />
            </svg>
            <figcaption>
              Agents reaching the exit: <b className="line-adaptive">adaptive</b>, <b className="line-fixed">fixed</b> and{' '}
              <b>on their own</b>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="prose">
        <h2>What the toy shows, and what it doesn’t</h2>
        <p>
          No fixed openness is right everywhere. In the 9 by 9 mazes, full openness is the best setting without traps and
          the worst with them:
        </p>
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
        <p>
          That is the share of agents reaching the exit, averaged over all 600 rounds of 20 runs, so learning sooner
          counts.
        </p>
        <p>
          Adapting isn’t magic. With traps, a fixed 0.05 is hard to beat, and at some sizes it finishes well ahead. In the
          last 60 rounds of 17 by 17 it reached the exit 74% of the time, against 53% for adapting. But that same 0.05 is
          the slowest way to share when there are no traps. The adaptive agents never had to be told which kind of maze they were in.
        </p>
        <p>
          How long a round lasts shapes all of this too. Give lone agents much longer rounds and they learn the way out
          by themselves. Make rounds much shorter and nobody finds the exit of a big maze, so there is nothing to share.
        </p>
        <p>
          This is simple table-based Q-learning in a maze built to make rewards rare. It is an illustration of the idea
          and no evidence about CoffeeShop itself, which uses neural networks and has no published results yet.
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
          <dd>Openness that each agent adjusts itself, rising with its own uncertainty (the demo above uses a simpler rule), filtering by each agent’s average reward, and a “gossip factor” that cuts sharing when the whole population gets worse.</dd>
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
