/** Every page on the site. The build uses this for titles, link previews and the sitemap. */
export const SITE = 'https://connorryan.dev';

export const PAGES = [
  {
    path: '/',
    title: 'Connor Ryan, Backend & AI/ML Engineer',
    description: 'Mathematician turned software engineer. Redraw an election, race optimizers down a mountain, and play a shooter with no image files, all in the page.',
  },
  {
    path: '/redistricting/',
    title: 'Redistricting | Connor Ryan',
    description: 'The same voters can give blue 2 seats or 14. Pick a result and watch simulated annealing draw the map.',
  },
  {
    path: '/nadir/',
    title: 'ProjectNadir | Connor Ryan',
    description: 'Drop five optimizers on a landscape and watch them race to the bottom, then see how 16 of them score in a full benchmark.',
  },
  {
    path: '/coffeeshop/',
    title: 'CoffeeShop | Connor Ryan',
    description: 'Eight agents learn a maze alone, and eight learn it together. A multi-agent reinforcement learning framework, explained by running the idea.',
  },
  {
    path: '/dooom/',
    title: 'DOOOM | Connor Ryan',
    description: 'A raycasting first-person shooter with no image files and no 3D. Play it in your browser.',
  },
  {
    path: '/nigirimon/',
    title: 'NigiriMon | Connor Ryan',
    description: 'Pick three sushi creatures and battle the computer, on an engine ported from Java.',
  },
  {
    path: '/notes/',
    title: 'Engineering notes | Connor Ryan',
    description: 'Three problems from my projects: what went wrong, how it showed up, and what the fix cost.',
  },
  {
    path: '/notes/compactness/',
    title: 'The square that scored 3.14 | Connor Ryan',
    description: 'A perfect score was 1. A bug in the perimeter count gave a plain square more than three, except in the corner.',
  },
  {
    path: '/notes/near-misses/',
    title: 'Give a search credit for getting close | Connor Ryan',
    description: 'Same algorithm, same 3 million moves. One way of scoring hit a hard target 0 times in 20, and the other hit it 19 times.',
  },
  {
    path: '/notes/benchmark/',
    title: 'The benchmark that failed its best optimizer | Connor Ryan',
    description: 'Powell’s method solved these problems every time. The results file said it crashed.',
  },
] as const;

export type PagePath = (typeof PAGES)[number]['path'];
