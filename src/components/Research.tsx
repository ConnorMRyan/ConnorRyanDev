/** Three complementary projects, not three claims of a solved research problem. */
const STAGES = [
  {
    name: 'CoffeeShop',
    role: 'The method',
    result: '0% to 98%',
    meaning: 'Maze success with a teacher that already knew the way, after changing which experiences were shared. It’s a controlled toy experiment, not a general result.',
    status: 'Python, PyTorch',
    href: '/notes/finish-line/',
    link: 'Read how it happened',
  },
  {
    name: 'Kilnrun',
    role: 'The benchmark',
    result: '1,000 unseen levels',
    meaning: 'Played in every evaluation of this fast room-crawler. It tests control, exploration and item combinations under one fixed protocol, with PPO baselines over several seeds.',
    status: 'Python, Numba, Gymnasium. Source not public.',
    href: '/kilnrun/',
    link: 'Watch it and play it',
  },
  {
    name: 'Isaac-RL',
    role: 'The harder world',
    result: '0/32 to 25/32',
    meaning: 'Five-room branching floors cleared by swapping only room-to-room navigation on top of a frozen combat policy. It’s a JAX dungeon simulator inspired by The Binding of Isaac, built for long-horizon exploration and cross-engine transfer.',
    status: 'Python, JAX, Rust. Source not public.',
    href: '/isaac-rl/',
    link: 'Watch the floor demo',
  },
];

export default function Research() {
  return (
    <section className="band tone" id="research" aria-labelledby="research-title">
      <div className="band-head">
        <h2 id="research-title">Research: can agents learn better together?</h2>
        <p>
          I’m testing whether independent agents make more progress when they choose which experience to share. That takes a
          method, a controlled benchmark and a harder world to try it in.
        </p>
      </div>
      <div className="cards">
        {STAGES.map((s) => (
          <article className="card" key={s.name}>
            <h3>{s.name}</h3>
            <p className="tech">{s.role}</p>
            <p className="result">{s.result}</p>
            <p>{s.meaning}</p>
            <p className="tech">{s.status}</p>
            {s.href && <p className="card-link"><a href={s.href}>{s.link}</a></p>}
          </article>
        ))}
      </div>
      <p className="next-step">
        <b>Latest result: in the survival game Crafter, sharing hurt.</b> Over a million steps, agents that shared scored 3.7, against
        4.9 for agents that relearned only from their own experience and 5.1 for agents that did neither, over five runs of each.
        The likely cause is that copying four players at once blurs their habits together. So CoffeeShop
        now has a gate, where an agent copies a peer only while that peer is ahead. It helps in small test worlds, and Crafter is
        its next test. <a href="/coffeeshop/#results">Read what the tests show</a>
      </p>
    </section>
  );
}
