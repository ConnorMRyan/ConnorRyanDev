import { GITHUB } from '../../components/Layout';
import Note from './Note';

/** Searches out of 20 that hit the target. Seeds 500 to 519, 18 districts, all starting from the same 9-9 map. */
const RESULTS = [
  { target: 2, short: 0, wins: 0, near: 19 },
  { target: 4, short: 0, wins: 10, near: 20 },
  { target: 6, short: 0, wins: 20, near: 20 },
  { target: 9, short: 19, wins: 20, near: 20 },
  { target: 12, short: 0, wins: 20, near: 20 },
  { target: 13, short: 0, wins: 12, near: 20 },
  { target: 14, short: 0, wins: 1, near: 18 },
];

const cell = (n: number) => (
  <td className={n >= 13 ? 'deep' : ''} style={{ background: n ? `color-mix(in oklab, var(--blue) ${n * 5}%, #e3eafa)` : undefined }}>{n}</td>
);

function Table() {
  return (
    <figure>
      <table className="heat compare">
        <thead>
          <tr>
            <th scope="col">Districts blue should win</th>
            <th scope="col">Near misses, 300 moves</th>
            <th scope="col">Wins only, 3 million</th>
            <th scope="col">Near misses, 3 million</th>
          </tr>
        </thead>
        <tbody>
          {RESULTS.map((r) => (
            <tr key={r.target}><th scope="row">{r.target} of 18</th>{cell(r.short)}{cell(r.wins)}{cell(r.near)}</tr>
          ))}
        </tbody>
      </table>
      <figcaption>Searches out of 20 that hit their target. All of them start from a map that splits 9 to 9.</figcaption>
    </figure>
  );
}

export default function NearMisses() {
  return (
    <Note
      path="/notes/near-misses/"
      lead="The map on my home page redraws an election until one side wins as many districts as you ask for. Getting it to reach the extremes took a better question, as well as more computing."
      figure={<Table />}
    >
      <h2>The problem</h2>
      <p>
        Fifty-fifty voters, 18 districts, and a target such as “blue wins 2”. Simulated annealing hands one border cell
        at a time to the district next door and keeps the change if the score improves, or sometimes if it doesn’t.
        The Python simulator I started from scores a map by how many wins it is from the target, plus a little for
        compactness. In 300 runs per target it never reached 5 wins or 13.
      </p>

      <h2>Why counting wins isn’t enough</h2>
      <p>
        One cell is one voter. Moving it almost never flips a district, so almost every move leaves the count alone. A
        district blue leads by 30 and one it leads by 1 look the same, though the second is about to fall. The search
        has no way to know it’s getting warmer.
      </p>

      <h2>Score the distance instead</h2>
      <p>
        Sort the districts by blue’s lead. If the target is 2 wins, the top two should be safely blue and the other 16
        safely red. The cost is the number of voters by which each one falls short of that.
      </p>
      <pre tabIndex={0} role="region" aria-label="Code"><code>{`sorted.sort();
for (let k = 0; k < DISTRICTS; k++) {
  const wantBlue = k >= DISTRICTS - target;
  cost += Math.max(0, SAFE_LEAD - (wantBlue ? sorted[k] : -sorted[k]));
}`}</code></pre>
      <p>
        Now nearly every move counts for or against. Sorting also lets the search decide which districts to give up
        on, and change its mind as the map changes.
      </p>

      <h2>Testing the explanation</h2>
      <p>
        It’s a tidy story, so it deserves a test: swap the scoring and keep everything else. Counting wins was tried
        at three weights, and the table shows the best. It does better than the story suggests. With 3 million moves it
        reached 6 and 12 every time. It fell apart at the extremes, with 0 of 20 at 2 wins and 1 of 20 at 14.
      </p>
      <p>
        The better score isn’t enough alone, either. With 300 moves, the number the Python version uses, it only managed the
        easy 9 to 9 split. The extremes need both.
      </p>

      <h2>Making 3 million moves cheap</h2>
      <p>
        The Python version measures the whole map again after each move. The browser version keeps running totals, so a
        move only touches two districts. The costly check is whether a district is still in one piece, and it runs only
        once a move has passed everything else. A full search takes about 0.15 seconds of computing on the
        test machine. The page spreads it over four seconds so you can watch.
      </p>

      <h2>What it gave up</h2>
      <ul>
        <li>The weights for borders, population and seats were set by hand for this one map. Another electorate might need others.</li>
        <li>It can show that a map exists, and never that one doesn’t. In an earlier test, 8 of 20 searches reached 15 wins. Whether 16 is possible is still open.</li>
        <li>The voters are made up, on a square grid. Real districts are built from census blocks of very different sizes.</li>
      </ul>
      <p>
        <a href="/redistricting/">Try the search</a>, or <a href={`${GITHUB}/ConnorRyanDev/blob/claude/project-thread-w5n2ae/src/live/annealer.ts`}>read the code</a>.
      </p>
    </Note>
  );
}
