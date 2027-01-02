# connorryan.dev

The source of [connorryan.dev](https://connorryan.dev), my portfolio. Every demo runs in the page. The only runtime
dependencies are React and a font.

| Page | What runs there | Where to look |
| --- | --- | --- |
| [Home and Redistricting](https://connorryan.dev/redistricting/) | Simulated annealing over district maps, about three million moves per search (ten million for Ohio) | `src/live/annealer.ts`, `src/live/ohio.ts` |
| [ProjectNadir](https://connorryan.dev/nadir/) | Five optimizers racing over a 3D surface drawn on a 2D canvas | `src/live/optimizers.ts`, `src/components/Surface.tsx` |
| [CoffeeShop](https://connorryan.dev/coffeeshop/) | A toy maze demo of experience sharing, using table-based Q-learning. The framework itself trains PPO agents | `src/live/sharing.ts` |
| [Isaac-RL](https://connorryan.dev/isaac-rl/) | A side-by-side TypeScript adaptation of the 5-room JAX dungeon and controller-swap diagnostic, with real benchmark charts | `src/live/isaacFloor.ts`, `src/components/IsaacReplay.tsx` |
| [Kilnrun](https://connorryan.dev/kilnrun/) | Two real Basic-Clear-v1 replays, then a playable browser adaptation from a recorded state or fresh start | `src/components/KilnrunReplay.tsx`, `src/live/kilnrunGame.ts` |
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
  `scripts/blueprint.py`.
- `src/data/zetastar.json` is one saved ZetaStar game against the VeryHard AI, decoded by `scripts/zetastar.py`.
- `src/data/ohio.json` holds Ohio's people (2010) and presidential votes (2016) in five-kilometer squares. `scripts/ohio.py`
  makes it from the precinct data of the [Metric Geometry and Gerrymandering Group](https://github.com/mggg-states/OH-shapefiles).
  Both are under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), not this repo's license.
- `src/data/neutral.json` counts blue wins in 20,000 Ohio maps drawn without looking at votes. `scripts/neutral.ts` makes
  it in about a minute.
- `src/data/redistricting.json` holds output from the [Epsilon_Systems](https://github.com/ConnorMRyan/Epsilon_Systems)
  simulator: voter seed 42, bisection start, 300 runs per target (seeds 42 to 341), keeping the most compact map that hit
  each target. Compactness is recomputed with the full district perimeter.
- `src/data/nadir.json` counts, for each optimizer and function in
  [ProjectNadir](https://github.com/ConnorMRyan/ProjectNadir), how many of 10 random starts ended within 0.01 of the true
  minimum. It was run at commit 173b75d, in 2 and 10 dimensions, with the project's default settings. NGOpt, Ellipsoid, Discus and Zakharov are left out, because the
  project's overflow guards and warnings-as-errors stop most of those runs.

- `src/data/kilnrun-replay.json` contains two actual recordings from the first held-out Basic-Clear-v1 room (level seed 1,000,000, reset and random policy seeds 0) from Kilnrun commit `bb89229dd41c081ef9c5626184a50955ce88f5d3`. Both begin with identical state; the bot clears in 551 ticks, while random play ends in death at 998 ticks. The official evaluator reproduces the outcomes with `python -m kilnrun.evaluate --env Basic-Clear --policy bot --episodes 1 --seed 0` and the same command with `--policy random`. States are sampled every 8 simulation ticks (60 Hz) and the final observation is preserved before autoreset. No private engine source or original assets are bundled. The independent TypeScript room adaptation supports taking over a living player's recorded position, HP, remaining enemies, elapsed time and invulnerability, or restarting at the opening state. Projectile velocities and attack timers are not recorded, so these reset at takeover; playable scores are not official benchmark results.
