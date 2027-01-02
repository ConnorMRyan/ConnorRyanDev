import KilnrunReplay from '../components/KilnrunReplay';
import ProjectFrame from '../components/ProjectFrame';

/** Win rates on 1,000 unseen Basic-Clear-v1 levels, from Kilnrun's docs/baselines/basic-v1.md. */
const SCORES = [
  { player: 'Random player', rate: 13 },
  { player: 'PPO agent', rate: 65 },
  { player: 'Scripted bot', rate: 97 },
];

export default function Kilnrun() {
  return (
    <ProjectFrame name="Kilnrun">
      <section className="kiln">
        <div className="kiln-head">
          <h1>Same room. Can you beat the bot?</h1>
          <p>
            Kilnrun is a game I’m building to test learning agents. Here a scripted bot and a random player face the same room with
            the same enemies. Pick one of four rooms, watch how differently it goes, then take over from either one or play it from the start.
          </p>
        </div>
        <KilnrunReplay />
      </section>

      <section className="prose">
        <h2>Built for learning agents</h2>
        <p>
          An agent may need millions of attempts to learn a game, so the game has to be fast. Kilnrun can run without drawing anything,
          its rules are compiled to machine code, and thousands of rooms move forward together in a single call.
        </p>
        <p>
          It’s also repeatable. The same starting numbers and the same actions always lead to the same fight, and recorded runs are checked on
          Linux, macOS and Windows. When two methods get different scores, the game itself isn’t the reason.
        </p>
      </section>

      <section className="prose">
        <h2>Who clears the room?</h2>
        <table className="bars kiln-scores">
          <thead><tr><th scope="col">Player</th><th scope="col">Rooms cleared, out of 1,000 it had never seen</th></tr></thead>
          <tbody>
            {SCORES.map((s) => <tr key={s.player}><th scope="row">{s.player}</th><td><i style={{ width: `${s.rate * 0.8}%` }} />{s.rate}%</td></tr>)}
          </tbody>
        </table>
        <p>
          PPO, a standard learning method, gets far past random play after 25 million steps of practice. The bot, which follows
          rules written by hand, is still well ahead, and that leaves plenty of room for a better learner. The PPO score is the average of
          the middle half of 10 training runs.
        </p>
      </section>

      <section className="prose">
        <h2>Where it’s going</h2>
        <p>
          The single-room tests are finished, and their rules are frozen so that scores stay comparable. The next step up is a small
          floor with one fight, an item to pick up and a boss. The scripted bot wins 81% of 1,000 unseen ones, and the random player
          wins none. In the first short training runs, PPO learned to fetch the item but hasn’t beaten the boss, so there’s a real
          challenge waiting.
        </p>
        <p>
          Where{' '}
          <a href="/isaac-rl/">Isaac-RL</a> stress-tests RL on branching multi-room dungeons, doorway navigation, and
          cross-engine transfer, Kilnrun stays the clean, minimalist single-room benchmark. Next, I want to use
          Kilnrun to test whether agents that share experience, as they do in <a href="/coffeeshop/">CoffeeShop</a>, learn
          faster than agents on their own.
        </p>
      </section>

      <section className="prose">
        <h2>About this demo</h2>
        <p>
          You’re playing by the real rules. The Python game’s rules are rewritten here for the browser, and a test replays 512 recorded
          runs from 256 rooms through both. They agree exactly after every tick, more than half a million in all. The replays above
          are real runs too, and when you take over, everything carries on from that moment, down to the shots in the air.
        </p>
        <p>
          One pair of runs is an example, not a score. The rooms come from the 1,000 that agents are scored on. They were picked for variety,
          including one that the bot loses.
        </p>
      </section>
    </ProjectFrame>
  );
}
