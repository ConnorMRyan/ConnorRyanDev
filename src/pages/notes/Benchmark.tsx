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
      lead="My project ProjectNadir compares optimizers on standard test functions. In some cases, one of its own safety checks was deciding the result."
      figure={<Bars />}
    >
      <h2>The odd result</h2>
      <p>
        In a recent run of the benchmark, Powell’s method was the strongest optimizer overall, yet it failed every single time on
        two functions called Ellipsoid and Discus. That was strange, because they are among the simplest in the set. Each is a
        smooth bowl with one minimum, just stretched heavily in some directions.
      </p>

      <h2>A limit that made sense</h2>
      <p>
        Optimizers sometimes wander far from the solution and produce numbers large enough to ruin a run. To guard against that,
        the benchmark wraps each function so that any value above a million is returned as infinity.
      </p>
      <p>
        The trouble is that Ellipsoid deliberately multiplies one of its coordinates by a million, which is what makes it
        difficult. As a result, 80% of random starting points are already over the limit in 2 dimensions, and 97% are in 10.
        When Powell’s method searches along a line from one of those points, it often sees nothing but infinity and crashes
        inside SciPy.
      </p>

      <h2>Finding the real cause</h2>
      <p>
        There was another possible cause. The benchmark also treats every numerical warning as an error, which could have
        explained the crashes. Running Powell’s method three ways settled the question. Allowing warnings made almost no
        difference, with 0 of 10 runs still succeeding on Ellipsoid and Discus. Removing the limit brought it to 10 of 10 on
        all five problems.
      </p>

      <h2>Why the comparison was unfair</h2>
      <p>
        The limit applies only to the optimizers from SciPy and Nevergrad and to the project’s own CMA-ES. The project’s gradient
        methods call the functions directly. Gradient descent and Adam never crashed on Ellipsoid or Discus because they were
        never subject to the limit.
      </p>
      <p>
        The results file did mark those runs as failed. But once failures are counted as misses, a crash caused by the benchmark
        looks the same as an optimizer that isn’t good enough.
      </p>

      <h2>What the site does now</h2>
      <p>
        The <a href="/nadir/">results on this site</a> leave out Ellipsoid, Discus and Zakharov, and they say so. That keeps the
        comparison honest for now, but it also removes the functions that test badly scaled problems, which are common in
        practice.
      </p>

      <h2>A better fix</h2>
      <ul>
        <li>Set a separate limit for each function, well above the largest value it can reach within its range.</li>
        <li>Give every optimizer the same wrapped function.</li>
        <li>Report crashes separately from misses.</li>
        <li>Before comparing anything, check that each function returns a finite value at every starting point.</li>
      </ul>
      <p><a href={`${GITHUB}/ProjectNadir/blob/main/safe_wrappers.py`}>See the wrapper on GitHub</a></p>
    </Note>
  );
}
