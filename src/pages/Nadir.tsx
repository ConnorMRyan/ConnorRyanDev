import { useState } from 'react';
import { GITHUB } from '../components/Layout';
import Surface from '../components/Surface';
import Heatmap from '../components/Heatmap';
import { BUDGET, LANDSCAPES, RACERS, type Race } from '../live/optimizers';
import { useMotion } from '../live/useLoop';

const show = (error: number) => (Math.abs(error) < 0.001 ? '< 0.001' : error < 100 ? error.toFixed(3) : Math.round(error).toLocaleString('en'));

export default function Nadir() {
  const [land, setLand] = useState(LANDSCAPES[1]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, number>>({});
  const [used, setUsed] = useState(0);
  const [motion, toggleMotion] = useMotion();

  const update = (race: Race) => {
    setErrors(Object.fromEntries(race.runners.map((r) => [r.id, r.error])));
    setUsed(race.used);
  };
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    setHidden(next);
  };

  return (
    <>
      <section className="race">
        <div className="race-head">
          <h1>Which way is down?</h1>
          <p>
            Five optimizers, one landscape, and none of them can see where they’re going. Press anywhere on the surface to drop them
            in and watch them race to the bottom, or drag to rotate the view.
          </p>
        </div>
        <div className="race-view">
          <Surface land={land} auto={motion} hidden={hidden} onProgress={update} />
        </div>
        <div className="race-side">
          <div className="lands" role="group" aria-label="Landscape">
            {LANDSCAPES.map((l) => (
              <button key={l.id} aria-pressed={l === land} onClick={() => setLand(l)}>{l.name}</button>
            ))}
          </div>
          <p>{land.blurb}</p>
          <table>
            <thead>
              <tr><th scope="col">Optimizer</th><th scope="col">Distance above the minimum</th></tr>
            </thead>
            <tbody>
              {RACERS.map((r) => (
                <tr key={r.id} className={hidden.has(r.id) ? 'off' : ''}>
                  <th scope="row">
                    <label>
                      <input type="checkbox" checked={!hidden.has(r.id)} onChange={() => toggle(r.id)} style={{ accentColor: r.color }} />
                      {r.name}
                    </label>
                  </th>
                  <td>{errors[r.id] === undefined ? '–' : show(errors[r.id])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">Each has used {used} of its {BUDGET} evaluations</p>
          <button onClick={toggleMotion}>{motion ? 'Stop rotating' : 'Rotate the view'}</button>
        </div>
      </section>

      <Heatmap />

      <section className="prose">
        <h2>About the race</h2>
        <p>
          The five optimizers here are two-dimensional TypeScript versions of ones that ProjectNadir runs in Python. Each gets {BUDGET}{' '}
          evaluations, with a gradient counting as one. Step sizes are scaled to each landscape to make the paths easy to follow, which means a race won’t match the
          benchmark table.
        </p>
        <dl>
          <dt>SmarterAdaptive</dt>
          <dd>My own twist on random direction search, a known family of methods. At each step it tests 5 to 20 directions, always including straight downhill and the direction it was already moving. Where the ground is flat, it tests more.</dd>
          <dt>CMA-ES</dt>
          <dd>A well-known method that the project implements itself instead of using a library. It samples a cloud of points, keeps the better half, and shifts and stretches the next cloud toward them. It never needs a gradient.</dd>
        </dl>
        <p><a href={`${GITHUB}/ProjectNadir`}>See ProjectNadir on GitHub</a></p>
      </section>
    </>
  );
}
