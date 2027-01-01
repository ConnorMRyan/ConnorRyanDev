import { GITHUB } from '../../components/Layout';
import Note from './Note';

/** The 15 moves of the test maze: 0 up, 1 right, 2 down, 3 left. */
const MOVES = [1, 1, 2, 2, 3, 2, 2, 1, 1, 1, 0, 0, 1, 2, 2];
const PATH = MOVES.reduce<[number, number][]>(
  (path, m) => {
    const [x, y] = path[path.length - 1];
    return [...path, [x + [0, 1, 0, -1][m], y + [-1, 0, 1, 0][m]]];
  },
  [[0, 0]],
);
const LINE = PATH.map(([x, y], i) => `${i ? 'L' : 'M'}${x + 0.5} ${y + 0.5}`).join('');
const LAST = PATH.length - 2;

const PANELS = [
  { name: 'Most surprising', score: '0%', copied: (i: number) => i === LAST, text: 'All 32 picks were the last step' },
  { name: 'Random', score: '98%', copied: (i: number) => i <= LAST, text: '32 picks covered 13 of the 15 steps, on average' },
];

function Mazes() {
  return (
    <figure className="squares two">
      <div>
        {PANELS.map((p) => (
          <div key={p.name}>
            <svg viewBox="-0.1 -0.1 6.2 6.2" role="img" aria-label={`${p.name}: ${p.text}. Students reached the exit ${p.score} of the time.`}>
              <rect width="6" height="6" fill="var(--bg)" stroke="var(--text)" strokeWidth="0.06" />
              {PATH.slice(0, -1).map(([x, y], i) => p.copied(i) && (
                <rect key={i} x={x + 0.06} y={y + 0.06} width="0.88" height="0.88" fill="color-mix(in srgb, var(--mark) 45%, var(--bg))" />
              ))}
              <path d={LINE} fill="none" stroke="var(--text)" strokeWidth="0.09" strokeLinejoin="round" />
              <circle cx="0.5" cy="0.5" r="0.2" fill="var(--text)" />
              <rect x={PATH[LAST + 1][0] + 0.2} y={PATH[LAST + 1][1] + 0.2} width="0.6" height="0.6" fill="var(--red)" />
            </svg>
            <p><b>{p.score}</b> {p.name}</p>
            <p>{p.text}</p>
          </div>
        ))}
      </div>
      <figcaption>
        The maze’s one safe path, from the dot to the red exit. Blue cells are the teacher’s steps that each rule picks from. The
        percentage is how often students then reached the exit, averaged over 10 runs.
      </figcaption>
    </figure>
  );
}

const POOLS = [
  { name: 'Only the teacher’s steps', surprise: '0%', random: '98%', rule: '98%' },
  { name: 'Everyone’s steps', surprise: '0%', random: '69%', rule: '98%' },
];

