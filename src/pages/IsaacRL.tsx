import IsaacReplay from '../components/IsaacReplay';
import ProjectFrame from '../components/ProjectFrame';

/** 32 five-cell development floors from isaac-rl FLOOR.md and runs/nav_curriculum/report.json. */
const SWAP_SCORES = [
  { label: 'End-to-end floor PPO (v0.3)', wins: '0 / 32', pct: 0 },
  { label: 'Learned DAgger nav + frozen combat', wins: '25 / 32', pct: 78 },
  { label: 'Scripted nav + frozen combat', wins: '25 / 32', pct: 78 },
  { label: 'Scripted nav + scripted combat', wins: '29 / 32', pct: 91 },
];

/** 4-core CPU throughput at 4,096 lanes, difficulty-1 template rooms (PR #1). */
const SPEED_BARS = [
  { label: 'jax.vmap(step) (runs both cond branches)', rate: '105k steps/s', pct: 33 },
  { label: 'Sparse batch_step + unrolled 2D sums', rate: '316k steps/s', pct: 100 },
];

/** 5-seed difficulty-2 held-out room study from the fair-eval branch. */
const GENERALIZATION = [
  { label: 'Random player', rate: 9 },
  { label: 'PPO on 9 unseen rooms', rate: 24 },
  { label: 'PPO on seen rooms', rate: 36 },
];

/** Sprint 02 paired JAX -> Rust transfer pilot on 32 unseen single-enemy spawns (TRANSFER_PILOT.md). */
const TRANSFER_PILOT = [
  { engine: 'JAX random', clears: '32/32', ticks: '112.5', damage: '1.219' },
  { engine: 'JAX exported actor', clears: '32/32', ticks: '77.6', damage: '0.297' },
  { engine: 'Rust native random', clears: '31/32', ticks: '128.1', damage: '1.438' },
  { engine: 'Rust native (same JAX actor)', clears: '32/32', ticks: '79.3', damage: '0.297' },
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
        <h2>3× faster on CPU without changing a single trajectory</h2>
        <p>
          Under <code>jax.vmap</code>, a per-lane <code>lax.cond</code> runs both branches for every environment — rebuilding
          a room on every step even when only one lane cleared. Gathering only active transitions into sparse slabs and writing
          out 2D vector sums by hand (XLA on CPU reduces size-2 minor axes slowly) tripled environment throughput while keeping
          checkpoint evaluations identical.
        </p>
        <table className="bars kiln-scores">
          <thead><tr><th scope="col">Stepping path (4 CPU cores, 4,096 lanes)</th><th scope="col">Environment transitions / sec</th></tr></thead>
          <tbody>
            {SPEED_BARS.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td><i style={{ width: `${s.pct * 0.78}%` }} />{s.rate}</td>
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
        <h2>Two engines, one verified transfer contract</h2>
        <p>
          Forcing hundreds of heterogeneous items and enemy state machines through XLA fights what JAX is good at. The
          architecture splits cleanly across a versioned 800-feature observation and 9/5/2 action contract: JAX acts as the
          fast training simulator, while a standalone Rust simulator runs native dynamics and evaluates exported JSON actors
          without importing JAX.
        </p>
        <p>
          In the first Sprint 02 transfer pilot (7/7 shared cross-engine step fixtures passing, 2,536/2,536 native actor
          decisions matching NumPy), the same JAX-trained policy exported to JSON cleared all 32 unseen single-enemy spawns in
          both engines — cutting clear time and damage sharply over random play:
        </p>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Engine / controller</th>
              <th scope="col">Clears</th>
              <th scope="col">Mean ticks</th>
              <th scope="col">Mean damage</th>
            </tr>
          </thead>
          <tbody>
            {TRANSFER_PILOT.map((row) => (
              <tr key={row.engine}>
                <th scope="row">{row.engine}</th>
                <td>{row.clears}</td>
                <td>{row.ticks}</td>
                <td>{row.damage}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          On this simple single-enemy slice, random play already clears 31–32/32, so the meaningful gains are speed (128.1 →
          79.3 ticks in Rust) and damage taken (1.438 → 0.297 hearts). Next up: challenging the frozen exported actor with
          multiple enemies, projectiles, and obstacles, then bringing <a href="/coffeeshop/">CoffeeShop</a> experience sharing
          onto the multi-floor stack.
        </p>
      </section>

      <section className="prose">
        <h2>About this demo</h2>
        <p>
          The interactive side-by-side demo above is an independent TypeScript adaptation of the JAX 5-room floor mechanics
          running on procedural rooms, so you can generate new floor trees live in your browser and watch the doorway-navigation
          bottleneck directly. No original game assets, executables or derived room-bank files are bundled; all bar-chart
          numbers come from actual measured runs in the private <code>isaac-rl</code> repository.
        </p>
      </section>
    </ProjectFrame>
  );
}
