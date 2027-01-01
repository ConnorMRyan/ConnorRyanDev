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
              <rect width="10" height="10" fill="var(--bg)" stroke="var(--text)" strokeWidth="0.12" />
              <g transform={`translate(${c.x} ${c.y})`}>
                <rect width="4" height="4" fill="color-mix(in srgb, var(--mark) 45%, var(--bg))" />
                <path d="M0 0H4V4H0Z" fill="none" stroke="var(--text)" strokeWidth="0.1" strokeDasharray="0.3 0.3" />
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
      lead="My redistricting simulator rates how compact each district is on a scale that stops at 1. Some maps were scoring 1.66."
      figure={<Squares />}
    >
      <h2>What the score should do</h2>
      <p>
        The simulator uses the Polsby–Popper score, which compares a district’s area with its perimeter: 4π × area ÷
        perimeter². A circle scores 1, the highest possible value. A square scores π ÷ 4, or about 0.79, no matter how big it
        is or where it sits.
      </p>

      <h2>What went wrong</h2>
      <p>
        The code found borders by sliding a small filter over the map, comparing each cell with the neighbor to its right and
        the one below. It never looked left or up, so those sides were only ever counted for the district next door. That made
        the perimeter about half its real length. Because the formula squares the perimeter, the score came out about four
        times too high. That is how the square in the middle got 3.14.
      </p>
      <p>
        A second step then added the edges of the grid. For a square in the top-left corner, this happened to restore exactly
        the two missing sides. The most natural test to write, with a square at row 0 and column 0, would therefore have
        passed.
      </p>

      <h2>The evidence was already there</h2>
      <p>
        The project’s own comparison report listed scores of 1.66, 1.51, 1.33 and 1.24, on the same page as a note saying that the
        maximum was 1.0.
      </p>

      <h2>Did it matter?</h2>
      <p>
        If every score had been wrong by the same factor, the maps would still have been ranked correctly, but the size of the
        error varied. When 48 generated maps were scored again, the old scores turned out to be 2.2 to 3.3 times too high.
        That is less than the square’s factor of four because a map’s score is the average of its 18 districts, and the
        ones that touch the edge of the grid get some of their missing sides back. About 1 in 15 pairs of maps (74 of 1,128) swapped
        order. The simulated annealing algorithm also used this score to choose its moves, so it had been giving compactness
        too much weight.
      </p>

      <h2>The fix</h2>
      <p>The new version surrounds the map with a border that belongs to no district, then compares every cell with all four of its neighbors.</p>
      <pre tabIndex={0} role="region" aria-label="Code"><code>{`padded = np.pad(district_map, 1, constant_values=-1)
centre = padded[1:-1, 1:-1]
exposed_sides = (
    (centre != padded[:-2, 1:-1]).astype(int)
    + (centre != padded[2:, 1:-1])
    + (centre != padded[1:-1, :-2])
    + (centre != padded[1:-1, 2:])
)`}</code></pre>
      <p>
        The border is labeled -1 and districts are numbered from 0 to 17, so a district can never be mistaken for the border.
        One of the map generators used to leave some cells unassigned, and it marked them -1 too. Those cells belonged to no
        district, so the scores of the real ones still came out right, and the generator <a href={`${GITHUB}/Epsilon_Systems/pull/2`}>now assigns every cell</a>.
      </p>
      <p>
        With the border in place, the edge of the grid no longer needs special handling, and the code no longer needs a SciPy
        filter. Three new tests check the score against shapes with known answers: a square inside the grid, a square in the
        corner and a rectangle.
      </p>

      <h2>What’s left to do</h2>
      <p>
        Scores saved before the fix can’t be compared with new ones, so the comparison report needs to be run again. A simple
        check that rejects any score above 1 would have caught the bug on the first run, and it’s worth adding.
      </p>
      <p><a href={`${GITHUB}/Epsilon_Systems/pull/1`}>See the fix on GitHub</a></p>
    </Note>
  );
}
