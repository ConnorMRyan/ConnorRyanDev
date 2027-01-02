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
            the same enemies. Watch how differently it goes, then take over from either one or play it from the start.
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
          The single-room tests are finished, and their rules are frozen so that scores stay comparable. Where{' '}
          <a href="/isaac-rl/">Isaac-RL</a> stress-tests RL on messy, reverse-engineered Flash dungeon mechanics and
          cross-engine transfer, Kilnrun stays the clean, original benchmark with zero legacy quirks. Next, I want to use
          Kilnrun to test whether agents that share experience, as they do in <a href="/coffeeshop/">CoffeeShop</a>, learn
          faster than agents on their own.
        </p>
      </section>

      <section className="prose">
        <h2>About this demo</h2>
        <p>
          Both replays are real runs of the Python game, and one pair of runs is an example, not a score. The version you play is a
          simpler one written for the browser. When you take over, the room, health, enemies and time carry over, while shots in
          the air and attack timers start fresh.
        </p>
      </section>
    </ProjectFrame>
  );
}