export default function FinishLine() {
  return (
    <Note
      path="/notes/finish-line/"
      lead="CoffeeShop’s agents learn by copying each other’s most valuable moments. In its first tests, three students copied a perfect teacher and never once learned the way, because every moment they were given was the same one."
      figure={<Mazes />}
    >
      <h2>A maze you can’t solve by luck</h2>
      <p>
        <a href="/coffeeshop/">CoffeeShop</a> is my framework for AI agents that share what they learn. The test maze has one safe
        path, 15 moves long. Any wrong step ends the attempt, and the only reward is at the exit, so random moves would get there
        about once in a billion tries.
      </p>
      <p>
        One scripted agent, the teacher, always plays the right moves. Three students start from nothing. They can’t find the
        exit alone, so whatever they learn has to come from what’s shared with them.
      </p>

      <h2>Why surprise looked like a good guide</h2>
      <p>
        My original rule shared the 32 most surprising steps, the ones where the result was furthest from what a central critic
        expected. It’s a sensible idea, because a surprise is often where there’s something to learn.
      </p>
      <pre tabIndex={0} role="region" aria-label="The original picking rule"><code>{`heapq.nlargest(32, storage, key=effective_priority)`}</code></pre>
      <p>
        In this maze, though, only one step is ever followed by a reward: the last one. The teacher walks the path over and over, so
        the memory holds many copies of that step, and the top 32 were all that same moment. Students learned what to do beside the
        exit and nothing about how to get there.
      </p>

      <h2>Changing one thing</h2>
      <p>
        With only the teacher’s steps in the memory, the rule was swapped for picking 32 steps at random. Nothing else changed.
        Students went from reaching the exit 0% of the time to 98%.
      </p>
      <p>
        That shows how bad the original choice was, and no more than that. Random picking looks perfect here because a teacher that
        never makes a mistake has nothing bad to share.
      </p>

      <h2>When everyone shares</h2>
      <p>
        In real use, every agent adds to the same memory, including the ones that are still getting it wrong. So the
        replacement rule asks a different question: how much better did things go from this step on than the critic expected?
      </p>
      <pre tabIndex={0} role="region" aria-label="The new score"><code>{`score = max(0, G - V(s))`}</code></pre>
      <p>
        G is the reward collected from that step to the end of the attempt, with later rewards counting slightly less, and V(s) is
        what the critic expected. Every step on the way to a success can now earn credit, and a step that led to a letdown gets none.
        Steps are then drawn at random, with higher scores more likely. They’re still single steps, not whole routes.
      </p>
      <figure>
        <table className="sides">
          <thead>
            <tr><th scope="col">What’s in the memory</th><th scope="col">Most surprising</th><th scope="col">Random</th><th scope="col">New rule</th></tr>
          </thead>
          <tbody>
            {POOLS.map((r) => (
              <tr key={r.name}><th scope="row">{r.name}</th><td>{r.surprise}</td><td>{r.random}</td><td>{r.rule}</td></tr>
            ))}
          </tbody>
        </table>
        <figcaption>How often students reached the exit, averaged over 10 runs with the same settings and the same amount of practice.</figcaption>
      </figure>
      <p>
        Here the new rule earns its place. Random picking also copies the students’ mistakes, and its runs ranged from 47% to 90%.
        The gap grows with distance: across ten other mazes with 30-step paths, random picking fell to 1% while the new rule
        reached 94%.
      </p>

      <h2>Was surprise the problem, or the top 32?</h2>
      <p>
        Both, in different ways. Drawing steps in proportion to their surprise, instead of always taking the top 32, was enough to
        reach 96% from the teacher’s steps alone. Once everyone’s steps were mixed in, it went back to 0%. Surprise can’t tell good news from
        bad, so about a third of what it copied by the end was wrong.
      </p>
      <p>
        A better score didn’t rescue the top 32, either. Always taking the 32 highest under the new score also got 0%
        with everyone sharing, because the picks were still nearly all alike.
      </p>

      <h2>Limitations</h2>
      <ul>
        <li>These are toy mazes, and this is a diagnosis of one rule in one project. Systems that replay surprising experiences usually draw them in proportion, and don’t always take the top.</li>
        <li>Students have to copy strongly. Openness sets how strongly, and these results use 0.8. At the default of 0.2, the new rule averaged only 2% in the same amount of practice. CoffeeShop has since made its agents copy four times as fast, and <a href={`${GITHUB}/CoffeeShop/blob/d662a513d27e61601c9a1a57fc67752141bf1b64/results/openness.md`}>the default now reaches 98% too</a>.</li>
        <li>The teacher is scripted and perfect, so much of this is filtering out noise. Agents that all start from nothing are a harder test.</li>
      </ul>

      <h2>What I’d do next time</h2>
      <p>
        Look at what’s being shared before looking at the score. The success rate only said that sharing didn’t work. Listing the 32
        picks showed why straight away: they were 32 copies of one step.
      </p>
      <p>
        See <a href={`${GITHUB}/CoffeeShop/blob/a5e037799594f0736e72376ea1ca3a886cc5de43/results/fix_ablation.md`}>the full results</a>,{' '}
        <a href={`${GITHUB}/CoffeeShop/blob/a5e037799594f0736e72376ea1ca3a886cc5de43/experiments/fix_ablation.py`}>the experiment</a> and{' '}
        <a href={`${GITHUB}/CoffeeShop/blob/78e36ed/core_marl/experience_buffer.py`}>the original rule</a> on GitHub.
      </p>
    </Note>
  );
}
