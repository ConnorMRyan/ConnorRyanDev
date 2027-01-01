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
            An optimizer feels its way to the lowest point of a landscape it can’t see. Press the surface to drop five of
            them there, or drag to turn it.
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
              <tr><th scope="col">Optimizer</th><th scope="col">Height above the lowest point</th></tr>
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
          <p className="note">{used} of {BUDGET} evaluations each</p>
          <button onClick={toggleMotion}>{motion ? 'Stop turning' : 'Keep it turning'}</button>
        </div>
      </section>

      <Heatmap />

      <section className="prose">
        <h2>What’s racing above</h2>
        <p>
          The five racers are TypeScript versions, in two dimensions, of optimizers ProjectNadir runs in Python. Each gets {BUDGET}{' '}
          evaluations, and a gradient counts as one. Step sizes are scaled to each landscape so the paths are easy to
          follow, so a race here won’t match the benchmark table.
        </p>
        <dl>
          <dt>SmarterAdaptive</dt>
          <dd>My own variation on random direction search, a known family of methods. It tests 5 to 20 directions at each step, always including straight downhill and the way it was already going, and tests more of them where the ground is flat.</dd>
          <dt>CMA-ES</dt>
          <dd>A well-known method, implemented in the project instead of taken from a library. It samples a cloud of points, keeps the better half, and stretches the next cloud toward them. It never asks for a gradient.</dd>
        </dl>
        <p><a href={`${GITHUB}/ProjectNadir`}>ProjectNadir on GitHub</a></p>
      </section>
    </>
  );
}
