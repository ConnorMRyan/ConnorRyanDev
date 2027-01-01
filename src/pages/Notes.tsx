export const NOTES = [
  {
    path: '/notes/compactness/',
    date: '2026-12-31',
    title: 'The square that scored 3.14',
    text: 'A bug in my redistricting simulator could give a plain square more than three times the highest possible score, depending on where it sat on the map.',
  },
  {
    path: '/notes/near-misses/',
    date: '2026-12-31',
    title: 'Give a search credit for getting close',
    text: 'Changing how a search scores its progress took it from 0 successes in 20 tries to 19, with the same algorithm and the same number of moves.',
  },
  {
    path: '/notes/benchmark/',
    date: '2026-12-31',
    title: 'The benchmark that failed its best optimizer',
    text: 'Powell’s method could solve these problems every time, but a safety limit in my benchmark made it look like a failure.',
  },
  {
    path: '/notes/port/',
    date: '2027-01-01',
    title: '300 passing tests, and what they couldn’t see',
    text: 'The browser version of my battle game matched the Java original on all 300 attacks. The original had two bugs that no number of matches like those would show.',
  },
  {
    path: '/notes/finish-line/',
    date: '2027-01-01',
    title: 'The teacher who only shared the finish line',
    text: 'Three AI students copied a perfect teacher and learned nothing. Changing which moments they copied took them from 0% to 98%.',
  },
  {
    path: '/notes/adam/',
    date: '2027-01-01',
    title: 'The dial that Adam canceled out',
    text: 'Turning a training setting from 1 down to 0.05 made no difference, because the optimizer was quietly undoing it.',
  },
] as const;

export const NEWEST_NOTES = [...NOTES].sort((a, b) => b.date.localeCompare(a.date));

/** When a note was first published. The fixed time zone keeps the built page and the browser in agreement. */
export function NoteDate({ date }: { date: string }) {
  const text = new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
  return <time className="note-date" dateTime={date}>{text}</time>;
}

export default function Notes() {
  return (
    <section className="notes">
      <h1>Engineering notes</h1>
      <p>The detective work behind the projects: a score that broke its own rules, a search that had to learn what “close” means, a benchmark that failed its best contender, a perfect test score that hid two bugs, a teacher whose every lesson was the same, and a dial that wasn’t doing its job.</p>
      <ul>
        {NEWEST_NOTES.map((n) => (
          <li key={n.path}>
            <div>
              <h2><a href={n.path}>{n.title}</a></h2>
              <NoteDate date={n.date} />
            </div>
            <p>{n.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
