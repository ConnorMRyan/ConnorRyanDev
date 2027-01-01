import LiveMap from '../components/LiveMap';
import { GITHUB } from '../components/Layout';
import { POPULATION_TOLERANCE } from '../live/annealer';
import { DISTRICTS, plans } from '../redistricting';
import ProjectFrame from '../components/ProjectFrame';

const runs = plans[0].runs;
const most = Math.max(...plans.map((p) => p.hits));

export default function Redistricting() {
  return (
    <ProjectFrame name="Epsilon">
      <section className="opening">
        <LiveMap initial={2} detailed>
          <div className="intro">
            <h1>Same voters. You pick the winner.</h1>
            <p>
              Blue and red have exactly 1,250 voters each, and none of them ever move. Redraw the lines between {DISTRICTS}{' '}
              districts, though, and blue can win anywhere from 2 seats to 14. Pick a result and watch your browser make it
              happen in about four seconds, with every district connected and nearly equal in population.
            </p>
          </div>
        </LiveMap>
      </section>

      <section className="prose">
        <h2>How the live search works</h2>
        <p>
          Each search races through about three million small changes, and each one moves a single border cell into the district next
          door. A method called simulated annealing decides which changes to keep. Early on, it accepts some that make the map
          worse, which helps it avoid getting stuck, and it becomes stricter as the search goes on.
        </p>
        <p>
          Every change is scored on border length, population balance, and how many voters each district still needs for a safe
          win. The last of these is what makes the extreme results possible. If the search only counted wins, it would get no
          credit for coming close, and the most lopsided targets would stay out of reach.{' '}
          <a href="/notes/near-misses/">I wrote more about this here.</a>
        </p>
        <p>
          It’s dependable, too. In 20 test searches per target, it hit every target from 2 to 13 wins every single time, and it
          reached 14 wins in 17 of 20.
        </p>
      </section>

      <section className="prose">
        <h2>It started as a Python simulator</h2>
        <p>
          The idea for this page came from an earlier project of mine, a simulator written in Python. For each target number of
          blue wins, it drew {runs} maps and scored them only on wins and compactness. Balanced 9–9 splits were easy to find, but
          lopsided maps turned up only a few times.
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
          The simulator never found a map with 5 or 13 blue wins. The live search finds both every time in testing. It gives credit
          for near misses and tries about 10,000 times as many changes, in seconds.
        </p>
      </section>

      <section className="prose">
        <h2>How the simulator draws a map</h2>
        <ol>
          <li><b>Place the voters.</b> Blue voters cluster around three city centers and thin out elsewhere. The totals are then adjusted to an exact tie.</li>
          <li><b>Divide the grid.</b> Recursive bisection splits it into {DISTRICTS} regions, trying a few cuts at each step and keeping the most compact one.</li>
          <li><b>Adjust the borders.</b> Simulated annealing moves one cell at a time between neighboring districts, scoring each move on compactness and how close the map is to the target.</li>
          <li><b>Keep districts connected.</b> Every district has to remain a single connected piece.</li>
        </ol>
        <p>
          The simulator also supports flood fill, weighted k-means, recombination, node-flip and genetic algorithms. All the results
          on this page start from bisection.
        </p>
        <p>
          <a href={`${GITHUB}/Epsilon_Systems`}>See the simulator on GitHub</a>
        </p>
      </section>

      <section className="prose">
        <h2>About the maps</h2>
        <p>
          The voters are made up and don’t represent any real place. The live search keeps every district within {POPULATION_TOLERANCE * 100}%
          of equal population, but the Python simulator doesn’t, so its districts can be up to {Math.ceil(Math.max(...plans.map((p) => p.maxDeviation)) * 100)}% larger or
          smaller than average. The average compactness of its maps ranges from{' '}
          {Math.min(...plans.map((p) => p.compactness)).toFixed(2)} to{' '}
          {Math.max(...plans.map((p) => p.compactness)).toFixed(2)} on the Polsby–Popper scale, where a circle scores 1.
        </p>
      </section>
    </ProjectFrame>
  );
}
