import results from '../data/nadir.json' with { type: 'json' };

/** Every optimizer's place in the benchmark, with the range of places it could plausibly hold. */
export default function Ranking() {
  const last = results.ranking.length;
  const at = (place: number) => `${((place - 1) / (last - 1)) * 100}%`;
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Ranking">
      <table className="ranking">
        <thead>
          <tr><th scope="col">Optimizer</th><th scope="col">Likely rank, 1 to {last}</th><th scope="col">Average place</th><th scope="col">Solved</th></tr>
        </thead>
        <tbody>
          {results.ranking.map((r, i) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              <td>
                <div className="span" role="img" aria-label={`Ranked ${i + 1}, likely between ${r.from} and ${r.to}`}>
                  <i style={{ left: at(r.from), right: `calc(100% - ${at(r.to)})` }} />
                  <b style={{ left: at(i + 1) }} />
                </div>
              </td>
              <td>{r.place.toFixed(1)}</td>
              <td>{r.solved}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
