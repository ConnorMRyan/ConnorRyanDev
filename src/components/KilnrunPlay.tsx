import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { compareWithBot, type Room } from '../live/kilnrunReplay';
import { KilnrunGame, moveIndex } from '../live/kilnrunGame';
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

const shots: Held[] = ['shootUp', 'shootDown', 'shootLeft', 'shootRight'];

/** `from` is a game to take over, and `origin` is who was playing it. Without them the room starts fresh. */
export default function KilnrunPlay({ room: level, from, origin, onBack }: {
  room: Room; from?: KilnrunGame; origin?: string; onBack: () => void;
}) {
  const game = useRef<KilnrunGame | null>(null);
  if (!game.current) game.current = from ?? new KilnrunGame(level);
  const stage = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const held = useRef(new Set<Held>());
  const [frame, setFrame] = useState(() => game.current!.view());
  const [phase, setPhase] = useState(() => game.current!.phase);
  const [started, setStarted] = useState(false);
  const [handoff, setHandoff] = useState(Boolean(from));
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
  function fresh(start = false) {
    held.current.clear();
    game.current = new KilnrunGame(level);
    setPhase(game.current.phase);
    setFrame(game.current.view());
    setStarted(start);
    setHandoff(false);
    setActive(start);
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
    // The newest arrow wins when two are held, since Kilnrun fires one way at a time.
    const aim = [...held.current].filter((k) => shots.includes(k)).at(-1);
    g.step(dt, {
      move: moveIndex(on('moveRight') - on('moveLeft'), on('moveDown') - on('moveUp')),
      shoot: aim ? shots.indexOf(aim) + 1 : 0,
    });
    setFrame(g.view());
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
      if (phase === 'playing' && started) { e.preventDefault(); if (running) pause(); else begin(); }
      return;
    }
    if (e.code === 'KeyR') { e.preventDefault(); if (!e.repeat) fresh(true); return; }
    // A focused button handles Enter and Space itself.
    if ((e.code === 'Enter' || e.code === 'Space') && e.target === e.currentTarget) {
      e.preventDefault();
      if (phase !== 'playing') fresh(true); else begin();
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
        <KilnrunRoom room={level} frame={frame} color={palette.player} id="human" label="your playable room" />
        {!running && (
          <div className="kiln-message" role="status">
            <strong>{heading}</strong>
            {phase !== 'playing' && !handoff && <p>{compareWithBot(level.runs.bot, phase, frame.tick)}</p>}
            {phase === 'playing' ? (
              <button type="button" className="go" onClick={begin}>{started ? 'Resume' : 'Start playing'}</button>
            ) : (
              <button type="button" className="go" onClick={() => fresh(true)}>Try again</button>
            )}
          </div>
        )}
      </div>
      <div className="kiln-side">
        <h2>{handoff ? `You took over from the ${origin}` : 'Your run'}</h2>
        <Hud frame={frame} />
        <p>Move with WASD and shoot with the arrow keys, both at once if you like. P pauses and R starts again. On a touch screen, hold the two pads.</p>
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
          <button type="button" onClick={() => fresh()}>Start over</button>
          <button type="button" onClick={onBack}>Back to the replays</button>
        </div>
      </div>
    </div>
  );
}
