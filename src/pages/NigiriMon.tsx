import { GITHUB } from '../components/Layout';
import Game from '../nigirimon/Game';
import ProjectFrame from '../components/ProjectFrame';

const JAVA = `${GITHUB}/PokeMaven/blob/1cf756c856b05d70d8be763a0440b83d7cb1bb0e/src/main/java`;

/** Part of a real session of the Java game: two turns with the starter teams. */
const SESSION = `----pikachu----
------Moves-----
thunderbolt: Has 15 PP out of 15
quick-attack: Has 30 PP out of 30
slam: Has 20 PP out of 20
thunder-wave: Has 19 PP out of 20
----------------
> 1
pikachu did 95 to pidgeot with thunderbolt
  it was super effective!
pidgeot is fully paralyzed
--pikachu--   40 HP out of 141HP
--pidgeot--   69 HP out of 189HP (paralysis)
> 2
Red used a Super Potion on pikachu
pidgeot did 109 to pikachu with double-edge
pidgeot was hurt by the recoil`;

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
          <pre tabIndex={0} aria-label="Two turns in the Java game"><code>{SESSION}</code></pre>
          <figcaption>Two turns in the Java game, lightly trimmed. A battle can be saved and resumed later, even after the game is closed.</figcaption>
        </figure>
      </section>

      <section className="prose">
        <h2>Inside the engine</h2>
        <ol>
          <li><b>Every choice is an action.</b> Attacks, items and switches share one base class, so the turn code never needs to know which kind it has been given.</li>
          <li><b>One class runs the turn.</b> It puts both actions in order, skips any that are no longer legal, such as an attack from a creature that has just fainted, and saves burn and poison damage for the end of the turn.</li>
          <li><b>Data comes from a live API.</b> Creatures and moves are downloaded from <a href="https://pokeapi.co/">PokeAPI</a> the first time they’re needed, then kept on disk as JSON. </li>
          <li><b>The numbers are from 1996.</b> PokeAPI describes today’s games but also keeps older values, so the engine looks those up. Chansey gets its 105 Special back instead of 35, and Blizzard hits 90% of the time instead of 70%. Types from later generations are left out, so Magnemite is purely electric again.</li>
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
          74 tests cover turn order, damage, statuses, the computer’s choices, saving and data loading, and they run on every push.
          None of them needs the internet, because a small local web server stands in for PokeAPI. One test confirms that each
          creature is only downloaded once, and another plays 200 battles between two computers to confirm that they always end.
        </p>
        <p>
          128 of the first generation’s 165 moves can go on a team, with side effects such as Flamethrower’s chance to burn. The
          rest need things the engine doesn’t have yet, such as evasion and one-hit knockouts.
        </p>
      </section>

      <section className="prose">
        <h2>A rival that knows when to leave</h2>
        <p>
          The computer used to stay in every fight until its creature fainted. Now it compares how hard each side can hit the
          other. When it’s losing that comparison, it looks for a teammate who would do much better and can survive a hit on the
          way in. It stays if it can win the fight right now.
        </p>
        <p>
          To see whether that helps, I had the new rival play the old one 40,000 times in the browser version, with random teams. The
          new one won 54% of the battles. Both versions of the game now choose this way.
        </p>
        <p><a href={`${JAVA}/BattleStuff/AI.java`}>Read the computer player on GitHub</a></p>
      </section>

      <section className="nigiri" id="play">
        <div className="intro">
          <h2>NigiriMon, the browser port</h2>
          <p>Pick three of eighteen sushi creatures and take them through seven battles, from the Dishwasher to the Head Chef. Damage carries over, every win earns a reward, and you can close the page mid-battle and pick it up later.</p>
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
          The comparison doesn’t cover statuses, healing or switching, and the two versions don’t always agree on those. Sleep can
          last seven turns in the Java, as it did in the first generation, but two at most here. Condiments and the seven-battle
          run exist only in the browser. Each version has its own tests for these.
        </p>
      </section>

      <section className="prose">
        <h2>Balanced by playing itself</h2>
        <p>
          To find out which creatures were too strong, I had the computer play 8,000 full runs with random starting teams, then
          adjusted stats and moves and played 8,000 more.
        </p>
        <figure>
          <table className="sides">
            <thead>
              <tr><th scope="col">Runs won by teams that started with</th><th scope="col">Before</th><th scope="col">After</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">The strongest creature</th><td>37% (Unagizap)</td><td>29% (Ikazuchi)</td></tr>
              <tr><th scope="row">The weakest creature</th><td>10% (Unibarb)</td><td>17% (Tamagolem)</td></tr>
            </tbody>
          </table>
        </figure>
        <p>
          A smaller check runs before every update to this site. The computer plays itself 1,500 times to confirm that every
          battle ends and that no creature is hopeless or unbeatable.
        </p>
      </section>

      <section className="prose">
        <h2>Reading a game you own</h2>
        <p>
          The browser version can also play with creatures from your own copy of a Pokémon game, from the first generation to
          the fifth. None of these files comes with a guide to its contents, and each generation stores things differently, so
          each has its own reader. <a href="/notes/game-files/">The notes tell how they work</a>.
        </p>
        <ul>
          <li><b>Game Boy.</b> Pictures are packed bit by bit, in two layers that can depend on each other. Some tables are found by their shape, such as rows numbered 1 to 151.</li>
          <li><b>Game Boy Advance.</b> The reader starts from a few known addresses and follows pointers to the names, stats, moves, type chart and pictures.</li>
          <li><b>Nintendo DS.</b> The file holds folders of archives, with scrambled names and, in some games, scrambled pictures. Because it can be hundreds of megabytes, only the parts that are needed are read.</li>
          <li><b>Zips.</b> A zip with one game in it is opened with the browser’s own decompressor. The sizes written in a zip can be wrong, so the page counts what comes out and stops if it’s more than promised.</li>
        </ul>
        <p>
          The battles still follow NigiriMon’s rules, at level 50. Creatures keep what their own game gave them, such as separate
          special attack and special defense since the second generation, but abilities, held items and weather are left out. Each
          creature gets four moves it could know by then, chosen from the ones this engine can play.
        </p>
        <p>
          Your file stays with you. The page that reads it has no code for sending data, and its security policy tells the
          browser to refuse any connection it tries to open. The file is also treated as untrusted: every read is checked against its bounds, and a
          damaged creature is skipped. The tests run on made-up files, so nothing from a real game is part of this site. The readers have also been checked
          against real copies of Red, Crystal, Emerald, Platinum, Black and Black 2. With any other game, the page tells you it hasn’t been.
        </p>
      </section>
    </ProjectFrame>
  );
}
