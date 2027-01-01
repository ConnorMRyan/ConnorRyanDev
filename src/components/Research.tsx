import { useMotion } from '../live/useLoop';
import { project } from '../projects';
import { KilnrunAttract } from './KilnrunReplay';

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
    result: '48% to 83%',
    meaning: 'Two-room runs cleared, from random play to a trained PPO agent, over 64 test episodes. It’s a simulation inspired by the original Flash game. Full-game mechanics and generalization are still to be tested.',
    status: 'Python, JAX. Early prototype, source not public.',
  },
];

export default function Research() {
  const [motion] = useMotion();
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
      <article className="tile wide kiln" id="kilnrun-demo">
        <KilnrunAttract playing={motion} />
        <div>
          <h3><a href="/kilnrun/">Kilnrun</a></h3>
          <p>
            A game built to test learning agents, where thousands of rooms run at once and every fight can be replayed exactly.
            This is a scripted bot clearing one in nine seconds. Watch a random player try the same room, then take over.
          </p>
          <p className="tech">{project('Kilnrun').tech}</p>
        </div>
      </article>
      <p className="next-step">
        <b>Next experiment:</b> compare independent PPO with fixed and adaptive experience sharing on matched training budgets,
        using unseen levels and several training seeds. Whether learned openness wins is still an open question.
      </p>
    </section>
  );
}
