export const NOTES = [
  {
    path: '/notes/compactness/',
    title: 'The square that scored 3.14',
    text: 'A perfect score was 1. A bug in the perimeter count gave a plain square more than three, except in the corner, where it was exactly right.',
  },
  {
    path: '/notes/near-misses/',
    title: 'Give a search credit for getting close',
    text: 'Same algorithm, same 3 million moves. One way of scoring hit a hard target 0 times in 20, and the other hit it 19 times.',
  },
  {
    path: '/notes/benchmark/',
    title: 'The benchmark that failed its best optimizer',
    text: 'Powell’s method solved these problems every time. The results file said it crashed.',
  },
] as const;

export default function Notes() {
  return (
    <section className="notes">
      <h1>Engineering notes</h1>
      <p>Three problems from my projects: what went wrong, how it showed up, and what the fix cost.</p>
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
