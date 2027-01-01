import { useState } from 'react';
import Attract from '../dooom/Attract';
import LiveMap from '../components/LiveMap';
import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';
import { NOTES } from './Notes';
import { QUOTE } from './Readme';
import Mazes from '../components/Mazes';
import Battle, { END } from '../components/Battle';
import Plan from '../components/Plan';
import Surface from '../components/Surface';
import { LANDSCAPES } from '../live/optimizers';
import { useMotion } from '../live/useLoop';
import Sprite from '../nigirimon/Sprite';

const more = [
  {
    name: 'Collatz paper',
    text: '“Structural Bounds, Entropic Collapse, and Transcendence in the Collatz Process”, 2025.',
    tech: 'Mathematics',
  },
];

export default function Home() {
  const [motion, toggleMotion] = useMotion();
  const [round, setRound] = useState(0);
  const [game, setGame] = useState(375);

  return (
    <>
      <section className="opening">
        <LiveMap initial={13}>
          <div className="intro">
            <h1>Connor Ryan</h1>
            <p className="role">Backend &amp; AI/ML Engineer</p>
            <p>
              I’m a mathematician turned software engineer at JPMorgan Chase. I focus on backend systems, reinforcement
              learning and applied optimization, with a toolkit of Java, Spring, Python, FastAPI and Django.
            </p>
            <p>
              Outside of work, I teach agents to play games, build pipelines that read blueprints, and occasionally demake
              things that shouldn’t be demade.
            </p>
            <p className="actions">
              <a className="primary" href={`mailto:${EMAIL}`}>Email me</a>
              <a href={GITHUB}>GitHub</a>
              <a href={LINKEDIN}>LinkedIn</a>
            </p>
          </div>
        </LiveMap>
        <p className="aside">
          Your browser is drawing that map live, trying three million moves per search. <a href="/redistricting/">See how it works</a>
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
                Five optimizers race down a live 3D landscape, drawn without a 3D library. Press anywhere to start a new race.
                Behind it is a Python benchmark that pits 17 optimizers against 19 functions.
              </p>
              <p className="tech">Python, SciPy, Nevergrad</p>
            </div>
          </article>

          <article className="tile brick">
            <Attract playing={motion} />
            <div>
              <h3><a href="/dooom/">DOOOM</a></h3>
              <p>A playable first-person shooter with no game engine and not a single image file. Every brick and demon is drawn in code. It’s playing itself right now, so jump in and take over.</p>
              <p className="tech">Python and pygame, ported to TypeScript</p>
            </div>
          </article>

          <article className="tile yellow">
            <div className="sushi" aria-hidden="true">
              {['wasabuff', 'sakeshi', 'ebiblade', 'tamagolem'].map((id) => <Sprite key={id} id={id} />)}
            </div>
            <div>
              <h3><a href="/nigirimon/">NigiriMon</a></h3>
              <p>Build a team of sushi creatures and battle a rival that weighs every move. It runs on the battle engine I started in Java in 2020, rebuilt for the browser and matched to the original hit for hit.</p>
              <p className="tech">Java, TypeScript, React</p>
            </div>
          </article>

          <article className="tile blue wide">
            <Mazes openness={0.5} running={motion} limit={600} restartKey={round} label="Agents sharing experience" />
            <div>
              <h3><a href="/coffeeshop/">CoffeeShop</a></h3>
              <p>
                Alone, these agents almost never solve this maze. Sharing their biggest discoveries, they crack it together, and
                the yellow trails show them learning the way out. This is the idea behind CoffeeShop, my multi-agent
                reinforcement learning framework.
              </p>
              <p className="tech">PyTorch, NumPy, ONNX</p>
              <button onClick={() => setRound(round + 1)}>Start them over</button>
            </div>
          </article>

          <article className="tile ink full flip">
            <Battle t={game} playing={motion} onTime={(t) => setGame(t >= END ? 375 : t)} />
            <div>
              <h3><a href="/zetastar/">ZetaStar</a></h3>
              <p>
                A StarCraft II bot that scouts its opponent, adapts its strategy and runs an entire economy and army on its own.
                Here it is in yellow, outgunned at first, on its way to beating the game’s VeryHard AI.
              </p>
              <p className="tech">Python, python-sc2</p>
            </div>
          </article>

          <article className="tile print full">
            <Plan />
            <div>
              <h3><a href="/blueprints/">BluePrints</a></h3>
              <p>
                This floor plan came out of a PDF as real geometry, ready for CAD. The engine reads the drawing’s scale, so you can
                measure any wall, and it spots what changed between two versions even when one is crooked.
              </p>
              <p className="tech">Python, PyMuPDF, OpenCV</p>
            </div>
          </article>
        </div>
      </section>

      <section className="pledge">
        <blockquote>{QUOTE}</blockquote>
        <p><a href="/readme/">README for Future Employers</a></p>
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
              <h3>{p.name}</h3>
              <p>{p.text}</p>
              <p className="tech">{p.tech}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
