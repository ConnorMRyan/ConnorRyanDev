import { GITHUB } from './components/Layout';
import type { NOTES } from './pages/Notes';

/** The facts each project page shows at the top, in the order "next project" follows. */
export const PROJECTS = [
  { name: 'Epsilon', path: '/redistricting/', since: 2024, tech: 'Python, Django, Celery, TypeScript', repo: 'Epsilon_Systems', note: '/notes/lost-jobs/' },
  { name: 'PokeMaven', path: '/nigirimon/', since: 2020, tech: 'Java, Maven, JUnit, TypeScript', repo: 'PokeMaven', note: '/notes/port/' },
  { name: 'BluePrints', path: '/blueprints/', since: 2026, tech: 'Python, PyMuPDF, OpenCV', repo: 'BluePrints' },
  { name: 'DOOOM', path: '/dooom/', since: 2025, tech: 'Python, pygame, TypeScript', repo: 'DOOOM' },
  { name: 'CoffeeShop', path: '/coffeeshop/', since: 2026, tech: 'Python, PyTorch, NumPy', repo: 'CoffeeShop', note: '/notes/finish-line/' },
  { name: 'Isaac-RL', path: '/isaac-rl/', since: 2026, tech: 'Python, JAX, Rust' },
  { name: 'Kilnrun', path: '/kilnrun/', tech: 'Python, Numba, Gymnasium' },
  { name: 'ProjectNadir', path: '/nadir/', since: 2025, tech: 'Python, SciPy, Nevergrad', repo: 'ProjectNadir', note: '/notes/benchmark/' },
  { name: 'ZetaStar', path: '/zetastar/', since: 2026, tech: 'Python, python-sc2', repo: 'ZetaStar' },
] as const satisfies readonly { name: string; path: string; since?: number; tech: string; repo?: string; note?: (typeof NOTES)[number]['path'] }[];

export type ProjectName = (typeof PROJECTS)[number]['name'];

export const project = (name: ProjectName) => PROJECTS.find((p) => p.name === name)!;
/** Undefined while a project's code is private. */
export const source = (name: ProjectName) => {
  const p = project(name);
  return 'repo' in p ? `${GITHUB}/${p.repo}` : undefined;
};
