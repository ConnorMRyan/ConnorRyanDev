import { useCallback, useState } from 'react';
import { GITHUB } from '../components/Layout';
import Mazes from '../components/Mazes';
import { DEFAULT_SIZE, SIZES, type Population } from '../live/sharing';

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

export default function CoffeeShop() {
  const [openness, setOpenness] = useState(0.5);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [running, setRunning] = useState(true);
  const [round, setRound] = useState(0);
  const [alone, setAlone] = useState({ d: '', n: 0 });
  const [together, setTogether] = useState({ d: '', n: 0 });

  const trackAlone = useCallback((p: Population) => setAlone({ d: curve(p.history), n: p.history.length }), []);
  const trackTogether = useCallback((p: Population) => setTogether({ d: curve(p.history), n: p.history.length }), []);
  const finished = alone.n >= ROUNDS && together.n >= ROUNDS;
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
            idea at its smallest: the same maze, learned alone and learned together.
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
          <li>
            <i className="known" aria-hidden="true" />
            <p>
              <b>Yellow squares</b> Cells this agent has learned lead to the exit. Brighter means it expects to get
              there sooner. White means it hasn’t learned that yet.
            </p>
          </li>
        </ul>
        <p className="maze-watch">
          Watch the yellow grow backward from the exit. An agent first learns that the cell beside the exit is good, then
          the cell before that, until the trail reaches the start and it can walk straight out.
        </p>
        <div className="pair">
          <div>
            <h2>On their own</h2>
            <Mazes openness={0} running={running} limit={ROUNDS} size={size} restartKey={round} label="On their own" onEpisode={trackAlone} />
          </div>
          <div>
            <h2>Sharing surprises</h2>
            <Mazes openness={openness} running={running} limit={ROUNDS} size={size} restartKey={round} label="Sharing surprises" onEpisode={trackTogether} />
          </div>
        </div>
        <div className="cafe-foot">
          <div className="cafe-controls">
            <label htmlFor="openness">Openness <output>{openness.toFixed(2)}</output></label>
            <input id="openness" type="range" min="0.05" max="1" step="0.05" value={openness} onChange={(e) => setOpenness(+e.target.value)} />
            <label htmlFor="size">Maze size <output>{size} by {size}</output></label>
            <input
              id="size"
              type="range"
              min={SIZES[0]}
              max={SIZES[SIZES.length - 1]}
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
            <p className="note">Openness sets how strongly the sharing agents learn from each other’s finds. Changing the maze size
              starts both groups over.</p>
          </div>
          <figure>
            <svg viewBox="-44 0 660 222" role="img" aria-label="Share of agents reaching the exit, round by round, alone and sharing.">
              <path d="M0 20H600M0 105H600M0 190H600" stroke="#fff" strokeOpacity="0.3" />
              <g fill="#fff" fontSize="15">
                <text x="-8" y="25" textAnchor="end">All</text>
                <text x="-8" y="195" textAnchor="end">0</text>
                <text x="0" y="214">Round 1</text>
                <text x="600" y="214" textAnchor="end">{ROUNDS}</text>
              </g>
              <path d={together.d} fill="none" stroke="var(--yellow)" strokeWidth="4" strokeLinejoin="round" />
              <path d={alone.d} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
            </svg>
            <figcaption>
              Agents reaching the exit: <b className="together">sharing</b> and <b>on their own</b>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="prose">
        <h2>What the toy shows, and what it doesn’t</h2>
        <p>
          I ran each maze size 20 times for 600 rounds. By the end, agents sharing at 0.5 openness reached the exit 92 to
          100% of the time. Agents on their own managed about half in the smallest maze, under 10% in the next, and almost
          none after that. In the biggest maze openness matters more: 70% at 0.05, against 92% at 0.5.
        </p>
        <p>
          Rounds also get longer as the maze grows, and that choice shapes the result. Give lone agents much longer rounds
          and they all learn the way out too. Make rounds much shorter and nobody finds the exit of a big maze, so there
          is nothing to share.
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
          <dd>Openness that each agent adjusts itself, rising with its own uncertainty, filtering by each agent’s average reward, and a “gossip factor” that cuts sharing when the whole population gets worse.</dd>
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
