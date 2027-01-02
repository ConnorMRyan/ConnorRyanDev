import neutral from '../data/neutral.json' with { type: 'json' };

const { maps, wins } = neutral;
const top = Math.max(...wins);

function percent(n: number): string {
  if (n === 0) return '0';
  const p = (100 * n) / maps;
  return p < 1 ? '<1%' : `${Math.round(p)}%`;
}

/** How often blue won each number of Ohio's districts when the maps were drawn without looking at votes. */
export default function NeutralMaps({ yours }: { yours: number | null }) {
  return (
    <figure className="neutral">
      <div role="img" aria-label={`Share of ${maps.toLocaleString('en-US')} neutral maps by districts blue won: ${wins.map((n, k) => (n ? `${k} districts, ${percent(n)}` : '')).filter(Boolean).join('; ')}. Every other number never came up.`}>
        {wins.map((n, k) => (
          <div key={k} className={k === yours ? 'yours' : undefined}>
            <span>{percent(n)}</span>
            <i style={{ height: `${(n / top) * 150}px` }} />
            <b>{k}</b>
          </div>
        ))}
      </div>
      <figcaption>
        Districts blue wins, out of 15.{' '}
        {yours === null
          ? 'Switch the map above to Ohio to see where your own map falls.'
          : wins[yours]
            ? `In your map above, blue wins ${yours}, which happened in ${wins[yours].toLocaleString('en-US')} of the ${maps.toLocaleString('en-US')} neutral maps.`
            : `In your map above, blue wins ${yours}, which never happened in the ${maps.toLocaleString('en-US')} neutral maps.`}
      </figcaption>
    </figure>
  );
}
