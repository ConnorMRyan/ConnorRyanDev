import { GITHUB } from '../components/Layout';
import Game from '../nigirimon/Game';
import ProjectFrame from '../components/ProjectFrame';

const JAVA = `${GITHUB}/PokeMaven/blob/6ee659c78b1ad5132e182657b9e738569479e336/src/main/java`;

/** Part of a real session of the Java game: one turn, then saving the battle. */
const SESSION = `----snorlax----
------Moves-----
body-slam: Has 15 PP out of 15
earthquake: Has 10 PP out of 10
headbutt: Has 15 PP out of 15
ice-punch: Has 15 PP out of 15
----------------
> 1
blastoise did 63 to snorlax with surf
snorlax did 116 to blastoise with body-slam
  and it was a crit
--snorlax--    203 HP out of 266HP
--blastoise--   69 HP out of 185HP
> 4
Enter save name:
> demo
Battle saved to demo.json`;

const TURN_ORDER = `actionQueue.sort(Comparator
    .comparingInt((TurnAction turnAction) -> turnAction.getAction().getPriority())
    .thenComparingInt(turnAction -> turnAction.getActingTeam().activeMonster.getEffectiveSPD())
    .thenComparingInt(turnAction -> turnAction == firstAction ? 1 : 0)
    .reversed());`;

export default function NigiriMon() {
  return (
    <ProjectFrame name="PokeMaven">
      <section className="engine">
        <div className="intro">
          <h1>PokeMaven</h1>
          <p>
            A turn-based battle engine in Java. I started it in August 2020 to recreate first-generation Pokémon battles, and it
            runs from the command line, against the computer or a friend at the same keyboard.
          </p>
          <p>It also has a browser port called NigiriMon, with sushi in place of Pokémon, which you can play right here.</p>
          <p className="actions">
            <a className="primary" href="#play">Play the browser port</a>
            <a href={`${GITHUB}/PokeMaven`}>See the Java source</a>
          </p>
        </div>
        <figure>
          <pre tabIndex={0} aria-label="A turn in the Java game"><code>{SESSION}</code></pre>
          <figcaption>A turn in the Java game, lightly trimmed. The save can be resumed later, even after the game is closed.</figcaption>
        </figure>
      </section>

      <section className="prose">
        <h2>Inside the engine</h2>
        <ol>
          <li><b>Every choice is an action.</b> Attacks, items and switches share one base class, so the turn code never needs to know which kind it has been given.</li>
          <li><b>One class runs the turn.</b> It puts both actions in order, skips any that are no longer legal, such as an attack from a creature that has just fainted, and saves effects like burn damage for the end of the turn.</li>
          <li><b>Data comes from a live API.</b> Creatures and moves are downloaded from <a href="https://pokeapi.co/">PokeAPI</a> the first time they’re needed, then kept on disk as JSON. Types that arrived in later generations are filtered out, which gives Magnemite its original typing back.</li>
          <li><b>Battles can be saved.</b> Both teams, their health and their remaining moves are written to a JSON file. Each move records its own type, so it comes back as the right kind of Java object.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Who goes first?</h2>
        <p>
          Turn order comes down to one sort. Priority counts first, then speed after any paralysis, and a tie goes to the first
          player.
        </p>
        <pre tabIndex={0} aria-label="Java code that decides turn order"><code>{TURN_ORDER}</code></pre>
        <p><a href={`${JAVA}/BattleStuff/TurnResolver.java`}>Read the turn code on GitHub</a></p>
      </section>

      <section className="prose">
        <h2>How it’s tested</h2>
        <p>
          44 tests cover turn order, damage, stat boosts, the computer’s choices and data loading, and they run on every push.
          None of them needs the internet, because a small local web server stands in for PokeAPI. One test confirms that each
          creature is only downloaded once, and another that a made-up name can’t reach files outside the data folder.
        </p>
        <p>
          A few things are still to come. Moves that do no damage can’t be added to a team yet, teams start without items, and
          side effects such as a chance to burn are skipped.
        </p>
      </section>

      <section className="nigiri" id="play">
        <div className="intro">
          <h2>NigiriMon, the browser port</h2>
          <p>Twelve sushi creatures, and room for three on your team. Study the dex, find your matchups and take down a rival that weighs every move.</p>
        </div>
        <Game />
      </section>

      <section className="prose">
        <h2>The port, checked hit for hit</h2>
        <p>
          NigiriMon is the same battle engine rewritten in TypeScript, and the Java game is the reference for how attacks should
          behave. An automated suite replays 300 attacks recorded from the Java, with random stats, types and seeds, and
          compares each result in the browser version, misses and critical hits included. All 300 match, and the suite runs again
          before every update to this site.
        </p>
        <p>
          It compares single attacks, not whole battles. The Java game had two bugs that those 300 matches couldn’t reveal, and{' '}
          <a href="/notes/port/">the full story is in the notes</a>.
        </p>
        <p>
          For balance, the computer also plays itself 1,500 times to confirm that every battle ends and that no creature is
          hopeless or unbeatable.
        </p>
      </section>
    </ProjectFrame>
  );
}
