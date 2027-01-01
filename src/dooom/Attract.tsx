import { useEffect, useRef } from 'react';
import { useLoop } from '../live/useLoop';
import { Game } from './engine';
import { Renderer } from './render';

/** The game playing itself, for the home page. */
export default function Attract({ playing }: { playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const renderer = useRef<Renderer | null>(null);
  const rest = useRef(0);

  useEffect(() => {
    game.current = new Game();
    renderer.current = new Renderer(canvas.current!);
    renderer.current.draw(game.current);
  }, []);

  useLoop(
    canvas,
    (dt) => {
      let g = game.current!;
      if (g.phase !== 'playing' && (rest.current += dt) > 1200) {
        rest.current = 0;
        if (g.phase === 'dead') g = game.current = new Game();
        else g.nextWave();
      }
      if (g.ammo === 0) g.startReload();
      g.update(dt, g.autopilot(dt));
      renderer.current!.draw(g);
    },
    playing,
  );

  return <canvas ref={canvas} className="attract" width={420} height={280} role="img" aria-label="A brick maze with red demons, seen in first person." />;
}
