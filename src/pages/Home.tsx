import { useState } from 'react';
import LiveMap from '../components/LiveMap';
import Projects from '../components/Projects';
import Research from '../components/Research';
import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';
import { NEWEST_NOTES } from './Notes';
import { QUOTE } from './Readme';
import { project } from '../projects';

/** For a reader with ten seconds. Everything here is also on the resume. */
const GLANCE = [
  ['Now', 'JPMorgan Chase', 'Associate Software Engineer II in Columbus, Ohio. At the firm since January 2022.'],
  ['Before', 'Infosys', 'Software Engineer, 2021 to 2022.'],
  ['Education', 'Mathematics', 'Bachelor’s degree, Muskingum University, 2020.'],
  ['Tools', 'Java and Python', 'Spring, FastAPI, Django, PyTorch, PostgreSQL, Docker and AWS.'],
];
const more: { name: string; text: string; tech: string; status?: string; href?: string }[] = [
  {
    name: 'Collatz paper',
    text: '“Structural Bounds, Entropic Collapse, and Transcendence in the Collatz Process”, 2025.',
    tech: 'Mathematics',
  },
  {
    name: 'AIsaac (earlier work)',
    text: 'A reinforcement learning agent for The Binding of Isaac. It trains in a Python simulation inspired by the game. Early versions ran DQN across parallel environments, and the current one uses PPO, with an experimental DreamerV3 alongside. For the real game, a socket server takes in its state as JSON and answers with button presses.',
    tech: 'Python, PyTorch, Stable-Baselines3',
    status: 'In development, source not public',
  },
  {
    name: 'RuneLite Plugin',
    text: 'Low GP Mode, a plugin for the Old School RuneScape client RuneLite. When you complete a Combat Achievement, it records your inventory, worn gear and rune pouch, adds up their value and saves the snapshot as JSON.',
    tech: 'Java, RuneLite API',
    href: `${GITHUB}/LowGPMode`,
  },
  {
    name: 'ADOM OCR Bot',
    text: 'An early prototype that gives a program eyes on the roguelike ADOM. It finds the game’s window, captures the screen and uses optical character recognition to turn the picture into text.',
    tech: 'Python, Tesseract, Pillow',
    status: 'Prototype',
    href: `${GITHUB}/AdomCord`,
  },
  {
    name: 'Zork Discord Bot',
    text: 'Play Zork together in a Discord channel. Each channel gets its own game, running as a separate process of the dfrotz interpreter. The bot passes commands in, reads until the next prompt and fits long replies into Discord’s message limit.',
    tech: 'Python, asyncio, discord.py',
    href: `${GITHUB}/ZorkBot`,
  },
];

export default function Home() {
  const [showMore, setShowMore] = useState(false);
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
              Outside work, I build simulations and learning agents to explore how AI agents can teach each other,
              turning hard problems into experiments I can measure. I also build pipelines that read blueprints and
              occasionally demake things that shouldn’t be demade.
            </p>
            <p className="actions">
              <a className="primary" href="/#projects">See my projects</a>
              <a href="/resume/">Resume</a>
              <a href={`mailto:${EMAIL}`}>Email me</a>
              <a href={GITHUB}>GitHub</a>
              <a href={LINKEDIN}>LinkedIn</a>
            </p>
          </div>
        </LiveMap>
        <div className="feature">
          <h2><a href="/redistricting/">Epsilon</a></h2>
          <p>
            Pick how many districts blue should win, and the map above redraws itself to get there without moving a single
            voter. Each search tries three million moves, live in your browser. It grew out of Epsilon, my Python
            redistricting simulator.
          </p>
          <p className="tech">{project('Epsilon').tech}</p>
        </div>
      </section>

      <section className="glance" aria-label="At a glance">
        <dl>
          {GLANCE.map(([label, main, detail]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd><b>{main}</b> {detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Projects />
      <Research />

      <section className="band" id="notes" aria-labelledby="notes-title">
        <div className="band-head">
          <h2 id="notes-title">Engineering notes</h2>
          <p>What went wrong, how I tracked it down and what the numbers showed. <a href="/notes/">See all {NEWEST_NOTES.length}</a></p>
        </div>
        <div className="cards">
          {NEWEST_NOTES.slice(0, 6).map((n) => (
            <article className="card" key={n.path}>
              <h3><a href={n.path}>{n.title}</a></h3>
              <p className="blurb">{n.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="band tone" aria-labelledby="also-title">
        <div className="band-head">
          <h2 id="also-title">Also built</h2>
          <p>Prototypes, small tools and a math paper.</p>
        </div>
        {/* Phones start with the list folded. Wider screens always show it and hide the button. */}
        <button className="unfold" aria-expanded={showMore} aria-controls="also-built" onClick={() => setShowMore(!showMore)}>
          {showMore ? 'Hide these projects' : `Show ${more.length} more projects`}
        </button>
        <ul className={showMore ? 'rows' : 'rows folded'} id="also-built">
          {more.map((p) => (
            <li key={p.name}>
              <h3>{p.href ? <a href={p.href}>{p.name}</a> : p.name}</h3>
              <p>{p.text}</p>
              <p className="tech">{p.tech}{p.status && `. ${p.status}.`}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="pledge">
        <h2>How I work</h2>
        <blockquote>{QUOTE}</blockquote>
        <p><a href="/readme/">README for Future Employers</a></p>
      </section>
    </>
  );
}
