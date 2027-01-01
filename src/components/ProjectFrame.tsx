import type { ReactNode } from 'react';
import { NOTES } from '../pages/Notes';
import { project, PROJECTS, source, type ProjectName } from '../projects';

/** Every project page opens with the same facts and ends with the next project. */
export default function ProjectFrame({ name, children }: { name: ProjectName; children: ReactNode }) {
  const p = project(name);
  const note = 'note' in p && NOTES.find((n) => n.path === p.note);
  const next = PROJECTS[(PROJECTS.indexOf(p) + 1) % PROJECTS.length];
  return (
    <>
      <div className="project-facts">
        <b>{p.name}</b>
        {'since' in p && <span>Started in {p.since}</span>}
        <span>{p.tech}</span>
        {source(name) ? <a href={source(name)}>Source on GitHub</a> : <span>Source not public</span>}
        {note && <a href={note.path}>Note: {note.title}</a>}
      </div>
      {children}
      <nav className="next-project" aria-label="More projects">
        <a href={next.path}><span>Next project</span><b>{next.name}</b></a>
        <a href="/#projects">All projects</a>
      </nav>
    </>
  );
}
