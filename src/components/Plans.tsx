import { useEffect, useState } from 'react';
import { borderPath, cellPath, DISTRICTS, plans, SIZE, winners } from '../redistricting';

const maps = plans.map((plan) => {
  const blue = winners(plan);
  return { wins: plan.wins, blue: cellPath((i) => blue[plan.map.charCodeAt(i) - 97]), borders: borderPath(plan.map) };
});
const even = maps.findIndex((m) => m.wins === DISTRICTS / 2);

/** The same voters under five maps that the Python simulator drew, one after another. */
export default function Plans({ playing }: { playing: boolean }) {
  const [shown, setShown] = useState(even);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setShown((n) => (n + 1) % maps.length), 2400);
    return () => clearInterval(id);
  }, [playing]);
  return (
    <div className="plans" role="img" aria-label="The same voters divided by five different maps, in which blue wins 6, 7, 9, 11 and 12 of 18 districts">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <rect width={SIZE} height={SIZE} fill="#f2583e" />
        {maps.map((m, i) => (
          <g key={m.wins} style={{ opacity: i === shown ? 1 : 0 }}>
            <rect width={SIZE} height={SIZE} fill="#f2583e" />
            <path d={m.blue} fill="#1f5fd6" />
            <path d={m.borders} stroke="#fff" strokeWidth="0.5" strokeLinecap="square" fill="none" />
          </g>
        ))}
      </svg>
      <p aria-hidden="true"><b>{maps[shown].wins}</b> of {DISTRICTS} districts go blue</p>
    </div>
  );
}
