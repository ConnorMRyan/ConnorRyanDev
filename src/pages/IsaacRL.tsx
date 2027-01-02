import IsaacReplay from '../components/IsaacReplay';
import ProjectFrame from '../components/ProjectFrame';

/** 32 five-cell development floors from isaac-rl FLOOR.md and runs/nav_curriculum/report.json. */
const SWAP_SCORES = [
  { label: 'End-to-end floor PPO (v0.3)', wins: '0 / 32', pct: 0 },
  { label: 'Learned DAgger nav + frozen combat', wins: '25 / 32', pct: 78 },
  { label: 'Scripted nav + frozen combat', wins: '25 / 32', pct: 78 },
  { label: 'Scripted nav + scripted combat', wins: '29 / 32', pct: 91 },
];

/** Verified throughput: 4-core CPU (4,096 lanes, PR #14) and RTX 3060 Ti CUDA (1,024 lanes, JAX 0.12.2). */
const SPEED_BARS = [
  { label: 'CPU jax.vmap(step) (4 cores, 4,096 lanes)', rate: '129k steps/s', pct: 13 },
  { label: 'CPU sparse batch_step — floor (4,096 lanes)', rate: '560k steps/s', pct: 57 },
  { label: 'CPU sparse batch_step — combat (4,096 lanes)', rate: '704k steps/s', pct: 71 },
  { label: 'RTX 3060 Ti CUDA — full PPO updates (1,024 lanes)', rate: '645k steps/s', pct: 65 },
  { label: 'RTX 3060 Ti CUDA — combat env (1,024 lanes)', rate: '989k steps/s', pct: 100 },
];

/** Local RTX 3060 Ti (8 GB, WSL2 CUDA 13) scaling snapshot at 1,024 parallel lanes. */
const CUDA_MATRIX = [
  { mode: 'Combat arena', envSps: '989k / s', ppoSps: '645k / s', vram: '344 MB' },
  { mode: '5-room floor', envSps: '840k / s', ppoSps: '517k / s', vram: '563 MB' },
  { mode: 'Grid-collision floor', envSps: '766k / s', ppoSps: '345k / s', vram: '568 MB' },
];

/** 5-seed difficulty-2 held-out room study from the fair-eval branch. */
const GENERALIZATION = [
  { label: 'Random player', rate: 9 },
  { label: 'PPO on 9 unseen rooms', rate: 24 },
  { label: 'PPO on seen rooms', rate: 36 },
];

/** Paired JAX -> Rust evaluation on 64 randomized dev layouts (16 strata: quadrants x 1-2 enemies x rocks). */
const TRANSFER_EVAL = [
  { controller: 'Old frozen actor (constant macro)', jax: '50/64 (18/32 rock)', rust: '49/64 (17/32 rock)', ticks: '211.9 / 210.3' },
  { controller: 'Horizontal-kite macro (post-hoc)', jax: '52/64 (20/32 rock)', rust: '52/64 (20/32 rock)', ticks: '176.3 / 171.0' },
  { controller: 'Uniform random', jax: '47/64', rust: '50/64', ticks: '211.9 / 191.6' },
  { controller: 'Scratch PPO — seed 0', jax: '61/64 (29/32 rock)', rust: '61/64 (29/32 rock)', ticks: '129.1 / 127.9' },
  { controller: 'Scratch PPO — seed 1', jax: '62/64 (30/32 rock)', rust: '62/64 (30/32 rock)', ticks: '119.3 / 117.4' },
];

