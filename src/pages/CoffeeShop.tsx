import Openness from '../components/Openness';
import { GITHUB } from '../components/Layout';

export default function CoffeeShop() {
  return (
    <>
      <section className="hero dark">
        <div>
          <h1>What if agents could choose who to listen to?</h1>
          <p>
            CoffeeShop is a multi-agent reinforcement learning framework. Agents train on their own, post what they
            learned to a shared pool, and take in other agents’ experience according to how open they are.
          </p>
          <p className="actions">
            <a className="primary" href={`${GITHUB}/CoffeeShop`}>Code on GitHub</a>
            <a href={`${GITHUB}/CoffeeShop/blob/master/COFFEESHOP.MD`}>Read the paper draft</a>
          </p>
        </div>
        <Openness />
      </section>

      <section className="prose">
        <h2>The problem: rare rewards</h2>
        <p>
          PPO is stable partly because it throws its experience away after each update. When useful rewards are rare,
          that is wasteful: one agent may stumble onto a breakthrough that the others never see. Sharing everything
          isn’t the answer either, because off-policy data can destabilize agents that were learning well.
        </p>
      </section>

      <section className="prose">
        <h2>How sharing works</h2>
        <ol>
          <li><b>Score.</b> A central critic measures how surprising each experience was, using its TD error.</li>
          <li><b>Keep the best.</b> A fixed-size buffer holds the highest-priority experiences, and older ones fade over time.</li>
          <li><b>Imitate, gently.</b> Agents learn from the top of the buffer by behavior cloning. Each agent’s openness, ω, scales how strongly.</li>
        </ol>
      </section>

      <section className="prose">
        <h2>Where it stands</h2>
        <dl>
          <dt>Built</dt>
          <dd>The critic, the priority buffer, a PPO agent, openness-weighted imitation, a population diversity metric, and wrappers for Overcooked, Crafter, NetHack and Melting Pot.</dd>
          <dt>Proposed in the paper</dt>
          <dd>Openness that each agent adjusts itself, rising with its own uncertainty, filtering by each agent’s average reward as shown above, and a “gossip factor” that cuts sharing when the whole population gets worse.</dd>
          <dt>Next</dt>
          <dd>Benchmark runs on Crafter and Overcooked against a plain PPO baseline. There are no published results yet.</dd>
        </dl>
      </section>
    </>
  );
}
