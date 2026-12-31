import DistrictMap from '../components/DistrictMap';
import { GITHUB } from '../components/Layout';
import { DISTRICTS, plans } from '../redistricting';

const runs = plans[0].runs;
const most = Math.max(...plans.map((p) => p.hits));

export default function Redistricting() {
  return (
    <>
      <section className="hero">
        <div>
          <h1>An even split can win a third of the seats, or two thirds</h1>
          <p>
            Blue and red each have 1,250 voters on a 50 by 50 grid, and nobody ever moves. Redrawing the lines between{' '}
            {DISTRICTS} districts is enough to take blue from 6 wins to 12.
          </p>
          <p className="actions">
            <a className="primary" href={`${GITHUB}/Epsilon_Systems`}>Code on GitHub</a>
          </p>
        </div>
        <DistrictMap initial={6} />
      </section>

      <section className="prose">
        <h2>Lopsided maps exist, but you have to look for them</h2>
        <p>
          The simulator was given a target number of blue wins and drew {runs} maps for each one. A 9–9 map was easy
          to find. The most lopsided maps turned up only a few times.
        </p>
        <table className="bars">
          <thead>
            <tr><th scope="col">Target</th><th scope="col">Maps that hit it, out of {runs}</th></tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.wins}>
                <th scope="row">{p.wins}–{DISTRICTS - p.wins}</th>
                <td><i style={{ width: `${(p.hits / most) * 80}%` }} /> {p.hits}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Targets of 5 and 13 were never hit. That describes this search on this one electorate. It doesn’t prove such
          maps are impossible.
        </p>
      </section>

      <section className="prose">
        <h2>How a map gets drawn</h2>
        <ol>
          <li><b>Place the voters.</b> Blue is dense around three city centres and spread thinly elsewhere. Votes are then adjusted to an exact tie.</li>
          <li><b>Cut the grid.</b> Recursive bisection splits it into {DISTRICTS} regions, trying a few cuts each time and keeping the most compact.</li>
          <li><b>Nudge the borders.</b> Simulated annealing moves one cell at a time between neighbouring districts. It scores each move on distance from the target and on compactness.</li>
          <li><b>Check the pieces.</b> Every district has to stay in one connected piece.</li>
        </ol>
        <p>
          The simulator also includes flood fill, weighted k-means, recombination, node-flip and genetic approaches. The
          maps here all start from bisection.
        </p>
      </section>

      <section className="prose">
        <h2>What it leaves out</h2>
        <p>
          The voters are synthetic, and no real place is modelled. The search doesn’t enforce equal populations, so
          districts on these maps are up to {Math.ceil(Math.max(...plans.map((p) => p.maxDeviation)) * 100)}% larger or
          smaller than average. Mean compactness (Polsby–Popper, where a circle scores 1) runs from{' '}
          {Math.min(...plans.map((p) => p.compactness)).toFixed(2)} to{' '}
          {Math.max(...plans.map((p) => p.compactness)).toFixed(2)}.
        </p>
      </section>
    </>
  );
}
