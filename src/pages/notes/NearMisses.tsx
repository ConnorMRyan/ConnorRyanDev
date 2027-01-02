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
  <td className={n >= 13 ? 'deep' : ''} style={{ background: n ? `color-mix(in oklab, var(--mark) ${n * 5}%, var(--pale))` : undefined }}>{n}</td>
);

function Table() {
  return (
    <figure>
      <table className="heat compare">
        <thead>
          <tr>
            <th scope="col">Districts blue should win</th>
            <th scope="col">Near misses, 300 moves</th>
            <th scope="col">Wins only, 3 million moves</th>
            <th scope="col">Near misses, 3 million moves</th>
          </tr>
        </thead>
        <tbody>
          {RESULTS.map((r) => (
            <tr key={r.target}><th scope="row">{r.target} of 18</th>{cell(r.short)}{cell(r.wins)}{cell(r.near)}</tr>
          ))}
        </tbody>
      </table>
      <figcaption>How many of 20 searches hit each target. The column headings give the moves in each search, and every search starts from a map that splits 9 to 9.</figcaption>
    </figure>
  );
}

export default function NearMisses() {
  return (
    <Note
      path="/notes/near-misses/"
      lead="The map on my home page redraws its districts until blue wins as many as you ask for. Reaching the most lopsided results took a better way of scoring maps as well as more computing."
      figure={<Table />}
    >
      <h2>The problem</h2>
      <p>
        Half of the voters are blue and half are red, and they’re divided into 18 districts. The goal is a target such as “blue
        wins 2”.
        Simulated annealing moves one border cell at a time into the district next door. It keeps any change that improves the
        score and, occasionally, one that doesn’t. My original Python simulator scored each map on how many wins it was from
        the target, plus a little for compactness. In 300 separate runs for each target, with 300 moves in each run, it never reached 5 or 13 wins.
      </p>

      <h2>Why counting wins isn’t enough</h2>
      <p>
        Each cell holds one voter, and moving a single voter almost never changes who wins a district. That means almost every
        move leaves the number of wins the same. A district that blue leads by 30 votes looks no different from one it leads
        by 1, even though the second is about to flip. The search has no way to tell that it’s getting closer.
      </p>

      <h2>Score the distance instead</h2>
      <p>
        The alternative is to sort the districts by the size of blue’s lead. If the target is 2 wins, the top two districts should
        be safely blue and the other 16 safely red. The score then adds up how many voters each district is short of that goal.
      </p>
      <pre tabIndex={0} role="region" aria-label="Code"><code>{`sorted.sort();
for (let k = 0; k < DISTRICTS; k++) {
  const wantBlue = k >= DISTRICTS - target;
  cost += Math.max(0, SAFE_LEAD - (wantBlue ? sorted[k] : -sorted[k]));
}`}</code></pre>
      <p>
        Now nearly every move makes the score a little better or a little worse. Sorting also leaves the search free to choose
        which districts to give up, and to change that choice as the map evolves.
      </p>

      <h2>Testing the explanation</h2>
      <p>
        To test that explanation, the two ways of scoring were compared with everything else kept the same. Counting wins was tried
        with three different weights, and the table shows its best result. It did better than that explanation suggests, reaching 6 and
        12 wins every time when given 3 million moves. At the extremes it fell apart, reaching 2 wins in none of its 20
        searches and 14 wins in only one.
      </p>
      <p>
        Better scoring isn’t enough by itself, either. When each search gets only 300 moves, as it did in the original Python version, near-miss scoring
        manages nothing but the easy 9–9 split. Reaching the extremes takes both.
      </p>

      <h2>Making 3 million moves cheap</h2>
      <p>
        The original Python version measured the whole map again after every move. The browser version keeps running totals, so each move
        only updates two districts. The most expensive step is checking that a district is still in one piece, so that runs
        only after a move has passed every other test. A full search needs about 0.15 seconds of computing on the machine used
        for testing, and the page spreads it over four seconds so that you can watch it happen.
      </p>

      <h2>Limitations</h2>
      <ul>
        <li>The weights for borders, population and seats were set by hand for this one map, so a different set of voters might need different ones.</li>
        <li>The search can show that a map exists, but it can’t prove that one doesn’t. In testing, 8 of 20 searches reached 15 wins, and I don’t know whether 16 is possible.</li>
        <li>The voters are made up and sit on a square grid, while real districts are built from census blocks that vary widely in size.</li>
      </ul>
      <p>
        <a href="/redistricting/">Try the search</a>, or <a href={`${GITHUB}/ConnorRyanDev/blob/ae3d54ab1df8a07fb06b6d70e86114b82b8d58c7/src/live/annealer.ts`}>read the code</a>.
      </p>
    </Note>
  );
}
