import type { ReactNode } from 'react';

export const GITHUB = 'https://github.com/ConnorMRyan';
export const LINKEDIN = 'https://www.linkedin.com/in/connor-ryan-50637a183/';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="bar">
        <a href="/" className="name">Connor Ryan</a>
        <nav aria-label="Main">
          <a href="/#projects">Projects</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <h2>Get in touch</h2>
        <p>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </p>
        <small>© 2026 Connor Ryan</small>
      </footer>
    </>
  );
}
