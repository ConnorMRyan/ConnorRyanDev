import { GITHUB } from '../../components/Layout';
import Note from './Note';

/** From running the Java game and the browser version on the same inputs. */
const ROWS = [
  { name: 'Same 300 attacks, no boosts', before: 'The recorded result', after: 'Matches all 300', browser: 'Matches all 300' },
  { name: 'Same attacks, target’s defenses boosted', before: 'Damage fell in 0 of 247', after: 'Damage fell in 247 of 247', browser: 'Damage fell in 247 of 247' },
  { name: 'Computer picks its strongest attack', before: '265 of 1,000 turns', after: '999 of 1,000 turns', browser: '1,000 of 1,000 turns' },
];

function Results() {
  return (
    <figure>
      <table className="sides">
        <thead>
          <tr><th scope="col">Check</th><th scope="col">Java, before</th><th scope="col">Java, fixed</th><th scope="col">Browser version</th></tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.name}><th scope="row">{r.name}</th><td>{r.before}</td><td>{r.after}</td><td>{r.browser}</td></tr>
          ))}
        </tbody>
      </table>
      <figcaption>Only the first row was in the original comparison. Of its 300 attacks, 247 did damage, and the rest missed or had no effect. The one turn the fixed game gets wrong is a near tie, 64.1 against 64.2 expected damage.</figcaption>
    </figure>
  );
}

export default function Port() {
  return (
    <Note
      path="/notes/port/"
      lead="NigiriMon’s browser version matched my Java game on every attack it was compared with. The Java game had two bugs all along, and a perfect score couldn’t show either of them."
      figure={<Results />}
    >
      <h2>A strict comparison</h2>
      <p>
        <a href="/nigirimon/">NigiriMon</a> runs on a battle engine I started in Java in 2020, rebuilt in TypeScript for the
        browser. To check the new engine, 300 attacks were recorded from the Java one, each with random stats, types, power and
        accuracy.
      </p>
      <p>
        The browser version even copies Java’s random number generator, so the same seed has to produce the same miss, the
        same critical hit and the same damage, down to the last point. All 300 matched.
      </p>

      <h2>Boosts that did nothing</h2>
      <p>
        Some moves raise a creature’s defense during a battle. The Java game recorded the boost, but its damage formula asked for the
        original defense:
      </p>
      <pre tabIndex={0} role="region" aria-label="Java damage formula"><code>{`user.getEffectiveATK() / (double) target.getDEF()`}</code></pre>
      <p>
        The attacker’s side included boosts and the defender’s side didn’t. Special attacks ignored boosts on both sides. When the
        300 attacks were run again with the target’s defense and special doubled, the Java damage didn’t change once. In the
        browser version, every attack that did damage did less.
      </p>

      <h2>A rival that picked its last attack</h2>
      <p>The computer player was meant to compare its moves and keep the best one:</p>
      <pre tabIndex={0} role="region" aria-label="Java computer player"><code>{`int oldDmg = 0;
for (MoveBase move : moves) {
    if (move.estimateEffect(user, target) > oldDmg) {
        choice = move;
    }
}`}</code></pre>
      <p>
        It never updated <code>oldDmg</code>, so every move that could do any damage beat zero, and the last one won. Across
        1,000 random matchups with four attacks each, it always chose the last attack that worked. That was the strongest one 265
        times, about what you’d get by guessing.
      </p>
      <p>
        Updating that number wouldn’t be enough, either. The estimate compared the two creatures’ special stats even for
        physical attacks, and it divided whole numbers, so the ratio rounded down to zero whenever the attacker’s was lower.
      </p>

      <h2>Why 300 matches couldn’t show it</h2>
      <p>
        Every recorded attack used two fresh creatures, so no boost was ever active. The comparison also supplied the move, so the
        computer’s choice never came up. More random attacks of the same kind would have matched just as well.
      </p>
      <p>
        There’s a deeper limit too. Comparing a port with its original shows that they agree, not that the original is right. If
        boosts had been included and the port had copied the bug, all 300 would still have matched.
      </p>

      <h2>After the fix</h2>
      <p>
        The browser version never had either bug, and now the Java game doesn’t either. Boosts count on both sides, and the
        computer estimates each attack with the right stats, including its chance to miss. Each fix comes with tests that fail on
        the old code.
      </p>
      <p>
        With the target’s defenses boosted, the two versions now agree on all 300 attacks as well. Without boosts, the fix didn’t
        change a single result, so the original 300 still match.
      </p>
      <p>
        Turn order, switching and items have their own tests, but they have never been compared with the Java version. “Matches
        on 300 attacks” is true. “Matches the original” would claim too much.
      </p>

      <h2>What I’d do next time</h2>
      <ul>
        <li>Vary the state of the battle as well as the numbers: boosts, burns and creatures that are already hurt.</li>
        <li>Add checks that don’t depend on the original, such as “raising defense must never increase damage”.</li>
        <li>Next to the number that passed, list what wasn’t compared.</li>
      </ul>
      <p>
        See <a href={`${GITHUB}/PokeMaven/pull/14`}>the fix</a>, and the original <a href={`${GITHUB}/PokeMaven/blob/298aa44f8b8b342ba26bf5befc8dacb98190417f/src/main/java/ActionStuff/Move/BattleMove.java`}>damage formula</a>{' '}
        and{' '}
        <a href={`${GITHUB}/PokeMaven/blob/298aa44f8b8b342ba26bf5befc8dacb98190417f/src/main/java/BattleStuff/Battle.java`}>computer player</a>, plus{' '}
        <a href={`${GITHUB}/ConnorRyanDev/blob/6fb57bcf86fee71471f8c290fa7e4d94ea346a4d/tests/engine.test.ts`}>the comparison test</a> on GitHub.
      </p>
    </Note>
  );
}
