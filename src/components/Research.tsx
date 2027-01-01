import { GITHUB } from './Layout';

/** Three complementary projects, not three claims of a solved research problem. */
export default function Research() {
  return (
    <section className="research" id="research" aria-labelledby="research-title">
      <div className="research-head">
        <div>
          <p className="eyebrow">Current research</p>
          <h2 id="research-title">Can agents learn better together?</h2>
        </div>
        <p>
          My research asks whether independent learning agents can make more progress by selectively sharing useful
          experience. I’m building the algorithm, a controlled benchmark, and a more complex game environment to find out.
        </p>
      </div>
      <div className="research-grid">
        <article className="research-card">
          <p className="eyebrow">01 / The method</p>
          <h3><a href="/coffeeshop/">CoffeeShop</a></h3>
          <p>Independent PPO agents share discoveries through an experience broker. The goal is better sample efficiency without making every agent learn the same strategy.</p>
          <div className="research-result">
            <strong>0% to 98%</strong>
            <p>Maze success with a known teacher after changing which experiences were shared. A controlled toy experiment, not a general result.</p>
          </div>
          <p className="tech">Python · PyTorch · multi-agent RL</p>
          <div className="research-links">
            <a href="/coffeeshop/">Try the demo</a>
            <a href={`${GITHUB}/CoffeeShop`}>Source</a>
          </div>
        </article>
        <article className="research-card">
          <p className="eyebrow">02 / The benchmark</p>
          <h3>Kilnrun</h3>
          <p>A deterministic, batched room-crawler for testing control, exploration and item synergies under one evaluation protocol.</p>
          <div className="research-result">
            <strong>1,000</strong>
            <p>Held-out levels per evaluation, with frozen Basic-v1 tasks, golden replays and multi-seed PPO baselines.</p>
          </div>
          <p className="tech">Python · Numba · Gymnasium</p>
          <p className="research-status">Basic-v1 benchmark frozen · Source not public</p>
          <div className="research-links"><a href="#kilnrun-demo">Watch &amp; play</a></div>
        </article>
        <article className="research-card">
          <p className="eyebrow">03 / The harder domain</p>
          <h3>Isaac-RL</h3>
          <p>A reference-informed, JAX-native simulation inspired by the original Flash game, designed for large batches of roguelike combat and eventually full-floor runs.</p>
          <div className="research-result">
            <strong>48% to 83%</strong>
            <p>Two-room runs cleared, from random play to a trained PPO agent, over 64 test episodes. Full-game mechanics and generalization are still to be tested.</p>
          </div>
          <p className="tech">Python · JAX · PPO</p>
          <p className="research-status">Early prototype · Source not public</p>
        </article>
      </div>
      <div className="research-question">
        <p><b>Next experiment:</b> compare independent PPO with fixed and adaptive experience sharing on matched training budgets, using unseen levels and multiple training seeds. Whether learned openness wins is still an open question.</p>
        <a href="/notes/finish-line/">Why picking the right experience matters →</a>
      </div>
    </section>
  );
}
