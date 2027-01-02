import { useState } from 'react';
import Ranking from './Ranking';
import results from '../data/nadir.json' with { type: 'json' };

const SIZES = ['2', '5', '10', '20'] as const;

/** Connor's benchmark as a grid: how often each optimizer found each function's minimum. */
export default function Heatmap() {
  const [size, setSize] = useState<(typeof SIZES)[number]>('10');
  const { functions, hits, budget } = results.dims[size];
  const optimizers = results.ranking.map((r) => r.name);

  return (
    <section className="benchmark">
      <h2>A fair race has a new winner</h2>
      <p>
        I rebuilt ProjectNadir’s rules so that every optimizer gets the same problems and the same budget, then ran{' '}
        {results.trials.toLocaleString('en')} trials. L-BFGS-B, which follows gradients, came first. My own CMA-ES came third,
        right behind Powell’s method. Each bar shows the places an optimizer could hold if the set of functions were different,
        so optimizers whose bars overlap are close.
      </p>
      <Ranking />
      <div className="benchmark-head">
        <div>
          <h2>What each one can solve</h2>
          <p>
            This chart compares ProjectNadir’s {optimizers.length} optimizers on {functions.length} test functions. Each square shows how many of{' '}
            {results.starts} random starts got within {results.tolerance} of the true minimum, so darker is better. In {size} dimensions, each start gets {budget.toLocaleString('en')} evaluations.
          </p>
        </div>
        <div role="group" aria-label="Number of dimensions">
          <span>Dimensions</span>
          {SIZES.map((s) => (
            <button key={s} aria-pressed={s === size} onClick={() => setSize(s)}>{s}</button>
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
        A dash means the function has no gradient and the optimizer needs one.
      </p>
      <div className="reading">
        <div>
          <h3>Same budget for everyone</h3>
          <p>
            Every optimizer gets the same number of evaluations, and each gradient counts as one. An optimizer that stops early
            starts again from a new random position, and the best point it finds is the one that counts.
          </p>
        </div>
        <div>
          <h3>No lucky centers</h3>
          <p>
            Many textbook functions have their minimum at the exact center of the search area. Here almost every function is moved
            to a random place and rotated in each trial. My first version didn’t do that, and it flattered Powell’s method.{' '}
            <a href="/notes/benchmark/">I wrote about that here.</a>
          </p>
        </div>
        <div>
          <h3>Gradients win it</h3>
          <p>
            L-BFGS-B is given each function’s exact slope, which real problems don’t always offer. When it had to estimate the
            slope from extra evaluations instead, it came third, close behind Powell and CMA-ES.
          </p>
        </div>
      </div>
    </section>
  );
}
