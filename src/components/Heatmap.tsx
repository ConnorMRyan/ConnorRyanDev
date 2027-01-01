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
          <h2>What works in 2 dimensions rarely survives 10</h2>
          <p>
            ProjectNadir ran {optimizers.length} optimizers on {functions.length} functions. Each square shows how many of {results.starts} random starts ended within {results.tolerance} of the true minimum.
            Darker is better.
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
                      style={n ? { background: `color-mix(in oklab, var(--blue) ${(n / results.starts) * 100}%, #e3eafa)` } : undefined}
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
        A dash means the benchmark skips that pair, because the function has no gradient.
      </p>
      <div className="reading">
        <div>
          <h3>Why Powell wins</h3>
          <p>
            Powell’s method starts by searching one axis at a time. Most of these functions are separable, meaning each
            axis can be solved alone, so the test suits it. Real problems are rarely that kind.
          </p>
        </div>
        <div>
          <h3>Why Adam scores zero</h3>
          <p>
            It runs here with a step size of 0.001 and at most 1,000 steps, so it can’t travel far enough from most
            starts. That’s a verdict on the settings more than on Adam.
          </p>
        </div>
        <div>
          <h3>What’s missing</h3>
          <p>
            Ellipsoid, Discus and Zakharov are left out, because the benchmark treats any value above a million as infinite
            and that broke many of their runs. NGOpt is out too: its library’s warnings count as crashes.
          </p>
        </div>
      </div>
    </section>
  );
}
