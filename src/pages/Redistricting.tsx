import { useState } from 'react';
import LiveMap, { type PlaceName } from '../components/LiveMap';
import NeutralMaps from '../components/NeutralMaps';
import { GITHUB } from '../components/Layout';
import { POPULATION_TOLERANCE } from '../live/annealer';
import { DISTRICTS, plans } from '../redistricting';
import ProjectFrame from '../components/ProjectFrame';

const runs = plans[0].runs;
const most = Math.max(...plans.map((p) => p.hits));

export default function Redistricting() {
  const [place, setPlace] = useState<PlaceName>('city');
  const [yours, setYours] = useState<number | null>(null);
  return (
    <ProjectFrame name="Epsilon">
      <section className="opening">
        <LiveMap initial={2} detailed onPlace={setPlace} onResult={(place, wins) => setYours(place === 'ohio' ? wins : null)}>
          <div className="intro">
            <h1>Same voters. You pick the winner.</h1>
            {place === 'city' ? (
              <p>
                In this made-up city, blue and red have exactly 1,250 voters each, and none of them ever move. Redraw the lines between {DISTRICTS}{' '}
                districts, though, and blue can win anywhere from 2 seats to 14. Pick a result and watch your browser make it
                happen in about four seconds, with every district connected and nearly equal in population. Then switch to
                Ohio and try it with real votes.
              </p>
            ) : (
              <p>
                This is Ohio, with its real votes for president in 2016. Between the two main parties, blue won 46% and red won
                54%, and none of those votes ever move. Redraw the lines between 15 districts, though, and blue can win
                anywhere from 0 seats to 12. Pick a result and watch your browser search for a map that gets there, with every
                district connected and nearly equal in population.
              </p>
            )}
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
        <h2>The same search, on real votes</h2>
        <p>
          The Ohio map divides the state into 4,321 squares, each five kilometers wide. Every square adds up the people
          counted there in the 2010 census and their votes for president in 2016, gathered from 8,882 precincts. The search
          then splits the state into 15 districts, the number Ohio has in Congress today.
        </p>
        <p>
          Blue won 46% of those votes, counting only the two main parties, so a proportional map would give it about 7
          districts. Depending on where the lines go, the search can give blue none of them, or as many as 12.
        </p>
        <p>
          The extremes show their work. Maps where blue wins 2 to 9 districts can keep fairly tidy shapes, but beyond that the
          borders start to twist, and the search may need a few attempts. Twelve is about as far as blue can go, because there
          are only so many red voters to pack away. Winning 14 is impossible with these votes, and 13 would take two districts holding
          nearly all of the reddest squares in the state.
        </p>
        <p>
          These aren’t Ohio’s real districts, and this isn’t a forecast. Real maps follow counties, cities and the Voting
          Rights Act, and they balance population far more closely than the {POPULATION_TOLERANCE * 100}% allowed here. The precinct data comes from
          the <a href="https://github.com/mggg-states/OH-shapefiles">Metric Geometry and Gerrymandering Group</a>, and both it
          and the squares made from it are shared under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>.
        </p>
      </section>

      <section className="prose" id="neutral">
        <h2>What happens when nobody picks the winner?</h2>
        <p>
          To find out, a program drew 20,000 Ohio maps without ever looking at the votes. It only kept the districts
          connected and within {POPULATION_TOLERANCE * 100}% of equal population. Only then were blue’s wins counted in each one.
        </p>
        <NeutralMaps yours={yours} />
        <p>
          Blue usually won 4 to 6 districts, and never fewer than 2 or more than 8. So a map where blue wins{' '}
          <a href="/redistricting/?place=ohio&blue=12">12</a> or <a href="/redistricting/?place=ohio&blue=0">none</a> never came
          up by chance here. Getting one took a search that was aiming for it. Blue’s 46% of the vote doesn’t
          usually turn into 46% of the seats, either, even when nobody is trying to favor a side.
        </p>
        <p>
          The maps come from a method called recombination. It merges two neighboring districts, splits them again at random, and
          repeats. Four separate runs started from very different maps, including ones where blue won none and 12, and
          all four gave nearly the same answer.
        </p>
        <p>
          This only describes maps made under these simple rules, from five-kilometer squares and a single election. Different
          rules or votes would move the numbers, so it can’t tell you whether any real Ohio map is fair.{' '}
          <a href={`${GITHUB}/ConnorRyanDev/blob/claude/project-thread-w5n2ae/scripts/neutral.ts`}>Read the code</a>.
        </p>
      </section>

      <section className="prose">
        <h2>It started as a Python simulator</h2>
        <p>
          The idea for this page came from an earlier project of mine, a simulator written in Python. For each target number of
          blue wins, its first version drew {runs} maps and scored them only on wins and compactness. Balanced 9–9 splits were easy to find, but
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
          That version never found a map with 5 or 13 blue wins. The live search finds both every time in testing. It gives credit
          for near misses and tries about 10,000 times as many changes, in seconds.
        </p>
        <p>
          Since then, the Python simulator has learned the same tricks. It gives credit for near misses, keeps districts within
          {' '}{POPULATION_TOLERANCE * 100}% of equal population, and tries 200,000 changes per map instead of 300. In a test of 140 maps per target, 127 hit 12 wins
          and 105 hit 4.
        </p>
      </section>

      <section className="prose">
        <h2>How the simulator draws a map</h2>
        <ol>
          <li><b>Place the voters.</b> Blue voters cluster around three city centers and thin out elsewhere. The totals are then adjusted to an exact tie.</li>
          <li><b>Divide the grid.</b> Recursive bisection splits it into {DISTRICTS} regions, trying a few cuts at each step and keeping the most compact one.</li>
          <li><b>Adjust the borders.</b> Simulated annealing moves one cell at a time between neighboring districts, scoring each move on compactness and how many voters each district is from the result you asked for.</li>
          <li><b>Keep districts connected.</b> Every district has to remain a single connected piece.</li>
        </ol>
        <p>
          The simulator can also start from flood fill, weighted k-means, recombination, node-flip, integer programming or a
          genetic algorithm. The 300-map results above all start from bisection.
        </p>
        <p>
          <a href={`${GITHUB}/Epsilon_Systems`}>See the simulator on GitHub</a>
        </p>
      </section>

      <section className="prose">
        <h2>About the maps</h2>
        <p>
          The voters in the city are made up and don’t represent any real place. The live search keeps every district within {POPULATION_TOLERANCE * 100}%
          of equal population. The first Python version didn’t, so the districts in its 300-map results can be up to {Math.ceil(Math.max(...plans.map((p) => p.maxDeviation)) * 100)}% larger or
          smaller than average. The average compactness of its maps ranges from{' '}
          {Math.min(...plans.map((p) => p.compactness)).toFixed(2)} to{' '}
          {Math.max(...plans.map((p) => p.compactness)).toFixed(2)} on the Polsby–Popper scale, where a circle scores 1.
        </p>
      </section>
    </ProjectFrame>
  );
}
