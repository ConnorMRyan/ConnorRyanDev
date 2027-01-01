export const NOTES = [
  {
    path: '/notes/compactness/',
    title: 'The square that scored 3.14',
    text: 'A bug in my redistricting simulator could give a plain square more than three times the highest possible score, depending on where it sat on the map.',
  },
  {
    path: '/notes/near-misses/',
    title: 'Give a search credit for getting close',
    text: 'Changing how a search scores its progress took it from 0 successes in 20 tries to 19, with the same algorithm and the same number of moves.',
  },
  {
    path: '/notes/benchmark/',
    title: 'The benchmark that failed its best optimizer',
    text: 'Powell’s method could solve these problems every time, but a safety limit in my benchmark made it look like a failure.',
  },
] as const;

export default function Notes() {
  return (
    <section className="notes">
      <h1>Engineering notes</h1>
      <p>The detective work behind the projects: a score that broke its own rules, a search that had to learn what “close” means, and a benchmark that failed its best contender.</p>
      <ul>
        {NOTES.map((n) => (
          <li key={n.path}>
            <h2><a href={n.path}>{n.title}</a></h2>
            <p>{n.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
