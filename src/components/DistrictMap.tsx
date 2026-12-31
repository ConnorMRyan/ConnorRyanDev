import { useMemo, useState } from 'react';
import { borderPath, cellPath, DISTRICTS, plans, SIZE, voters, winners } from '../redistricting';

const votersA = cellPath((i) => voters[i] === '0');

/** The same voters under different district lines, with a control to switch plans. */
export default function DistrictMap({ initial = 12 }: { initial?: number }) {
  const [wins, setWins] = useState(initial);
  const [view, setView] = useState<'districts' | 'voters'>('districts');
  const plan = plans.find((p) => p.wins === wins)!;

  const { borders, wonByA } = useMemo(() => {
    const won = winners(plan);
    return {
      borders: borderPath(plan.map),
      wonByA: cellPath((i) => won[plan.map.charCodeAt(i) - 97]),
    };
  }, [plan]);

  return (
    <figure className="map">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`Map of ${DISTRICTS} districts. Blue wins ${wins}, red wins ${DISTRICTS - wins}.`}
      >
        <rect width={SIZE} height={SIZE} fill="var(--red)" />
        <path d={view === 'voters' ? votersA : wonByA} fill="var(--blue)" />
        {view === 'districts' && <path d={votersA} fill="#fff" opacity="0.13" />}
        <path d={borders} stroke="#fff" strokeWidth="0.45" strokeLinecap="square" fill="none" />
      </svg>
      <figcaption>
        <p className="score" aria-live="polite">
          <b className="blue">Blue wins {wins}</b>
          <b className="red">Red wins {DISTRICTS - wins}</b>
        </p>
        <div className="controls">
          <div role="group" aria-label="District plan">
            {plans.map((p) => (
              <button key={p.wins} aria-pressed={p.wins === wins} onClick={() => setWins(p.wins)}>
                {p.wins}–{DISTRICTS - p.wins}
              </button>
            ))}
          </div>
          <button
            aria-pressed={view === 'voters'}
            onClick={() => setView(view === 'voters' ? 'districts' : 'voters')}
          >
            Show voters
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
