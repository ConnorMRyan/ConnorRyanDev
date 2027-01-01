import { GITHUB } from '../../components/Layout';
import Note from './Note';

const WEIGHTS = [0.05, 0.2, 0.5, 1];
/** Size of the first step, as a percentage of the step at weight 1. From adam_openness.py with more weights. */
const ROWS = [
  { name: 'Plain gradient descent, weight on the loss', steps: [5, 20, 50, 100] },
  { name: 'Adam, weight on the loss', steps: [100, 100, 100, 100] },
  { name: 'Adam, weight on the learning rate', steps: [5, 20, 50, 100] },
];

function Steps() {
  return (
    <figure>
      <table className="heat compare named">
        <thead>
          <tr><th scope="col">Size of the first step</th>{WEIGHTS.map((w) => <th key={w} scope="col">Weight {w}</th>)}</tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              {r.steps.map((n, i) => (
                <td key={WEIGHTS[i]} className={n >= 65 ? 'deep' : ''} style={{ background: `color-mix(in oklab, var(--mark) ${n}%, var(--pale))` }}>{n}%</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>How far one training step moves a small model, compared with the same step at weight 1. With Adam, a weight on the loss changes nothing.</figcaption>
    </figure>
  );
}

const MAZE = [
  { name: 'Openness 0.8', before: '98%', after: '98%' },
  { name: 'Openness 0.2', before: '98%', after: '2%' },
];

export default function Adam() {
  return (
    <Note
      path="/notes/adam/"
      lead="CoffeeShop has a setting for how strongly agents copy each other. In its simplest test, turning that setting from 1 down to 0.05 made no difference at all, because the optimizer was canceling it out."
      figure={<Steps />}
    >
      <h2>The dial</h2>
      <p>
        In <a href="/coffeeshop/">CoffeeShop</a>, AI agents learn partly by imitating each other’s best moments. Openness is the dial
        for that. Near 0, an agent should mostly ignore the others, and at 1 it should copy them at full strength.
      </p>
      <p>The original code did the obvious thing and multiplied the imitation loss by openness:</p>
      <pre tabIndex={0} role="region" aria-label="The original imitation loss"><code>{`loss = -(logp.mean() * omega)`}</code></pre>
      <p>
        With plain gradient descent, that works. A loss 20 times smaller has gradients 20 times smaller, so the agent takes a
        step 20 times smaller. But CoffeeShop trains with Adam, one of the most widely used optimizers in deep learning.
      </p>

      <h2>Where the weight goes</h2>
      <p>Adam doesn’t step by the size of the gradient. Leaving out some details, each step is:</p>
      <pre tabIndex={0} role="region" aria-label="Adam's step"><code>{`step = learning_rate * average(gradient) / sqrt(average(gradient²))`}</code></pre>
      <p>
        Multiply every gradient by 0.05 and the top of that fraction shrinks by 20. So does the bottom, and the two cancel. It’s one of
        Adam’s strengths, because it copes with losses of very different sizes. It also means that a constant weight on the loss
        can vanish.
      </p>

      <h2>Checking it without CoffeeShop</h2>
      <p>
        To rule out anything else in the framework, the test was cut down to a small classifier copying fixed labels. After 500 steps with
        Adam, the model trained at weight 0.05 had moved exactly as far as the one at weight 1, to five decimal places. Their
        results were the same too.
      </p>

      <h2>When the weight still counts</h2>
      <p>
        The cancellation is only complete when the weighted loss has the optimizer to itself. CoffeeShop’s agents also learn from
        their own experience through the same optimizer, and that loss isn’t weighted. Adam’s averages then mix the two, so the balance between
        them matters again.
      </p>
      <p>
        When the small test added a second loss like that, the dial came partly back to life. At weight 0.05, imitation made about 40% to 50% as much
        progress as it did at weight 1. So the dial wasn’t dead in CoffeeShop, but it was far weaker than it looked.
      </p>

      <h2>Fixing the dial made a result worse</h2>
      <p>
        The fix gives imitation an optimizer of its own, and openness now scales the learning rate, which Adam doesn’t cancel. Here’s
        what that did in a small maze where three agents learn the way from one that knows it:
      </p>
      <figure>
        <table className="sides">
          <thead>
            <tr><th scope="col">Agents reaching the exit</th><th scope="col">Openness on the loss</th><th scope="col">Openness on the learning rate</th></tr>
          </thead>
          <tbody>
            {MAZE.map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td>{r.before}</td><td>{r.after}</td></tr>)}
          </tbody>
        </table>
        <figcaption>Averages over 10 runs with the same amount of practice, and everyone’s steps shared.</figcaption>
      </figure>
      <p>
        At first glance, the fix broke openness 0.2. In fact, the old 98% was the warning sign: agents told to copy gently were learning
        as if they’d been told to copy hard. Now 0.2 really is gentle, and gentle was too slow for this much practice. With the dial working, the speed could be set on purpose: CoffeeShop’s agents now copy four times as fast, and <a href={`${GITHUB}/CoffeeShop/blob/d662a513d27e61601c9a1a57fc67752141bf1b64/results/openness.md`}>openness 0.2 reaches 98% again</a>.
      </p>
      <p>
        This is a separate problem from <a href="/notes/finish-line/">the teacher who only shared the finish line</a>. Fixing the
        dial did nothing for those agents, and they only learned once the choice of what to share had changed.
      </p>

      <h2>Limitations</h2>
      <ul>
        <li>None of this is a flaw in Adam, and the cancellation follows directly from its formula. What’s easy to miss is that a weight on the loss can look like a dial without being one.</li>
        <li>It applies to a weight that stays the same during training. One that changes as training goes on can still have an effect.</li>
        <li>Scaling the learning rate isn’t perfectly proportional over a long run. After 500 steps, the model at 0.05 had moved 12% as far as the one at 1, not 5%.</li>
      </ul>

      <h2>What I’d do next time</h2>
      <p>
        Test the dial before trusting any result that depends on it. Turn it to both ends, take one training step, and check that the
        size of the step changes. That takes seconds, and it would have caught this on the first day.
      </p>
      <p>
        See <a href={`${GITHUB}/CoffeeShop/blob/a5e037799594f0736e72376ea1ca3a886cc5de43/experiments/adam_openness.py`}>the small test</a>, which
        needs only PyTorch, along with <a href={`${GITHUB}/CoffeeShop/blob/a5e037799594f0736e72376ea1ca3a886cc5de43/results/fix_ablation.md`}>the maze results</a> and{' '}
        <a href={`${GITHUB}/CoffeeShop/blob/78e36ed/agents/ppo.py`}>the original loss</a> on GitHub.
      </p>
    </Note>
  );
}
