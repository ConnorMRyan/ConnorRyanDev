import LiveMap from '../components/LiveMap';
import { GITHUB } from '../components/Layout';
import { POPULATION_TOLERANCE } from '../live/annealer';
import { DISTRICTS, plans } from '../redistricting';

const runs = plans[0].runs;
const most = Math.max(...plans.map((p) => p.hits));

export default function Redistricting() {
  return (
    <>
      <section className="opening">
        <LiveMap initial={2} detailed>
          <div className="intro">
            <h1>Same voters. Blue wins 2 seats, or 14.</h1>
            <p>
              Blue and red each have 1,250 voters on a 50 by 50 grid, and nobody ever moves. All that changes is where
              the lines between {DISTRICTS} districts go. Pick a result and watch a search draw a map that delivers it,
              with every district in one piece and close to equal in population.
            </p>
          </div>
        </LiveMap>
      </section>

      <section className="prose">
        <h2>What’s running above</h2>
        <p>
          The page makes about three million small changes per search. Each one hands a single border cell to the
          district next door, and it’s kept or undone by simulated annealing: early on, the search accepts changes that
          make things worse, and it gets pickier as it cools.
        </p>
        <p>
          A change is scored on the length of the borders, on population, and on how many voters short each district is
          of a safe win. That last part is what reaches the extremes. Counting wins alone gives no credit for getting
          closer, so lopsided targets stay out of reach.
        </p>
        <p>
          The tests behind this page ran 20 searches for each target. All 20 succeeded for every target from 2 wins to 13, and 17 reached 14. Only 8
          got to 15, so the slider stops before that.
        </p>
      </section>

      <section className="prose">
        <h2>Where it began: the Python simulator</h2>
        <p>
          This page grew out of a Python project. Its simulator was given a target number of blue wins and drew {runs} maps
          for each one, scoring them on wins and compactness alone. A 9–9 map was easy to find. The most lopsided maps
          turned up only a few times.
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
          It never hit targets of 5 or 13. The live search above shows that such maps exist. It scores near misses, and it tries about
          10,000 times as many changes, where the simulator stops at 300.
        </p>
      </section>

      <section className="prose">
        <h2>How the simulator draws a map</h2>
        <ol>
          <li><b>Place the voters.</b> Blue is dense around three city centres and spread thinly elsewhere. Votes are then adjusted to an exact tie.</li>
          <li><b>Cut the grid.</b> Recursive bisection splits it into {DISTRICTS} regions, trying a few cuts each time and keeping the most compact.</li>
          <li><b>Nudge the borders.</b> Simulated annealing moves one cell at a time between neighbouring districts. It scores each move on distance from the target and on compactness.</li>
          <li><b>Check the pieces.</b> Every district has to stay in one connected piece.</li>
        </ol>
        <p>
          The simulator also includes flood fill, weighted k-means, recombination, node-flip and genetic approaches. The
          results here all start from bisection.
        </p>
        <p>
          <a href={`${GITHUB}/Epsilon_Systems`}>The simulator on GitHub</a>
        </p>
      </section>

      <section className="prose">
        <h2>What it leaves out</h2>
        <p>
          The voters are synthetic, and no real place is modelled. The live search keeps every district within {POPULATION_TOLERANCE * 100}%
          of equal population. The Python one doesn’t, so its districts are up to {Math.ceil(Math.max(...plans.map((p) => p.maxDeviation)) * 100)}% larger or
          smaller than average. Its mean compactness (Polsby–Popper, where a circle scores 1) runs from{' '}
          {Math.min(...plans.map((p) => p.compactness)).toFixed(2)} to{' '}
          {Math.max(...plans.map((p) => p.compactness)).toFixed(2)}.
        </p>
      </section>
    </>
  );
}
