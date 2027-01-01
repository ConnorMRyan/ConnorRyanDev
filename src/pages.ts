/** Every page on the site. The build uses this for titles, link previews and the sitemap. */
export const SITE = 'https://connorryan.dev';

export const PAGES = [
  {
    path: '/',
    title: 'Connor Ryan, Backend & AI/ML Engineer',
    description: 'Mathematician turned software engineer. Redraw an election, race optimizers down a mountain and play a raycasting shooter, all in your browser.',
  },
  {
    path: '/redistricting/',
    title: 'Redistricting | Connor Ryan',
    description: 'The same voters can give blue 2 seats or 14. Pick a result and watch the districts redraw themselves to match.',
  },
  {
    path: '/nadir/',
    title: 'ProjectNadir | Connor Ryan',
    description: 'Watch five optimizers race to the bottom of a 3D landscape, then see how 16 of them compare in a full benchmark.',
  },
  {
    path: '/coffeeshop/',
    title: 'CoffeeShop | Connor Ryan',
    description: 'A multi-agent reinforcement learning framework, explained with AI agents that learn mazes by sharing what they find.',
  },
  {
    path: '/dooom/',
    title: 'DOOOM | Connor Ryan',
    description: 'A first-person shooter drawn entirely with raycasting and no image files. Play it in your browser.',
  },
  {
    path: '/nigirimon/',
    title: 'NigiriMon | Connor Ryan',
    description: 'Pick a team of three sushi creatures and battle the computer, on an engine ported from my Java game.',
  },
  {
    path: '/notes/',
    title: 'Engineering notes | Connor Ryan',
    description: 'Write-ups of three problems from my projects, covering what went wrong, why it happened and what it took to solve.',
  },
  {
    path: '/notes/compactness/',
    title: 'The square that scored 3.14 | Connor Ryan',
    description: 'How a bug in counting perimeters gave a plain square more than three times the highest possible score.',
  },
  {
    path: '/notes/near-misses/',
    title: 'Give a search credit for getting close | Connor Ryan',
    description: 'Changing how a search scores its progress took it from 0 successes in 20 tries to 19, with the same number of moves.',
  },
  {
    path: '/notes/benchmark/',
    title: 'The benchmark that failed its best optimizer | Connor Ryan',
    description: 'Powell’s method could solve these problems every time, but a safety limit made it look like a failure.',
  },
] as const;

export type PagePath = (typeof PAGES)[number]['path'];
