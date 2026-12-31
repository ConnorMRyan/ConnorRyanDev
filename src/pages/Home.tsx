import DistrictMap from '../components/DistrictMap';
import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';

interface Project {
  name: string;
  text: string;
  tech: string;
  href?: string;
  link?: string;
}

const projects: Project[] = [
  {
    name: 'CoffeeShop',
    text: 'A multi-agent RL framework where agents pool their most surprising experiences, and an openness setting controls how much each one learns from the rest. AIsaac, an environment inspired by The Binding of Isaac, is in development alongside it.',
    tech: 'PyTorch, NumPy, ONNX',
    href: '/coffeeshop/',
    link: 'How it works',
  },
  {
    name: 'Redistricting simulator',
    text: 'Draws district maps over a fixed set of voters and searches for the outcome you ask for. The map at the top of this page is its output.',
    tech: 'Python, Django, Celery, Streamlit',
    href: '/redistricting/',
    link: 'See the results',
  },
  {
    name: 'NigiriMon',
    text: 'A creature battle game you can play here. Its engine began in 2020 as a Java command-line game, and the TypeScript port is tested against the original.',
    tech: 'Java, TypeScript, React',
    href: '/nigirimon/',
    link: 'Play it',
  },
  {
    name: 'ProjectNadir',
    text: 'Benchmarks 17 optimizers, from plain gradient descent to CMA-ES, on 19 classic test functions and records how close each one gets to the true minimum.',
    tech: 'Python, SciPy, Nevergrad',
    href: `${GITHUB}/ProjectNadir`,
    link: 'Code on GitHub',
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
  return (
    <>
      <section className="hero">
        <div>
          <h1>Connor Ryan</h1>
          <p className="role">Backend &amp; AI/ML Engineer</p>
          <p>
            Mathematician turned software engineer focused on backend systems, reinforcement learning, and applied
            optimization, with a toolkit of Java/Spring and Python (FastAPI/Django). Software engineer at JPMorgan Chase.
          </p>
          <p>
            Outside of work, I build RL agents, document-understanding pipelines, and occasionally demake things that
            shouldn’t be demade.
          </p>
          <p className="actions">
            <a className="primary" href={GITHUB}>GitHub</a>
            <a href={LINKEDIN}>LinkedIn</a>
            <a href={`mailto:${EMAIL}`}>Email</a>
          </p>
        </div>
        <div className="map-block">
          <DistrictMap />
          <p className="note">
            Same 2,500 voters every time, split exactly in half. Only the lines move.{' '}
            <a href="/redistricting/">How this works</a>
          </p>
        </div>
      </section>

      <section className="projects" id="projects">
        <h2>Projects</h2>
        <ul>
          {projects.map((p) => (
            <li key={p.name}>
              <h3>{p.name}</h3>
              <div>
                <p>{p.text}</p>
                <p className="tech">{p.tech}</p>
              </div>
              {p.href && <a href={p.href}>{p.link}</a>}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
