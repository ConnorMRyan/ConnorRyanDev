import type { ReactNode } from 'react';

export const GITHUB = 'https://github.com/ConnorMRyan';
export const LINKEDIN = 'https://www.linkedin.com/in/connor-ryan-50637a183/';
export const EMAIL = 'connor@connorryan.dev';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="bar">
        <a href="/" className="name">Connor Ryan</a>
        <nav aria-label="Main">
          <a href="/#projects">Projects</a>
          <a href="/notes/">Notes</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN} className="wide-only">LinkedIn</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <h2>Get in touch</h2>
        <p>
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </p>
        <p className="source">
          Every demo on this site was written from scratch, without game, chart or 3D libraries.{' '}
          <a className="inline" href={`${GITHUB}/ConnorRyanDev`}>See the source code</a>
        </p>
      </footer>
    </>
  );
}
