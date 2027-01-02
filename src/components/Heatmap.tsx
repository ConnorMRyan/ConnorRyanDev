import { useState } from 'react';
import results from '../data/nadir.json' with { type: 'json' };

const SIZES = ['2', '10'] as const;

/** Connor's benchmark as a grid: how often each optimizer found each function's minimum. */
export default function Heatmap() {
  const [size, setSize] = useState<(typeof SIZES)[number]>('10');
  const { optimizers, functions, hits } = results.dims[size];

  return (
    <section className="benchmark">
      <div className="benchmark-head">
        <div>
          <h2>Ten dimensions separate the best from the rest</h2>
          <p>
            This chart compares ProjectNadir’s {optimizers.length} optimizers on {functions.length} test functions. Each square shows how many of{' '}
            {results.starts} random starts finished within {results.tolerance} of the true minimum, so darker is better.
          </p>
        </div>
        <div role="group" aria-label="Dimensions">
          {SIZES.map((s) => (
            <button key={s} aria-pressed={s === size} onClick={() => setSize(s)}>{s} dimensions</button>
          ))}
        </div>
      </div>
      <div className="scroll" tabIndex={0} role="region" aria-label="Benchmark results">
        <table className="heat">
          <thead>
            <tr>
              <td />
              {functions.map((f) => <th key={f} scope="col"><span>{f}</span></th>)}
              <th scope="col"><span>All</span></th>
            </tr>
          </thead>
          <tbody>
            {optimizers.map((o, r) => {
              const row = hits[r];
              const tried = row.filter((n) => n !== null);
              const rate = tried.reduce((a, b) => a + b, 0) / (tried.length * results.starts);
              return (
                <tr key={o}>
                  <th scope="row">{o}</th>
                  {row.map((n, c) => (
                    <td
                      key={functions[c]}
                      className={n === null ? 'none' : n >= results.starts * 0.55 ? 'deep' : ''}
                      style={n ? { background: `color-mix(in oklab, var(--mark) ${(n / results.starts) * 100}%, var(--pale))` } : undefined}
                    >
                      {n ?? '–'}
                    </td>
                  ))}
                  <td className="total">{Math.round(rate * 100)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note">
        A dash means the benchmark skipped that pair because the function has no gradient. It wrongly skipped Powell, Nelder-Mead and COBYLA too, which don’t need one.
      </p>
      <div className="reading">
        <div>
          <h3>Why Powell wins</h3>
          <p>
            Partly because the test is easy for it. Many of these functions have their minimum at the exact center of the search
            area and can be solved one axis at a time, which suits Powell’s method. When I moved the minimum of Rastrigin slightly
            off center, Powell went from solving 20 of 20 runs to none. I’m rerunning the benchmark with moved and rotated functions.
          </p>
        </div>
        <div>
          <h3>Why Adam barely scores</h3>
          <p>
            The benchmark gives Adam a step size of 0.001 and at most 1,000 steps, so from most starting points it can’t travel far
            enough to reach the minimum. The result says more about those settings than about Adam.
          </p>
        </div>
        <div>
          <h3>Not an equal race</h3>
          <p>
            The benchmark limits most optimizers by iterations, and some use far more function evaluations per iteration than
            others. An earlier version also broke three of these functions. <a href="/notes/benchmark/">I wrote about both here.</a>
          </p>
        </div>
      </div>
    </section>
  );
}
