import { useState, type ReactNode } from 'react';
import Attract from '../dooom/Attract';
import { LANDSCAPES } from '../live/optimizers';
import { useMotion } from '../live/useLoop';
import Sprite from '../nigirimon/Sprite';
import Battle, { END } from './Battle';
import Mazes from './Mazes';
import Plan from './Plan';
import Surface from './Surface';

interface Project {
  name: string;
  path: string;
  color: string;
  text: string;
  tech: string;
  demo: (motion: boolean) => ReactNode;
}

/** The replay, from the moment the attack starts. */
function Comeback({ playing }: { playing: boolean }) {
  const [t, setT] = useState(375);
  return <Battle t={t} playing={playing} onTime={(next) => setT(next >= END ? 375 : next)} />;
}

const nadir: Project = {
  name: 'ProjectNadir',
  path: '/nadir/',
  color: 'ink',
  text: 'Five optimizers race down a live 3D landscape, drawn without a 3D library. Press anywhere to start a new race. Behind it is a Python benchmark that pits 17 optimizers against 19 functions.',
  tech: 'Python, SciPy, Nevergrad',
  demo: (motion) => <Surface land={LANDSCAPES[0]} auto={motion} />,
};
const coffeeShop: Project = {
  name: 'CoffeeShop',
  path: '/coffeeshop/',
  color: 'blue',
  text: 'My experimental framework for multi-agent reinforcement learning. Independent PPO agents pool their experience, a central Mediator scores which steps are worth learning from, and controlled tests probe when sharing helps and when it hurts. In this small demo, yellow trails show the way out as agents learn it.',
  tech: 'Multi-agent PPO, PyTorch, NumPy',
  demo: (motion) => <Mazes openness={0.5} running={motion} limit={600} label="Agents sharing experience" />,
};
const zetaStar: Project = {
  name: 'ZetaStar',
  path: '/zetastar/',
  color: 'ink',
  text: 'A StarCraft II bot that scouts its opponent, adapts its strategy and runs an entire economy and army on its own. Here it is in yellow, on its way to beating the game’s VeryHard AI.',
  tech: 'Python, python-sc2',
  demo: (motion) => <Comeback playing={motion} />,
};
const bluePrints: Project = {
  name: 'BluePrints',
  path: '/blueprints/',
  color: 'print',
  text: 'This floor plan came out of a PDF as real geometry, ready for CAD. The engine reads the drawing’s scale, so you can measure any wall, and it spots what changed between two versions.',
  tech: 'Python, PyMuPDF, OpenCV',
  demo: () => <Plan />,
};
const dooom: Project = {
  name: 'DOOOM',
  path: '/dooom/',
  color: 'brick',
  text: 'A playable first-person shooter with no game engine and not a single image file. Every brick and demon is drawn in code. It’s playing itself right now, so jump in and take over.',
  tech: 'Python and pygame, ported to TypeScript',
  demo: (motion) => <Attract playing={motion} />,
};
const pokeMaven: Project = {
  name: 'PokeMaven',
  path: '/nigirimon/',
  color: 'yellow',
  text: 'A turn-based battle engine in Java that I started in 2020. It loads creatures from a live API, settles who moves first and saves battles mid-fight. Play it as NigiriMon, a TypeScript port with sushi creatures that matches the Java on all 300 recorded attacks.',
  tech: 'Java, Maven, JUnit, TypeScript',
  demo: () => (
    <div className="sushi" aria-hidden="true">
      {['wasabuff', 'sakeshi', 'ebiblade', 'tamagolem'].map((id) => <Sprite key={id} id={id} />)}
    </div>
  ),
};

function Tile({ project: p, motion }: { project: Project; motion: boolean }) {
  return (
    <article className={`tile ${p.color}`}>
      {p.demo(motion)}
      <div>
        <h3><a href={p.path}>{p.name}</a></h3>
        <p>{p.text}</p>
        <p className="tech">{p.tech}</p>
      </div>
    </article>
  );
}

export default function Projects() {
  const [motion, toggleMotion] = useMotion();
  return (
    <section className="work" id="projects">
      <div className="work-head">
        <h2>Learning and optimization demos</h2>
        <button aria-pressed={!motion} onClick={toggleMotion}>{motion ? 'Pause the demos' : 'Play the demos'}</button>
      </div>
      <div className="threes">{[coffeeShop, nadir, zetaStar].map((p) => <Tile key={p.name} project={p} motion={motion} />)}</div>
      <div className="work-head"><h2>Tools and games</h2></div>
      <div className="threes">{[bluePrints, dooom, pokeMaven].map((p) => <Tile key={p.name} project={p} motion={motion} />)}</div>
    </section>
  );
}
