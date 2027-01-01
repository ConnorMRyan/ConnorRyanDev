import { GITHUB } from '../components/Layout';
import Game from '../nigirimon/Game';

export default function NigiriMon() {
  return (
    <>
      <section className="nigiri">
        <div className="intro">
          <h1>NigiriMon</h1>
          <p>Twelve sushi with opinions. Pick three, then take on the computer. The dex has everyone’s stats, moves and matchups.</p>
        </div>
        <Game />
      </section>

      <section className="prose">
        <h2>Where it came from</h2>
        <p>
          I started this in August 2020 as a command-line Java game called PokeMaven, which recreates first-generation
          Pokémon battles. This page runs its battle engine, ported to TypeScript, with original sushi creatures.
        </p>
        <p><a href={`${GITHUB}/PokeMaven`}>The Java original on GitHub</a></p>
      </section>

      <section className="prose">
        <h2>How a turn works</h2>
        <ol>
          <li><b>Order.</b> Switches go first, then priority moves. After that, the faster creature acts first.</li>
          <li><b>Damage.</b> Attack against defense, scaled by the move’s power, a small random roll and the type matchup. A move that matches its user’s type hits 50% harder.</li>
          <li><b>Critical hits.</b> The chance depends on speed, a quirk of the first-generation games.</li>
          <li><b>The rival.</b> It estimates the damage of each move, allowing for misses, and usually takes the best one. It drinks its tea when it’s in trouble.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Checking the port</h2>
        <p>
          The tests hold 300 attacks recorded from the Java version, with random stats, types and seeds. The TypeScript
          version has to reproduce every one exactly, down to the misses and critical hits. Another test has the computer play itself
          1,500 times, to check that every battle ends and that no creature is hopeless or unbeatable.
        </p>
      </section>
    </>
  );
}
