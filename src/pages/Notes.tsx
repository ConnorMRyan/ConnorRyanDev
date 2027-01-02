/** Oldest first. Lists show the newest first. */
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
  {
    path: '/notes/port/',
    title: '300 passing tests, and what they couldn’t see',
    text: 'The browser version of my battle game matched the Java original on all 300 attacks. The original had two bugs that no number of matches like those would show.',
  },
  {
    path: '/notes/finish-line/',
    title: 'The teacher who only shared the finish line',
    text: 'Three AI students copied a perfect teacher and learned nothing. Changing which moments they copied took them from 0% to 98%.',
  },
  {
    path: '/notes/adam/',
    title: 'The dial that Adam canceled out',
    text: 'Turning a training setting from 1 down to 0.05 made no difference, because the optimizer was quietly undoing it.',
  },
  {
    path: '/notes/lost-jobs/',
    title: 'The job that ran forever',
    text: 'When a worker died halfway through a simulation, its job said “Running” for good. Now another attempt starts within about half a minute.',
  },
  {
    path: '/notes/game-files/',
    title: 'Five generations, no instructions',
    text: 'My battle game can play with creatures from your own game files. Each generation stores them differently, and the page can’t trust any of it.',
  },
] as const;

export const NEWEST_NOTES = [...NOTES].reverse();

export default function Notes() {
  return (
    <section className="notes">
      <h1>Engineering notes</h1>
      <p>The detective work behind the projects: a score that broke its own rules, a search that had to learn what “close” means, a benchmark that failed its best contender, a perfect test score that hid two bugs, a teacher whose every lesson was the same, a dial that wasn’t doing its job, a job that nobody was running, and five kinds of game file with no guide to any of them.</p>
      <ul>
        {NEWEST_NOTES.map((n) => (
          <li key={n.path}>
            <h2><a href={n.path}>{n.title}</a></h2>
            <p>{n.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
