import { GITHUB } from '../components/Layout';
import Game from '../nigirimon/Game';

export default function NigiriMon() {
  return (
    <>
      <section className="nigiri">
        <div className="intro">
          <h1>NigiriMon</h1>
          <p>Twelve sushi creatures, and room for three on your team. Study the dex, find your matchups and take down a rival that weighs every move.</p>
        </div>
        <Game />
      </section>

      <section className="prose">
        <h2>Where the game came from</h2>
        <p>
          In August 2020, I started a command-line Java game called PokeMaven that recreates first-generation Pokémon battles.
          NigiriMon runs on the same battle engine, ported to TypeScript, with a cast of original sushi creatures.
        </p>
        <p><a href={`${GITHUB}/PokeMaven`}>See the Java original on GitHub</a></p>
      </section>

      <section className="prose">
        <h2>How a turn works</h2>
        <ol>
          <li><b>Turn order.</b> Switching happens first, followed by priority moves. Otherwise, the faster creature goes first.</li>
          <li><b>Damage.</b> The attacker’s attack is weighed against the defender’s defense, then scaled by the move’s power, the type matchup and a small random factor. Moves that match their user’s type do 50% more damage.</li>
          <li><b>Critical hits.</b> Faster creatures land more of them, a quirk carried over from the first-generation games.</li>
          <li><b>The rival.</b> The computer estimates how much damage each move will do, allowing for misses, and usually picks the best one. When its creature is in trouble, it drinks its green tea.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Checked against the original, hit for hit</h2>
        <p>
          The Java game is the reference for how attacks should behave. An automated parity suite replays 300 attacks recorded from
          it, with random stats, types and seeds, and compares each result in the browser version, misses and critical hits
          included. All 300 match, and the suite runs again before every update to this site. It compares single attacks, not
          whole battles. The Java game had two bugs that those 300 matches couldn’t reveal, and{' '}
          <a href="/notes/port/">the full story is in the notes</a>.
        </p>
        <p>
          For balance, the computer also plays itself 1,500 times to confirm that every battle ends and that no
          creature is hopeless or unbeatable.
        </p>
      </section>
    </>
  );
}
