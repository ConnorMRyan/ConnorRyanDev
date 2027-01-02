import type { Tally } from '../live/annealer';

interface Props {
  tallies: Tally[];
  selected: number | null;
  onSelect: (district: number | null) => void;
  busy: boolean;
  /** Whether everyone here is a voter, as in the made-up city. */
  voters: boolean;
}

const share = ({ blue, red }: Tally) => blue / (blue + red);
const whole = (n: number) => n.toLocaleString('en-US');

function describe(t: Tally, average: number, voters: boolean): string {
  const winner = t.blue > t.red ? 'Blue' : 'Red';
  const [most, least] = t.blue > t.red ? [t.blue, t.red] : [t.red, t.blue];
  if (most === least) return `This district is tied, ${whole(most)} votes each.`;
  const off = (t.people / average - 1) * 100;
  const size = Math.abs(off) < 0.05 ? 'exactly average' : `${Math.abs(off).toFixed(1)}% ${off > 0 ? 'above' : 'below'} average`;
  return `${winner} wins this district with ${((100 * most) / (most + least)).toFixed(1)}% of the vote, ${whole(most)} to ${whole(least)}. `
    + `It holds ${whole(t.people)} ${voters ? 'voters' : 'people'}, ${size}.`;
}

/** Every district's vote, from the reddest to the bluest. Lopsided ends show where voters were packed together. */
export default function Districts({ tallies, selected, onSelect, busy, voters }: Props) {
  const average = tallies.reduce((n, t) => n + t.people, 0) / tallies.length;
  const order = tallies.map((_, d) => d).sort((a, b) => share(tallies[a]) - share(tallies[b]));
  return (
    <div className="districts">
      <h2>District by district</h2>
      <p>
        Each bar is one district, and its blue part is blue’s share of the vote. Pick one here or on the map. Bars far from
        the middle line are districts where one side’s voters are packed together.
      </p>
      <div className="bars-row" role="group" aria-label="Districts, from the reddest to the bluest">
        {order.map((d) => {
          const percent = Math.round(share(tallies[d]) * 100);
          return (
            <button
              key={d}
              disabled={busy}
              aria-pressed={d === selected}
              aria-label={`${tallies[d].blue > tallies[d].red ? 'Blue' : 'Red'} district, ${percent}% blue`}
              onClick={() => onSelect(d === selected ? null : d)}
            >
              <i style={{ height: `${percent}%` }} />
            </button>
          );
        })}
      </div>
      <p className="note" role="status">
        {busy ? 'You can pick a district when the search ends.' : selected === null ? 'No district picked yet.' : describe(tallies[selected], average, voters)}
      </p>
    </div>
  );
}
