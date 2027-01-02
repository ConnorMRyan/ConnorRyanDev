import { useState, type ReactNode } from 'react';
import Attract from '../dooom/Attract';
import { LANDSCAPES } from '../live/optimizers';
import { useMotion } from '../live/useLoop';
import Sprite from '../nigirimon/Sprite';
import { project, source, type ProjectName } from '../projects';
import Battle, { WIN } from './Battle';
import { IsaacAttract } from './IsaacReplay';
import { KilnrunAttract } from './KilnrunReplay';
import Mazes from './Mazes';
import Plan from './Plan';
import Plans from './Plans';
import Surface from './Surface';

interface Project {
  name: ProjectName;
  color: string;
  text: string;
  demo: (motion: boolean) => ReactNode;
}

/** The replay, from the moment the attack starts. */
function Comeback({ playing }: { playing: boolean }) {
  const [t, setT] = useState(375);
  return <Battle t={t} playing={playing} onTime={(next) => setT(next >= WIN.end ? 375 : next)} />;
}

const epsilon: Project = {
  name: 'Epsilon',
  color: 'paper',
  text: 'A Python simulator that draws voting districts seven different ways, with a web API and background workers that recover lost jobs. Redraw Ohio in your browser, and the same votes give blue anywhere from 0 to 12 of 15 districts.',
  demo: (motion) => <Plans playing={motion} />,
};
const kilnrun: Project = {
  name: 'Kilnrun',
  color: 'kiln',
  text: 'An original, frozen-rule benchmark game built from scratch for apples-to-apples RL evaluation across 1,000 unseen rooms. This is a scripted bot clearing one in nine seconds — try the same room yourself.',
  demo: (motion) => <KilnrunAttract playing={motion} />,
};
const nadir: Project = {
  name: 'ProjectNadir',
  color: 'ink',
  text: 'Six optimizers race down a live 3D landscape, drawn without a 3D library. Press anywhere to start a new race. Behind it is a Python benchmark that gives 16 optimizers the same budget on 17 functions and ranks them.',
  demo: (motion) => <Surface land={LANDSCAPES[0]} auto={motion} />,
};
const coffeeShop: Project = {
  name: 'CoffeeShop',
  color: 'blue',
  text: 'My framework for AI agents that learn from each other. They pool their experience, and a central Mediator scores which steps are worth copying. In this small demo, yellow trails show the way out as the agents learn it.',
  demo: (motion) => <Mazes openness={0.5} running={motion} limit={600} label="Agents sharing experience" />,
};
const isaacRL: Project = {
  name: 'Isaac-RL',
  color: 'isaac',
  text: 'An asset-free JAX roguelike dungeon simulator built to test multi-room exploration, controller swaps (0/32 to 25/32 boss wins), and sim-to-native policy transfer across branching floors.',
  demo: (motion) => <IsaacAttract playing={motion} />,
};
const zetaStar: Project = {
  name: 'ZetaStar',
  color: 'ink',
  text: 'A StarCraft II bot that scouts its opponent, adapts its strategy and runs an entire economy and army on its own. Here it is in yellow, on its way to beating the game’s VeryHard AI.',
  demo: (motion) => <Comeback playing={motion} />,
};
const bluePrints: Project = {
  name: 'BluePrints',
  color: 'print',
  text: 'This floor plan came out of a PDF as real geometry, ready for CAD. The engine reads the drawing’s scale, so you can measure any wall, and it spots what changed between two versions.',
  demo: () => <Plan />,
};
const dooom: Project = {
  name: 'DOOOM',
  color: 'brick',
  text: 'A playable first-person shooter with no game engine and not a single image file. Every brick and demon is drawn in code. It’s playing itself right now, so jump in and take over.',
  demo: (motion) => <Attract playing={motion} />,
};
const pokeMaven: Project = {
  name: 'PokeMaven',
  color: 'yellow',
  text: 'A turn-based battle engine in Java that I started in 2020. It loads creatures from a live API, settles who moves first and saves battles mid-fight. Play it as NigiriMon, a TypeScript port that matches the Java on all 300 recorded attacks, and take a team of sushi creatures through a run of seven rivals.',
  demo: () => (
    <div className="sushi" aria-hidden="true">
      {['wasabuff', 'sakeshi', 'ebiblade', 'tamagolem'].map((id) => <Sprite key={id} id={id} />)}
    </div>
  ),
};

function Tile({ project: p, motion }: { project: Project; motion: boolean }) {
  const { path, tech } = project(p.name);
  return (
    <article className={`tile ${p.color}`}>
      {p.demo(motion)}
      <div>
        <h4><a href={path}>{p.name}</a></h4>
        <p>{p.text}</p>
        <p className="tech">{tech}</p>
        <p className="tile-links">{source(p.name) ? <a href={source(p.name)}>Source on GitHub</a> : <span>Source not public</span>}</p>
      </div>
    </article>
  );
}

const GROUPS = [
  { title: 'Engines and tools', projects: [epsilon, pokeMaven, bluePrints, dooom] },
  { title: 'AI and optimization', projects: [coffeeShop, isaacRL, kilnrun, nadir, zetaStar] },
];

export default function Projects() {
  const [motion, toggleMotion] = useMotion();
  return (
    <section className="band projects" id="projects" aria-labelledby="projects-title">
      <div className="band-head">
        <h2 id="projects-title">Projects</h2>
        <p>Try each one in your browser. Most have their code on GitHub.</p>
        <button aria-pressed={!motion} onClick={toggleMotion}>{motion ? 'Pause the demos' : 'Play the demos'}</button>
      </div>
      {GROUPS.map((g) => (
        <div key={g.title} className="project-group">
          <h3>{g.title}</h3>
          <div className={g.projects.length === 5 ? 'fours five' : 'fours'}>
            {g.projects.map((p) => <Tile key={p.name} project={p} motion={motion} />)}
          </div>
        </div>
      ))}
    </section>
  );
}
