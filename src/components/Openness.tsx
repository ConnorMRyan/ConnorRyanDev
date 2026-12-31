import { useState } from 'react';

// Illustrative rewards for 24 shared experiences. These are not training results.
const rewards = [12, 71, 38, 90, 25, 55, 64, 8, 47, 82, 33, 60, 18, 76, 43, 95, 29, 52, 68, 15, 86, 40, 58, 22];

/** Shows how the baseline filter and openness decide what an agent learns from. */
export default function Openness() {
  const [baseline, setBaseline] = useState(45);
  const [omega, setOmega] = useState(0.4);
  const offered = rewards.filter((r) => r >= baseline).length;

  return (
    <figure className="openness">
      <svg viewBox="0 0 480 250" role="img" aria-label={`${offered} of ${rewards.length} shared experiences pass the baseline`}>
        {rewards.map((r, i) => {
          const pass = r >= baseline;
          return (
            <circle
              key={i}
              cx={20 + i * 19}
              cy={230 - r * 2.1}
              r="7.5"
              fill={pass ? 'var(--yellow)' : 'none'}
              fillOpacity={pass ? 0.25 + omega : 0}
              stroke={pass ? 'var(--yellow)' : '#fff'}
              strokeOpacity={pass ? 1 : 0.45}
              strokeWidth="1.5"
            />
          );
        })}
        <path d={`M0 ${230 - baseline * 2.1}H480`} stroke="#fff" strokeWidth="2" strokeDasharray="6 5" />
      </svg>
      <figcaption>
        <p aria-live="polite">
          <b>{offered} of {rewards.length}</b> experiences are worth learning from. Each one counts for{' '}
          <b>{Math.round(omega * 100)}%</b> of a normal lesson.
        </p>
        <label htmlFor="baseline">Agent’s own average reward <output>{baseline}</output></label>
        <input id="baseline" type="range" min="0" max="100" value={baseline} onChange={(e) => setBaseline(+e.target.value)} />
        <label htmlFor="omega">Openness (ω) <output>{omega.toFixed(2)}</output></label>
        <input id="omega" type="range" min="0.05" max="0.75" step="0.05" value={omega} onChange={(e) => setOmega(+e.target.value)} />
        <small>Illustration with made-up rewards, not training data.</small>
      </figcaption>
    </figure>
  );
}
