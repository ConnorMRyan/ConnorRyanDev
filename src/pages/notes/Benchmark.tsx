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
        the benchmark wrapped each function so that any value above a million was returned as infinity.
      </p>
      <p>
        The trouble is that Ellipsoid deliberately multiplies one of its coordinates by a million, which is what makes it
        difficult. As a result, 80% of random starting points were already over the limit in 2 dimensions, and 97% were in 10.
        When Powell’s method searched along a line from one of those points, it often saw nothing but infinity and crashed
        inside SciPy.
      </p>

      <h2>Finding the real cause</h2>
      <p>
        There was another possible cause. The benchmark also treated every numerical warning as an error, which could have
        explained the crashes. Running Powell’s method three ways, each with the same iteration limit, settled the question. Allowing warnings made almost no
        difference, with 0 of 10 runs still succeeding on Ellipsoid and Discus. Removing the limit brought it to 10 of 10 on
        all five problems.
      </p>

      <h2>Why the comparison was unfair</h2>
      <p>
        The limit applied only to the optimizers from SciPy and Nevergrad and to the project’s own CMA-ES. The project’s gradient
        methods called the functions directly. Gradient descent and Adam never crashed on Ellipsoid or Discus because they were
        never subject to the limit.
      </p>
      <p>
        The results file did mark those runs as failed. But once failures are counted as misses, a crash caused by the benchmark
        looks the same as an optimizer that isn’t good enough.
      </p>

      <h2>The fix</h2>
      <p>
        The limit is now off by default. Large values reach the optimizer unchanged, and only results that aren’t real numbers
        are turned into infinity. With that change, the benchmark’s own Powell setup goes from 1 success in 50 runs to 50 out of
        50 on these five problems.
      </p>
      <p>
        Ellipsoid, Discus and Zakharov went back into the benchmark. They test badly scaled problems, which are common in
        practice. In the next full run, Powell’s method solved all three every time and led overall.
      </p>

      <h2>The winner had help</h2>
      <p>
        That lead had a problem of its own. Many textbook functions have their minimum at the exact center of the search area, and
        Powell’s method happens to look there early. On a bumpy function called Rastrigin, in 10 dimensions, it solved 20 of 20
        runs. When the minimum moved by no more than 2% of the width of the search area, it solved none.
      </p>
      <p>
        The comparison was uneven in other ways too. The benchmark counted iterations, which aren’t equal. On one
        10-dimensional problem, 1,000 iterations took gradient descent about 1,000 evaluations and the project’s Adaptive method
        21,000.
      </p>

      <h2>What a fair comparison needed</h2>
      <ul>
        <li>Almost every function is moved to a random place and rotated in each trial, and every optimizer gets the same ones.</li>
        <li>Every optimizer gets the same number of evaluations. One that stops early starts again somewhere new.</li>
        <li>The best point an optimizer finds is the one that counts, even if it moves away afterward.</li>
        <li>Crashes are reported separately from misses.</li>
      </ul>
      <p>
        These rules were fixed before the new run. All 9,840 trials finished, and the order changed: L-BFGS-B, which uses
        gradients, now comes first. Powell’s method is second and the project’s own CMA-ES is third. The{' '}
        <a href="/nadir/">full ranking is here</a>, along with a race where you can move the landscape and watch Powell lose its way.
      </p>
      <p>
        See <a href={`${GITHUB}/ProjectNadir/blob/5b175622ad1012424268ba8f27257b5a51373941/safe_wrappers.py`}>the wrapper with the limit</a> and{' '}
        <a href={`${GITHUB}/ProjectNadir/commit/33cf66dc79dae8c1984137ad28a09b69434f49ec`}>the change that removed it</a> on GitHub.
      </p>
    </Note>
  );
}
