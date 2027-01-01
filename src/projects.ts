import { GITHUB } from './components/Layout';
import type { NOTES } from './pages/Notes';

/** The facts each project page shows at the top, in the order "next project" follows. */
export const PROJECTS = [
  { name: 'Epsilon', path: '/redistricting/', tech: 'Python, Django, Celery, TypeScript', repo: 'Epsilon_Systems', note: '/notes/near-misses/' },
  { name: 'PokeMaven', path: '/nigirimon/', tech: 'Java, Maven, JUnit, TypeScript', repo: 'PokeMaven', note: '/notes/port/' },
  { name: 'BluePrints', path: '/blueprints/', tech: 'Python, PyMuPDF, OpenCV', repo: 'BluePrints' },
  { name: 'DOOOM', path: '/dooom/', tech: 'Python, pygame, TypeScript', repo: 'DOOOM' },
  { name: 'CoffeeShop', path: '/coffeeshop/', tech: 'Python, PyTorch, NumPy', repo: 'CoffeeShop', note: '/notes/finish-line/' },
  { name: 'ProjectNadir', path: '/nadir/', tech: 'Python, SciPy, Nevergrad', repo: 'ProjectNadir', note: '/notes/benchmark/' },
  { name: 'ZetaStar', path: '/zetastar/', tech: 'Python, python-sc2', repo: 'ZetaStar' },
] as const satisfies readonly { name: string; path: string; tech: string; repo: string; note?: (typeof NOTES)[number]['path'] }[];

export type ProjectName = (typeof PROJECTS)[number]['name'];

export const project = (name: ProjectName) => PROJECTS.find((p) => p.name === name)!;
export const source = (name: ProjectName) => `${GITHUB}/${project(name).repo}`;
