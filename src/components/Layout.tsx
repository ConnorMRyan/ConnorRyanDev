import type { ReactNode } from 'react';
import { useTheme } from '../live/theme';

export const GITHUB = 'https://github.com/ConnorMRyan';
export const LINKEDIN = 'https://www.linkedin.com/in/connor-ryan-50637a183/';
export const EMAIL = 'connor@connorryan.dev';

export default function Layout({ children }: { children: ReactNode }) {
  const [theme, toggleTheme] = useTheme();
  return (
    <>
      <header className="bar">
        <a href="/" className="name">Connor Ryan</a>
        <nav aria-label="Main">
          <a href="/#projects">Projects</a>
          <a href="/#research">Research</a>
          <a href="/notes/">Notes</a>
          <a href="/readme/">How I work</a>
          <a href="/resume/">Resume</a>
          <a href={GITHUB} className="wide-only">GitHub</a>
          <a href={LINKEDIN} className="wide-only">LinkedIn</a>
          <button className="theme" aria-label="Dark mode" aria-pressed={theme === 'dark'} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {theme === 'dark'
                ? <path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
                : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />}
            </svg>
          </button>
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
        <p className="version">{import.meta.env.VITE_VERSION}</p>
      </footer>
    </>
  );
}