export default function IsaacRL() {
  return (
    <ProjectFrame name="Isaac-RL">
      <section className="isaac">
        <div className="kiln-head">
          <h1>Fighting wasn’t the hard part. Walking through doors was.</h1>
          <p>
            Isaac-RL is an asset-free, JAX-native dungeon simulator and PPO trainer inspired by classic twin-stick roguelikes.
            When a combat-trained agent moved onto 5-room branching floors, it won 0 out of 32 — until
            swapping only room-to-room navigation jumped it to 25 out of 32 with the exact same frozen combat weights.
          </p>
        </div>
        <IsaacReplay />
      </section>

      <section className="prose">
        <h2>The controller-swap diagnostic</h2>
        <p>
          End-to-end PPO cleared individual rooms on a 5-cell floor, then timed out before reaching the boss. Adding a
          privileged route-potential shaping reward actually made stochastic combat clears worse. Before training longer,
          I froze the combat checkpoint and swapped in a separate navigator only after enemies died.
        </p>
        <table className="bars kiln-scores">
          <thead><tr><th scope="col">Controller</th><th scope="col">Boss wins across 32 five-cell floors</th></tr></thead>
          <tbody>
            {SWAP_SCORES.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td><i style={{ width: `${s.pct * 0.8}%` }} />{s.wins} ({s.pct}%)</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The combat policy already knew how to fight the boss — it had just been trained to dodge away from walls, so its
          movement head fought committing through doorways. Training a small local-movement MLP with DAgger (30,591 expert
          labels) matched the scripted navigator on both 32-floor development batches (25/32 wins each, zero timeouts).
        </p>
      </section>

      <section className="prose">
        <h2>From 129k to 989k steps/s — without changing a trajectory</h2>
        <p>
          Under <code>jax.vmap</code>, a per-lane <code>lax.cond</code> runs both branches for every environment — rebuilding
          a room on every step even when only one lane cleared. Gathering only active transitions into sparse slabs, writing
          out 2D vector sums by hand (XLA on CPU reduces size-2 minor axes slowly), and fixing a subtle <code>weak_type</code>{' '}
          mismatch that forced a hidden second JIT compile pushed 4-core CPU stepping from 129k to 704k arena transitions/s
          (560k on 5-room floors) while keeping trajectories identical.
        </p>
        <table className="bars kiln-scores">
          <thead><tr><th scope="col">Stepping path</th><th scope="col">Measured transitions / sec</th></tr></thead>
          <tbody>
            {SPEED_BARS.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td><i style={{ width: `${s.pct * 0.78}%` }} />{s.rate}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          On a single local RTX 3060 Ti (8 GB, WSL2 CUDA 13), isolated 1,024-lane benchmarks reach nearly a million
          environment steps per second and 645k full PPO transitions per second (rollout, GAE, and 4 epochs × 4 minibatches
          of Adam updates) while using under 570 MB of peak JAX allocator VRAM:
        </p>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Mode (1,024 lanes, RTX 3060 Ti)</th>
              <th scope="col">Env throughput</th>
              <th scope="col">Full PPO throughput</th>
              <th scope="col">Peak JAX VRAM (PPO)</th>
            </tr>
          </thead>
          <tbody>
            {CUDA_MATRIX.map((row) => (
              <tr key={row.mode}>
                <th scope="row">{row.mode}</th>
                <td>{row.envSps}</td>
                <td>{row.ppoSps}</td>
                <td>{row.vram}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="prose">
        <h2>Held-out rooms, not just held-out seeds</h2>
        <p>
          Evaluating on new random seeds still reused the same 31 room layouts from training. Splitting off 9 unseen rooms
          across 5 training seeds showed a clear memorization gap alongside genuine transfer:
        </p>
        <table className="bars kiln-scores">
          <thead><tr><th scope="col">Difficulty-2 three-room evaluation</th><th scope="col">Full episode clear rate</th></tr></thead>
          <tbody>
            {GENERALIZATION.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td><i style={{ width: `${s.rate * 1.8}%` }} />{s.rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="prose">
        <h2>Why build this alongside Kilnrun?</h2>
        <p>
          <a href="/kilnrun/">Kilnrun</a> and Isaac-RL are both top-down room-clearing RL environments, on purpose — they answer
          two different questions that are hard to test in the same codebase.
        </p>
        <p>
          <strong>Kilnrun is the clean control benchmark.</strong> Its rules are small, tight, and frozen so learning
          algorithms can be compared apples-to-apples across 1,000 unseen single-room arenas without extra moving parts.
        </p>
        <p>
          <strong>Isaac-RL is the complex multi-room dungeon testbed.</strong> Instead of a single clean arena, it layers
          inertia-heavy arcade movement, projectile arcs, branching floor graphs, locked doorways, treasure pedestals, and
          multi-phase bosses. It exists to test what breaks when RL scales past single-room combat — like door navigation
          failing at 0/32 — and whether a policy trained fast in JAX can transfer cleanly to a separate native Rust/C++ engine.
        </p>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Dimension</th>
              <th scope="col"><a href="/kilnrun/">Kilnrun</a></th>
              <th scope="col">Isaac-RL</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Role</th>
              <td>Clean, frozen single-room benchmark</td>
              <td>Multi-room exploration &amp; transfer testbed</td>
            </tr>
            <tr>
              <th scope="row">Mechanics</th>
              <td>Minimalist, controlled arena rules</td>
              <td>Inertia, branching floors, doors, items &amp; bosses</td>
            </tr>
            <tr>
              <th scope="row">Stack</th>
              <td>Python, Numba, Gymnasium</td>
              <td>JAX training sim → Rust native simulator</td>
            </tr>
            <tr>
              <th scope="row">Focus</th>
              <td>Single-room generalization (1,000 unseen rooms)</td>
              <td>Hierarchical navigation, long horizons &amp; engine transfer</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="prose">
        <h2>Two engines, one verified transfer contract — and catching a shortcut</h2>
        <p>
          Forcing hundreds of heterogeneous items and enemy state machines through XLA fights what JAX is good at. The
          architecture splits cleanly across a versioned 800-feature observation and 9/5/2 action contract: JAX acts as the
          fast training simulator, while a standalone Rust simulator runs native dynamics and evaluates exported JSON actors
          without importing JAX. Both engines pass the same deterministic step-fixture suite before any policy is evaluated.
        </p>
        <p>
          The first single-enemy transfer pilot looked great on paper — 32/32 clears in both JAX and Rust — until a
          512-episode stress audit caught that all 30,141 learned actions were the exact same constant macro (move up, shoot
          down), leaving obstacle and unused enemy input weights untouched. Replacing that easy setup with a 16-stratum
          randomized curriculum (four spawn quadrants, 1–2 enemies across all 8 slots, and obstructing rocks) forced real
          learning across two independent scratch PPO seeds (1.57M transitions each), with 15,703/15,703 native Rust
          decisions matching NumPy exactly:
        </p>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Controller (64 dev layouts)</th>
              <th scope="col">JAX clears</th>
              <th scope="col">Rust clears</th>
              <th scope="col">Mean ticks (JAX / Rust)</th>
            </tr>
          </thead>
          <tbody>
            {TRANSFER_EVAL.map((row) => (
              <tr key={row.controller}>
                <th scope="row">{row.controller}</th>
                <td>{row.jax}</td>
                <td>{row.rust}</td>
                <td>{row.ticks}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Both PPO seeds beat the old macro and their own dominant horizontal-kite macro by 9–10 clears (29–30/32 on
          obstructed layouts vs 17–20/32 for fixed macros) with identical clear/fail outcomes on all 64 paired layouts across
          JAX and Rust. Even so, a counterfactual probe showed both policies still lean heavily on horizontal kiting
          (0/72 initial-aim switches).
        </p>
        <h3>Then the enemies started shooting back</h3>
        <p>
          Both engines now have flying enemies that fire aimed shots. A policy trained against them cleared 61 of 64 held-out
          layouts in JAX and in Rust, and it started to dodge live bullets. It still didn’t learn to aim: it flew to the left
          wall and fired right, which was enough to win. Putting pits between the player and the enemies blocked that trick, and
          the best policy fell to 44 of 64. A simple script that aims by looking only at the pits cleared 51, so learning to aim
          at the enemy itself is still unsolved. Next is a fair test of a network that reads each enemy separately, against the
          current one at the same size and training budget.
        </p>
      </section>

      <section className="prose">
        <h2>About this demo</h2>
        <p>
          The interactive side-by-side demo above is an independent TypeScript adaptation of the JAX 5-room floor mechanics
          running on procedural rooms, so you can generate new floor trees live in your browser and watch the doorway-navigation
          bottleneck directly. It includes no original game assets, and all bar-chart
          numbers come from actual measured runs in the private <code>isaac-rl</code> repository.
        </p>
      </section>
    </ProjectFrame>
  );
}
