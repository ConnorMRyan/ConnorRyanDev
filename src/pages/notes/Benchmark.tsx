import { GITHUB } from '../../components/Layout';
import Note from './Note';

/** Powell's method from 10 random starts, NumPy seed 1, with and without the value limit. */
const RESULTS = [
  { name: 'Ellipsoid, 2 dimensions', shipped: 0, raw: 10 },
  { name: 'Ellipsoid, 10 dimensions', shipped: 0, raw: 10 },
  { name: 'Discus, 2 dimensions', shipped: 0, raw: 10 },
  { name: 'Discus, 10 dimensions', shipped: 0, raw: 10 },
  { name: 'Zakharov, 10 dimensions', shipped: 1, raw: 10 },
];

function Bars() {
  return (
    <figure>
      <table className="before-after">
        <thead>
          <tr><th scope="col">Problem</th><th scope="col">With the limit</th><th scope="col">Without it</th></tr>
        </thead>
        <tbody>
          {RESULTS.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              <td><i className="was" style={{ width: `${r.shipped * 7}%` }} /> {r.shipped}</td>
              <td><i style={{ width: `${r.raw * 7}%` }} /> {r.raw}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>Runs out of 10 in which Powell’s method got within 0.01 of the true minimum.</figcaption>
    </figure>
  );
}

export default function Benchmark() {
  return (
    <Note
      path="/notes/benchmark/"
      lead="ProjectNadir compares optimizers on standard test functions. Its safety checks were deciding some of the results."
      figure={<Bars />}
    >
      <h2>The odd result</h2>
      <p>
        In a fresh run of the benchmark, Powell’s method was the strongest optimizer overall, and it failed every single run on
        Ellipsoid and Discus. Those are two of the simplest functions in the set: smooth bowls with one minimum, only
        stretched hard in one direction.
      </p>

      <h2>A limit that made sense</h2>
      <p>
        Optimizers wander, and a wandering one can produce numbers big enough to ruin a run. So the benchmark wraps
        each function: anything above a million comes back as infinity.
      </p>
      <p>
        Ellipsoid multiplies one of its coordinates by a million on purpose, because that’s what makes it hard. In 2
        dimensions, 80% of random starting points are already over the limit. In 10 dimensions, 97% are. Powell’s method
        searches along a line, sees infinity in every direction, and usually crashes inside SciPy.
      </p>

      <h2>Finding the real cause</h2>
      <p>
        There was a second suspect. The benchmark also turns every numerical warning into an error, which seemed
        strict enough to explain it. Running Powell’s method three ways settled it. Allowing warnings changed almost nothing: still 0
        of 10 on Ellipsoid and Discus. Removing the limit gave 10 of 10 on all five problems.
      </p>

      <h2>Why it was unfair as well as wrong</h2>
      <p>
        The limit only wraps the optimizers that come from SciPy and Nevergrad, and the project’s CMA-ES. The gradient methods
        written for the project call the functions directly. Gradient descent and Adam never crashed on Ellipsoid or
        Discus, because they were never given the same problem.
      </p>
      <p>
        The results file did mark the runs as failed. But once failures are counted as misses, a crash caused by the
        benchmark looks just like an optimizer that isn’t good enough.
      </p>

      <h2>What the site does now</h2>
      <p>
        The <a href="/nadir/">results on this site</a> leave out Ellipsoid, Discus and Zakharov, and say so. That’s the
        honest short-term answer, and it has a cost: the chart loses the functions that test badly scaled problems, which
        are common in practice.
      </p>

      <h2>The better fix</h2>
      <ul>
        <li>Set the limit per function, well above the largest value it takes in its own range.</li>
        <li>Give every optimizer the same wrapped function.</li>
        <li>Report crashes in their own column, apart from misses.</li>
        <li>Before comparing anything, check that each function returns a finite value at every starting point.</li>
      </ul>
      <p><a href={`${GITHUB}/ProjectNadir/blob/main/safe_wrappers.py`}>The wrapper on GitHub</a></p>
    </Note>
  );
}
