# ConnorRyanDev

Personal site of Connor Ryan, built with React, TypeScript and Vite.

```bash
npm install
npm run dev      # local server
npm run build    # type check and build to dist/
```

Pages: home (`/`), `/coffeeshop/` and `/redistricting/`. Each has its own HTML file and an entry in `src/`.

`src/data/redistricting.json` holds output from the
[Epsilon_Systems](https://github.com/ConnorMRyan/Epsilon_Systems) simulator: voter seed 42, bisection
start, 300 runs per target (seeds 42 to 341), keeping the most compact map that hit each target.
Compactness is recomputed with the full district perimeter.
