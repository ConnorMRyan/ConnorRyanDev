import type { ReactNode } from 'react';
import { NOTES, NoteDate } from '../Notes';

interface Props {
  path: (typeof NOTES)[number]['path'];
  lead: string;
  figure: ReactNode;
  children: ReactNode;
}

/** Shared frame for a write-up: title, the short version, one figure, then the story. */
export default function Note({ path, lead, figure, children }: Props) {
  const here = NOTES.findIndex((n) => n.path === path);
  const next = NOTES[(here + 1) % NOTES.length];
  return (
    <article className="note-page">
      <header>
        <h1>{NOTES[here].title}</h1>
        <p>{lead}</p>
        <NoteDate date={NOTES[here].date} />
      </header>
      <div className="note-figure">{figure}</div>
      <div className="note-body">{children}</div>
      <p className="note-next">Next: <a href={next.path}>{next.title}</a></p>
    </article>
  );
}
