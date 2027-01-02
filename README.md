# connorryan.dev

The source of [connorryan.dev](https://connorryan.dev), my portfolio. Every demo runs in the page. The only runtime
dependencies are React and a font.

| Page | What runs there | Where to look |
| --- | --- | --- |
| [Home and Redistricting](https://connorryan.dev/redistricting/) | Simulated annealing over district maps, about three million moves per search (ten million for Ohio) | `src/live/annealer.ts`, `src/live/ohio.ts` |
| [ProjectNadir](https://connorryan.dev/nadir/) | Six optimizers racing over a 3D surface drawn on a 2D canvas | `src/live/optimizers.ts`, `src/components/Surface.tsx` |
| [CoffeeShop](https://connorryan.dev/coffeeshop/) | A toy maze demo of experience sharing, using table-based Q-learning. The framework itself trains PPO agents | `src/live/sharing.ts` |
| [Isaac-RL](https://connorryan.dev/isaac-rl/) | A side-by-side TypeScript adaptation of the 5-room JAX dungeon and controller-swap diagnostic, with real benchmark charts | `src/live/isaacFloor.ts`, `src/components/IsaacReplay.tsx` |
| [Kilnrun](https://connorryan.dev/kilnrun/) | Four official Basic-Clear-v1 rooms: recorded runs, taking over mid-run, and playing by the real rules | `src/components/KilnrunReplay.tsx`, `src/live/kilnrunGame.ts` |
| [DOOOM](https://connorryan.dev/dooom/) | A raycasting shooter that writes its own pixels | `src/dooom/` |
| [BluePrints](https://connorryan.dev/blueprints/) | A viewer for geometry extracted from a PDF, with snapping and measuring | `src/components/Plan.tsx` |
| [ZetaStar](https://connorryan.dev/zetastar/) | A StarCraft II game replayed from its replay file | `src/components/Battle.tsx` |
| [PokeMaven and NigiriMon](https://connorryan.dev/nigirimon/) | A Java battle engine, and its TypeScript port to play in the browser. It can also read creatures from a visitor’s own game files, without uploading them | `src/nigirimon/`, `src/nigirimon/rom/` |

Each project page is wrapped in `src/components/ProjectFrame.tsx`, which shows the tools, source link and related note from
`src/projects.ts`. Type sizes and spacing are the `--h1` to `--section` values at the top of `src/index.css`.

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
  `scripts/blueprint.py`. The `downtowner-*.webp`
  pictures are adapted from drawings by [OpeningDesign and the project team](https://github.com/OpeningDesign/Vacation_Rental)
  and stay under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- `src/data/zetastar.json` and `zetastar-terran.json` are two saved ZetaStar games against the VeryHard AI, a win and a loss, decoded by `scripts/zetastar.py`.
- `src/data/ohio.json` holds Ohio's people (2010) and presidential votes (2016) in five-kilometer squares. `scripts/ohio.py`
  makes it from the precinct data of the [Metric Geometry and Gerrymandering Group](https://github.com/mggg-states/OH-shapefiles).
  Both are under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), not this repo's license.
- `src/data/neutral.json` counts blue wins in 20,000 Ohio maps drawn without looking at votes. `scripts/neutral.ts` makes
  it in about a minute.
- `src/data/redistricting.json` holds output from the [Epsilon_Systems](https://github.com/ConnorMRyan/Epsilon_Systems)
  simulator: voter seed 42, bisection start, 300 runs per target (seeds 42 to 341), keeping the most compact map that hit
  each target. Compactness is recomputed with the full district perimeter.
- `src/data/nadir.json` holds the ranking from [ProjectNadir](https://github.com/ConnorMRyan/ProjectNadir) and how many of 10
  random starts each optimizer solved on each function, in 2, 5, 10 and 20 dimensions. It comes from
  `python run_benchmark.py --num-starts 10` and `scripts/nadir.py`.
- `src/data/kilnrun-rooms.json` contains four rooms from the official Basic-Clear-v1 test levels, with the scripted bot's and the random player's runs stored as their actions (Kilnrun commit `7a0418c`). `src/live/kilnrunGame.ts` is a TypeScript port of the Basic-Clear-v1 rules, including where they round to 32 bits. `tests/fixtures/kilnrun-runs.json` holds both runs for the first 256 test levels with a checksum of the state after every tick, and `tests/kilnrun-game.test.ts` checks that the port reproduces all 512. Both files come from Kilnrun's `scripts/export_demo.py`, which plays the levels as `python -m kilnrun.evaluate` does. Enemies are drawn slightly behind their real position to hide the tile-by-tile steering; the rules use the real one.
