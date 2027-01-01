import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Frame, Replay } from '../live/kilnrunReplay';
import { KilnrunGame } from '../live/kilnrunGame';
import { useLoop } from '../live/useLoop';
import { Hud } from './KilnrunReplay';
import KilnrunRoom, { palette } from './KilnrunRoom';

type Held = 'moveUp' | 'moveLeft' | 'moveDown' | 'moveRight' | 'shootUp' | 'shootLeft' | 'shootDown' | 'shootRight';
const KEY: Record<string, Held> = {
  KeyW: 'moveUp', KeyA: 'moveLeft', KeyS: 'moveDown', KeyD: 'moveRight',
  ArrowUp: 'shootUp', ArrowLeft: 'shootLeft', ArrowDown: 'shootDown', ArrowRight: 'shootRight',
};
const directions = [
  ['Up', '↑'], ['Left', '←'], ['Down', '↓'], ['Right', '→'],
] as const;

export default function KilnrunPlay({ replay, startFrame, origin, onBack }: {
  replay: Replay; startFrame?: Frame; origin: string; onBack: () => void;
}) {
  const game = useRef<KilnrunGame | null>(null);
  if (!game.current) game.current = new KilnrunGame(replay, startFrame);
  const stage = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<Held>());
  const [frame, setFrame] = useState(() => game.current!.frame);
  const [phase, setPhase] = useState(() => game.current!.phase);
  const [started, setStarted] = useState(false);
  const [handoff, setHandoff] = useState(Boolean(startFrame));
  const [active, setActive] = useState(false);
  const running = active && phase === 'playing';

  function begin() {
    if (game.current!.phase !== 'playing') return;
    setStarted(true);
    setActive(true);
    stage.current?.focus({ preventScroll: true });
  }
  function pause() {
    held.current.clear();
    setActive(false);
  }
  function fresh() {
    held.current.clear();
    game.current = new KilnrunGame(replay);
    setPhase(game.current.phase);
    setFrame(game.current.frame);
    setStarted(false);
    setHandoff(false);
    setActive(false);
    stage.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
    const stop = () => { held.current.clear(); setActive(false); };
    const visibility = () => { if (document.hidden) stop(); };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  useLoop(room, (dt) => {
    const on = (k: Held) => held.current.has(k) ? 1 : 0;
    const g = game.current!;
    g.step(dt, {
      moveX: on('moveRight') - on('moveLeft'),
      moveY: on('moveDown') - on('moveUp'),
      shootX: on('shootRight') - on('shootLeft'),
      shootY: on('shootDown') - on('shootUp'),
    });
    setFrame(g.frame);
    if (g.phase !== 'playing') {
      held.current.clear();
      setPhase(g.phase);
      setActive(false);
    }
  }, running);

  function press(action: Held) {
    if (phase !== 'playing') return;
    if (!started) begin();
    if (active || !started) held.current.add(action);
  }
  function keyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (running) { e.preventDefault(); pause(); }
      return;
    }
    const action = KEY[e.code];
    if (action) { e.preventDefault(); press(action); }
  }
  function keyUp(e: KeyboardEvent<HTMLDivElement>) {
    const action = KEY[e.code];
    if (action) { e.preventDefault(); held.current.delete(action); }
  }
  const touch = (action: Held) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      press(action);
    },
    onPointerUp: () => held.current.delete(action),
    onPointerCancel: () => held.current.delete(action),
    onLostPointerCapture: () => held.current.delete(action),
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  });

  const heading = phase === 'clear' ? 'Room cleared!'
    : phase === 'death' ? 'You fell in battle'
    : phase === 'timeout' ? 'Time limit reached'
    : running ? 'Your turn'
    : started ? 'Paused'
    : 'Ready to play';

  return (
    <div
      className="kiln-play"
      ref={stage}
      tabIndex={0}
      role="region"
      aria-label="Playable Kilnrun room"
      onKeyDown={keyDown}
      onKeyUp={keyUp}
      onBlur={(e) => {
        if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget as Node)) pause();
      }}
    >
      <div className="kiln-stage" ref={room}>
        <KilnrunRoom replay={replay} frame={frame} color={palette.player} id="human" label="your playable room" />
        {!running && (
          <div className="kiln-message" role="status">
            <strong>{heading}</strong>
            {phase === 'playing' ? (
              <button type="button" className="go" onClick={begin}>{started ? 'Resume' : 'Start playing'}</button>
            ) : (
              <button type="button" className="go" onClick={fresh}>Try again</button>
            )}
          </div>
        )}
      </div>
      <div className="kiln-side">
        <h2>{handoff ? `You took over from the ${origin.toLowerCase()}` : 'Your run'}</h2>
        <Hud frame={frame} />
        <p>Move with WASD and shoot with the arrow keys, both at once if you like. On a touch screen, hold the two pads.</p>
        <div className="kiln-pads">
          {(['move', 'shoot'] as const).map((mode) => (
            <fieldset key={mode} className="kiln-pad">
              <legend>{mode === 'move' ? 'Move' : 'Shoot'}</legend>
              {directions.map(([dir, symbol]) => (
                <button type="button" key={dir} disabled={phase !== 'playing' || (started && !active)}
                  aria-label={`${mode} ${dir.toLowerCase()}`} className={`pad-${dir.toLowerCase()}`} {...touch(`${mode}${dir}` as Held)}>
                  {symbol}
                </button>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="kiln-buttons">
          {running && <button type="button" onClick={pause}>Pause</button>}
          <button type="button" onClick={fresh}>Start over</button>
          <button type="button" onClick={onBack}>Back to the replays</button>
        </div>
      </div>
    </div>
  );
}
