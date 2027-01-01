import { useState } from 'react';
import Attract from '../dooom/Attract';
import LiveMap from '../components/LiveMap';
import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';
import { NOTES } from './Notes';
import Mazes from '../components/Mazes';
import Surface from '../components/Surface';
import { LANDSCAPES } from '../live/optimizers';
import { useMotion } from '../live/useLoop';
import Sprite from '../nigirimon/Sprite';

const more = [
  {
    name: 'ZetaStar',
    text: 'A StarCraft II bot that scouts its opponent, chooses a build in response, and manages its economy and army separately.',
    tech: 'Python, python-sc2',
    href: `${GITHUB}/ZetaStar`,
  },
  {
    name: 'CAD/PDF blueprint engine',
    text: 'A document-understanding pipeline for technical drawings.',
    tech: 'PyMuPDF, OpenCV',
  },
  {
    name: 'Collatz paper',
    text: '“Structural Bounds, Entropic Collapse, and Transcendence in the Collatz Process”, 2025.',
    tech: 'Mathematics',
  },
];

export default function Home() {
  const [motion, toggleMotion] = useMotion();
  const [round, setRound] = useState(0);

  return (
    <>
      <section className="opening">
        <LiveMap initial={13}>
          <div className="intro">
            <h1>Connor Ryan</h1>
            <p className="role">Backend &amp; AI/ML Engineer</p>
            <p>
              I’m a mathematician turned software engineer, currently at JPMorgan Chase. I focus on backend systems,
              reinforcement learning and applied optimization, and my toolkit is Java with Spring and Python with FastAPI
              and Django.
            </p>
            <p>
              Outside of work, I build reinforcement learning agents and document-understanding pipelines, and I occasionally
              demake things that shouldn’t be demade.
            </p>
            <p className="actions">
              <a className="primary" href={`mailto:${EMAIL}`}>Email me</a>
              <a href={GITHUB}>GitHub</a>
              <a href={LINKEDIN}>LinkedIn</a>
            </p>
          </div>
        </LiveMap>
        <p className="aside">
          That map is being drawn live by an optimizer in your browser. <a href="/redistricting/">See how it works</a>
        </p>
      </section>

      <section className="work" id="projects">
        <div className="work-head">
          <h2>Projects you can play with</h2>
          <button aria-pressed={!motion} onClick={toggleMotion}>{motion ? 'Pause the demos' : 'Play the demos'}</button>
        </div>

        <div className="mosaic">
          <article className="tile ink wide">
            <Surface land={LANDSCAPES[0]} auto={motion} />
            <div>
              <h3><a href="/nadir/">ProjectNadir</a></h3>
              <p>
                Five optimizers race to the lowest point of a landscape. Press anywhere on the surface to start them from a new
                spot. The full Python benchmark runs 17 optimizers on 19 functions.
              </p>
              <p className="tech">Python, SciPy, Nevergrad</p>
            </div>
          </article>

          <article className="tile brick">
            <Attract playing={motion} />
            <div>
              <h3><a href="/dooom/">DOOOM</a></h3>
              <p>A first-person shooter that draws its world with raycasting and uses no image files. It plays itself until you take over.</p>
              <p className="tech">Python and pygame, ported to TypeScript</p>
            </div>
          </article>

          <article className="tile yellow">
            <div className="sushi" aria-hidden="true">
              {['wasabuff', 'sakeshi', 'ebiblade', 'tamagolem'].map((id) => <Sprite key={id} id={id} />)}
            </div>
            <div>
              <h3><a href="/nigirimon/">NigiriMon</a></h3>
              <p>Turn-based battles between sushi creatures. The battle engine began in 2020 as a Java command-line game, and this version is tested against the original.</p>
              <p className="tech">Java, TypeScript, React</p>
            </div>
          </article>

          <article className="tile blue wide">
            <Mazes openness={0.5} running={motion} limit={600} restartKey={round} label="Agents sharing experience" />
            <div>
              <h3><a href="/coffeeshop/">CoffeeShop</a></h3>
              <p>
                Eight agents learn the same maze by sharing their most surprising discoveries. Yellow marks the path each one
                has learned to the red exit. It’s a small demo of the idea behind CoffeeShop, my multi-agent reinforcement
                learning framework.
              </p>
              <p className="tech">PyTorch, NumPy, ONNX</p>
              <button onClick={() => setRound(round + 1)}>Start them over</button>
            </div>
          </article>
        </div>
      </section>

      <section className="more">
        <h2>Engineering notes</h2>
        <ul>
          {NOTES.map((n) => (
            <li key={n.path}>
              <h3><a href={n.path}>{n.title}</a></h3>
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="more">
        <h2>Also built</h2>
        <ul>
          {more.map((p) => (
            <li key={p.name}>
              <h3>{p.href ? <a href={p.href}>{p.name}</a> : p.name}</h3>
              <p>{p.text}</p>
              <p className="tech">{p.tech}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
