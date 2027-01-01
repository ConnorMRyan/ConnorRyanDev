# connorryan.dev

The source of [connorryan.dev](https://connorryan.dev), my portfolio. Every demo runs in the page. The only runtime
dependencies are React and a font.

| Page | What runs there | Where to look |
| --- | --- | --- |
| [Home and Redistricting](https://connorryan.dev/redistricting/) | Simulated annealing over district maps, about three million moves per search | `src/live/annealer.ts` |
| [ProjectNadir](https://connorryan.dev/nadir/) | Five optimizers racing over a 3D surface drawn on a 2D canvas | `src/live/optimizers.ts`, `src/components/Surface.tsx` |
| [CoffeeShop](https://connorryan.dev/coffeeshop/) | A toy maze demo of experience sharing, using table-based Q-learning. The framework itself trains PPO agents | `src/live/sharing.ts` |
| [DOOOM](https://connorryan.dev/dooom/) | A raycasting shooter that writes its own pixels | `src/dooom/` |
| [BluePrints](https://connorryan.dev/blueprints/) | A viewer for geometry extracted from a PDF, with snapping and measuring | `src/components/Plan.tsx` |
| [ZetaStar](https://connorryan.dev/zetastar/) | A StarCraft II game replayed from its replay file | `src/components/Battle.tsx` |
| [PokeMaven and NigiriMon](https://connorryan.dev/nigirimon/) | A Java battle engine, and its TypeScript port to play in the browser | `src/nigirimon/` |

## Run it

```bash
npm install
npm run dev      # local server
npm test         # engine tests
npm run build    # type check, build, and write each page's HTML to dist/
```

The build renders every page to HTML, so the text is there before any script loads. Every push to the default branch
publishes to GitHub Pages.

`node scripts/previews.mjs` redraws the link preview images from a running `npm run preview`. It needs Playwright.

## Data

- `src/data/blueprint.json` and `public/blueprints/` come from running the BluePrints engine on its sample sheets, with
  `scripts/blueprint.py`.
- `src/data/zetastar.json` is one saved ZetaStar game against the VeryHard AI, decoded by `scripts/zetastar.py`.
- `src/data/redistricting.json` holds output from the [Epsilon_Systems](https://github.com/ConnorMRyan/Epsilon_Systems)
  simulator: voter seed 42, bisection start, 300 runs per target (seeds 42 to 341), keeping the most compact map that hit
  each target. Compactness is recomputed with the full district perimeter.
- `src/data/nadir.json` counts, for each optimizer and function in
  [ProjectNadir](https://github.com/ConnorMRyan/ProjectNadir), how many of 10 random starts ended within 0.01 of the true
  minimum. It was run at commit 173b75d, in 2 and 10 dimensions, with the project's default settings. NGOpt, Ellipsoid, Discus and Zakharov are left out, because the
  project's overflow guards and warnings-as-errors stop most of those runs.
