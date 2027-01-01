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
] as const;

export type PagePath = (typeof PAGES)[number]['path'];
