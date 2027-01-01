import { GITHUB } from '../../components/Layout';
import Note from './Note';

const CASES = [
  { name: 'In the middle', x: 3, y: 3, sides: ['right', 'bottom'], counted: 20, score: '3.14' },
  { name: 'Against the top edge', x: 3, y: 0, sides: ['top', 'right', 'bottom'], counted: 30, score: '1.40' },
  { name: 'In the corner', x: 0, y: 0, sides: ['top', 'right', 'bottom', 'left'], counted: 40, score: '0.79' },
];
const LINE: Record<string, string> = { top: 'M0 0H4', right: 'M4 0V4', bottom: 'M0 4H4', left: 'M0 0V4' };

function Squares() {
  return (
    <figure className="squares">
      <div>
        {CASES.map((c) => (
          <div key={c.name}>
            <svg viewBox="-0.3 -0.3 10.6 10.6" role="img" aria-label={`${c.name}: ${c.counted} of 40 sides counted, for a score of ${c.score}`}>
              <rect width="10" height="10" fill="#fff" stroke="var(--ink)" strokeWidth="0.12" />
              <g transform={`translate(${c.x} ${c.y})`}>
                <rect width="4" height="4" fill="#a9c4f7" />
                <path d="M0 0H4V4H0Z" fill="none" stroke="var(--ink)" strokeWidth="0.1" strokeDasharray="0.3 0.3" />
                {c.sides.map((s) => <path key={s} d={LINE[s]} stroke="var(--red)" strokeWidth="0.45" strokeLinecap="square" />)}
              </g>
            </svg>
            <p><b>{c.score}</b> {c.name}</p>
            <p>{c.counted} of 40 sides counted</p>
          </div>
        ))}
      </div>
      <figcaption>The same 10 by 10 square in three places. Red sides were counted. The right answer is 0.79 every time.</figcaption>
    </figure>
  );
}

export default function Compactness() {
  return (
    <Note
      path="/notes/compactness/"
      lead="My redistricting simulator scores how compact each district is. The scale stops at 1, and some maps were scoring 1.66."
      figure={<Squares />}
    >
      <h2>What the score should do</h2>
      <p>
        Polsby–Popper compares a district’s area with its perimeter: 4π × area ÷ perimeter². A circle scores 1, the
        most any shape can. A square scores π ÷ 4, about 0.79, whatever its size and wherever it sits.
      </p>

      <h2>What went wrong</h2>
      <p>
        The code found borders by sliding a small filter over the map. Each cell was compared with the neighbor to its
        right and the one below. Nothing looked left or up, so those sides were credited to the district next door.
        The perimeter came out at about half its real length, and because the formula squares it, the score came out
        about four times too high.
      </p>
      <p>
        A second step then added the edges of the grid. For a square in the top-left corner, that happened to put back
        exactly the two sides that were missing. A test that put its square at row 0, column 0, the natural place to
        put one, would have passed.
      </p>

      <h2>The clue was already in print</h2>
      <p>
        The project’s own comparison report listed scores of 1.66, 1.51, 1.33 and 1.24. Its footnote said “max 1.0”.
        The numbers and the rule that ruled them out were on the same page.
      </p>

      <h2>Did it matter?</h2>
      <p>
        If every score had been wrong by the same factor, the rankings would have survived. They didn’t. Scored again,
        48 generated maps were off by anywhere from 2.2 to 3.3 times, depending on how many districts touched the edge
        of the grid. Of the 1,128 possible pairs, 74 swapped order, about 1 in 15. The annealer also used this score to
        choose its moves, so it had been giving compactness too much weight.
      </p>

      <h2>The fix</h2>
      <p>Pad the map with a border that belongs to nobody, then compare every cell with all four neighbors.</p>
      <pre tabIndex={0} role="region" aria-label="Code"><code>{`padded = np.pad(district_map, 1, constant_values=-1)
centre = padded[1:-1, 1:-1]
exposed_sides = (
    (centre != padded[:-2, 1:-1]).astype(int)
    + (centre != padded[2:, 1:-1])
    + (centre != padded[1:-1, :-2])
    + (centre != padded[1:-1, 2:])
)`}</code></pre>
      <p>
        The edge of the grid stops being a special case, and the SciPy filter goes away. Three tests now pin the score
        to shapes with known answers: a square inside the grid, a square in the corner, and a rectangle.
      </p>

      <h2>What it leaves</h2>
      <p>
        Scores saved before the fix can’t be compared with new ones, and the old comparison report needs to be run
        again. A cheap check would have caught this on day one: refuse any score above 1.
      </p>
      <p><a href={`${GITHUB}/Epsilon_Systems/pull/1`}>The fix on GitHub</a></p>
    </Note>
  );
}
