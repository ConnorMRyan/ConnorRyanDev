/** Every page on the site. The build uses this for titles, link previews and the sitemap. */
export const SITE = 'https://connorryan.dev';

export const PAGES = [
  {
    path: '/',
    title: 'Connor Ryan, Backend & AI/ML Engineer',
    description: 'Mathematician turned software engineer exploring reinforcement learning, simulation and applied optimization. Research, engineering notes and live experiments.',
  },
  {
    path: '/redistricting/',
    title: 'Redistricting | Connor Ryan',
    description: 'Same voters, and you pick the winner. Watch your browser try three million moves to redraw the map your way.',
  },
  {
    path: '/nadir/',
    title: 'ProjectNadir | Connor Ryan',
    description: 'Watch five optimizers race to the bottom of a 3D landscape, then see how 17 of them compare in a full benchmark.',
  },
  {
    path: '/coffeeshop/',
    title: 'CoffeeShop | Connor Ryan',
    description: 'An experimental multi-agent PPO framework for choosing, sharing and evaluating experience, with live maze demos.',
  },
  {
    path: '/isaac-rl/',
    title: 'Isaac-RL | Connor Ryan',
    description: 'A JAX-native dungeon simulator and PPO trainer. Watch the controller-swap diagnostic turn 0/32 floor wins into 25/32.',
  },
  {
    path: '/kilnrun/',
    title: 'Kilnrun | Connor Ryan',
    description: 'A fast, repeatable game for testing learning agents. Watch a scripted bot and a random player face the same room, then play it yourself.',
  },
  {
    path: '/dooom/',
    title: 'DOOOM | Connor Ryan',
    description: 'A first-person shooter with no game engine and not a single image file. Play it in your browser.',
  },
  {
    path: '/nigirimon/',
    title: 'PokeMaven and NigiriMon | Connor Ryan',
    description: 'A turn-based battle engine in Java, with a browser port you can play. The two match on all 300 recorded attacks.',
  },
  {
    path: '/blueprints/',
    title: 'BluePrints | Connor Ryan',
    description: 'A PDF you can measure. See an engine pull the geometry out of a blueprint, read its scale and spot what changed.',
  },
  {
    path: '/zetastar/',
    title: 'ZetaStar | Connor Ryan',
    description: 'Watch a StarCraft II bot come back from behind and beat the VeryHard AI, replayed from the real game.',
  },
  {
    path: '/readme/',
    title: 'README for Future Employers | Connor Ryan',
    description: 'What I value, what I won’t compromise, and how I evaluate the ethics of the systems I join.',
  },
  {
    path: '/notes/',
    title: 'Engineering notes | Connor Ryan',
    description: 'The detective work behind the projects: hard problems, the evidence and the fixes.',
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
  {
    path: '/notes/lost-jobs/',
    title: 'The job that ran forever | Connor Ryan',
    description: 'A worker died halfway through a job, and nothing noticed. How a heartbeat and one careful database update bring lost work back.',
  },
  {
    path: '/notes/game-files/',
    title: 'Five generations, no instructions | Connor Ryan',
    description: 'How a web page reads creatures from five generations of game files, each with its own format, without trusting or uploading any of them.',
  },
  {
    path: '/notes/port/',
    title: '300 passing tests, and what they couldn’t see | Connor Ryan',
    description: 'A game rebuilt in TypeScript matched its Java original on all 300 attacks, and two bugs in the original stayed out of sight.',
  },
  {
    path: '/notes/finish-line/',
    title: 'The teacher who only shared the finish line | Connor Ryan',
    description: 'Three AI students copied a perfect teacher and learned nothing, because all 32 moments they were given were the same one.',
  },
  {
    path: '/notes/adam/',
    title: 'The dial that Adam canceled out | Connor Ryan',
    description: 'Turning a training setting from 1 down to 0.05 made no difference, because the optimizer was quietly undoing it.',
  },
  {
    path: '/resume/',
    title: 'Resume | Connor Ryan',
    description: 'Backend and AI/ML engineer in Columbus, Ohio. Experience, projects and skills, with a one-page PDF.',
  },
] as const;

export type PagePath = (typeof PAGES)[number]['path'];
