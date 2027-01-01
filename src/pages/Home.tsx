import { useState } from 'react';
import LiveMap from '../components/LiveMap';
import Projects from '../components/Projects';
import Research from '../components/Research';
import KilnrunReplay from '../components/KilnrunReplay';
import { EMAIL, GITHUB, LINKEDIN } from '../components/Layout';
import { NOTES, NoteDate } from './Notes';
import { QUOTE } from './Readme';

const featuredNotePaths = ['/notes/finish-line/', '/notes/benchmark/'];
const featuredNotes = featuredNotePaths.flatMap((path) => NOTES.filter((note) => note.path === path));
const more: { name: string; text: string; tech: string; group: 'research' | 'tools'; status?: string; href?: string }[] = [
  {
    name: 'Collatz paper',
    group: 'research',
    text: '“Structural Bounds, Entropic Collapse, and Transcendence in the Collatz Process”, 2025.',
    tech: 'Mathematics',
  },
  {
    name: 'AIsaac (earlier work)',
    group: 'research',
    text: 'A reinforcement learning agent for The Binding of Isaac. It trains in a Python simulation inspired by the game. Early versions ran DQN across parallel environments, and the current one uses PPO, with an experimental DreamerV3 alongside. For the real game, a socket server takes in its state as JSON and answers with button presses.',
    tech: 'Python, PyTorch, Stable-Baselines3',
    status: 'In development, source not public',
  },
  {
    name: 'RuneLite Plugin',
    group: 'tools',
    text: 'Low GP Mode, a plugin for the Old School RuneScape client RuneLite. When you complete a Combat Achievement, it records your inventory, worn gear and rune pouch, adds up their value and saves the snapshot as JSON.',
    tech: 'Java, RuneLite API',
    href: `${GITHUB}/LowGPMode`,
  },
  {
    name: 'ADOM OCR Bot',
    group: 'tools',
    text: 'An early prototype that gives a program eyes on the roguelike ADOM. It finds the game’s window, captures the screen and uses optical character recognition to turn the picture into text.',
    tech: 'Python, Tesseract, Pillow',
    status: 'Prototype',
    href: `${GITHUB}/AdomCord`,
  },
  {
    name: 'Zork Discord Bot',
    group: 'tools',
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
              <a className="primary" href="/#research">Explore my research</a>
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
          <p className="tech">Python, Django, NumPy, TypeScript</p>
        </div>
      </section>

      <Research />
      <KilnrunReplay />

      <section className="featured-notes lab-notes" aria-labelledby="featured-notes-title">
        <div className="featured-notes-head">
          <div>
            <p className="eyebrow">From the lab notebook</p>
            <h2 id="featured-notes-title">What went wrong, and what I learned.</h2>
          </div>
          <a href="/notes/">All engineering notes →</a>
        </div>
        <ul>
          {featuredNotes.map((n) => (
            <li key={n.path}>
              <p className="note-category">{n.path === '/notes/finish-line/' ? 'Reinforcement learning' : 'Optimization'}</p>
              <h3><a href={n.path}>{n.title}</a></h3>
              <NoteDate date={n.date} />
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Projects />

      <section className="more lab-notes past-notes" aria-labelledby="past-notes-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Lab notebook / archive</p>
            <h2 id="past-notes-title">More engineering notes</h2>
          </div>
          <a href="/notes/">All notes →</a>
        </div>
        <ul>
          {NOTES.filter((n) => !featuredNotePaths.includes(n.path)).map((n) => (
            <li key={n.path}>
              <h3><a href={n.path}>{n.title}</a></h3>
              <NoteDate date={n.date} />
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="other-projects" aria-labelledby="other-projects-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Beyond the main projects</p>
            <h2 id="other-projects-title">Also built</h2>
          </div>
          <p>Side experiments, prototypes, and small tools worth keeping around.</p>
        </div>
        {/* Phones start with the list folded. Wider screens always show it and hide the button. */}
        <button className="unfold" aria-expanded={showMore} aria-controls="other-groups" onClick={() => setShowMore(!showMore)}>
          {showMore ? 'Hide these projects' : `Show ${more.length} more projects`}
        </button>
        <div className={showMore ? 'other-groups' : 'other-groups folded'} id="other-groups">
          {([
            ['research', 'Research & prototypes'],
            ['tools', 'Tools & game experiments'],
          ] as const).map(([group, title]) => (
            <div className="other-group" key={group}>
              <h3>{title}</h3>
              <ul>
                {more.filter((p) => p.group === group).map((p) => (
                  <li key={p.name}>
                    <h4>{p.href ? <a href={p.href}>{p.name}</a> : p.name}</h4>
                    <p>{p.text}</p>
                    <p className="tech">{p.tech}{p.status && ` · ${p.status}`}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="pledge">
        <p className="eyebrow">How I work</p>
        <blockquote>{QUOTE}</blockquote>
        <p><a href="/readme/">README for Future Employers</a></p>
      </section>
    </>
  );
}
