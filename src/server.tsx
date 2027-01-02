import { StrictMode, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import Layout from './components/Layout';
import type { PagePath } from './pages';
import Blueprints from './pages/Blueprints';
import CoffeeShop from './pages/CoffeeShop';
import Dooom from './pages/Dooom';
import Home from './pages/Home';
import IsaacRL from './pages/IsaacRL';
import Kilnrun from './pages/Kilnrun';
import Nadir from './pages/Nadir';
import NigiriMon from './pages/NigiriMon';
import Adam from './pages/notes/Adam';
import Benchmark from './pages/notes/Benchmark';
import Compactness from './pages/notes/Compactness';
import FinishLine from './pages/notes/FinishLine';
import LostJobs from './pages/notes/LostJobs';
import NearMisses from './pages/notes/NearMisses';
import GameFiles from './pages/notes/GameFiles';
import Port from './pages/notes/Port';
import Notes from './pages/Notes';
import Readme from './pages/Readme';
import Resume from './pages/Resume';
import Redistricting from './pages/Redistricting';
import ZetaStar from './pages/ZetaStar';

export { PAGES, SITE } from './pages';

const components: Record<PagePath, ComponentType> = {
  '/': Home,
  '/redistricting/': Redistricting,
  '/nadir/': Nadir,
  '/coffeeshop/': CoffeeShop,
  '/isaac-rl/': IsaacRL,
  '/dooom/': Dooom,
  '/kilnrun/': Kilnrun,
  '/nigirimon/': NigiriMon,
  '/blueprints/': Blueprints,
  '/zetastar/': ZetaStar,
  '/readme/': Readme,
  '/notes/': Notes,
  '/resume/': Resume,
  '/notes/compactness/': Compactness,
  '/notes/near-misses/': NearMisses,
  '/notes/benchmark/': Benchmark,
  '/notes/port/': Port,
  '/notes/game-files/': GameFiles,
  '/notes/lost-jobs/': LostJobs,
  '/notes/finish-line/': FinishLine,
  '/notes/adam/': Adam,
};

/** The page as HTML, so it can be read before any script loads. */
export function html(path: PagePath): string {
  const Page = components[path];
  return renderToString(<StrictMode><Layout><Page /></Layout></StrictMode>);
}
