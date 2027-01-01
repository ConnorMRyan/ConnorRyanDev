import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Frame, Replay } from '../live/kilnrunReplay';
import { timeLabel } from '../live/kilnrunReplay';
import { KilnrunGame } from '../live/kilnrunGame';
import { useLoop } from '../live/useLoop';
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

  const [, , hp, maxHp] = frame.player;
  const heading = phase === 'clear' ? 'Room cleared!'
    : phase === 'death' ? 'You fell in battle'
    : phase === 'timeout' ? 'Time limit reached'
    : running ? 'Your turn'
    : started ? 'Paused'
    : 'Ready to play';

  return (
    <div
      className="kilnrun-play"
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
      <div className="kilnrun-play-head">
        <div><p className="eyebrow">{handoff ? `Taken over from ${origin.toLowerCase()}` : 'Fresh room'}</p><h3>{heading}</h3></div>
        <button type="button" onClick={onBack}>Back to replays</button>
      </div>
      <div className="kilnrun-play-room" ref={room}>
        <KilnrunRoom replay={replay} frame={frame} color={palette.player} id="human" label="your playable room" />
        {!running && (
          <div className="kilnrun-play-message" role="status">
            <strong>{heading}</strong>
            {phase === 'playing' ? (
              <button type="button" onClick={begin}>{started ? 'Resume game' : 'Start playing'}</button>
            ) : (
              <button type="button" onClick={fresh}>Try a fresh run</button>
            )}
          </div>
        )}
      </div>
      <div className="kilnrun-board-foot kilnrun-hud">
        <span>Health <b>{hp / 2}/{maxHp / 2}</b></span>
        <span>Enemies <b>{frame.enemies.length}</b></span>
        <span>Time <b>{timeLabel(frame.tick, replay.ticksPerSecond)}</b></span>
      </div>
      <div className="kilnrun-human-controls">
        {(['move', 'shoot'] as const).map((mode) => (
          <fieldset key={mode} className="kilnrun-dpad">
            <legend>{mode === 'move' ? 'Move (WASD)' : 'Shoot (arrow keys)'}</legend>
            {directions.map(([dir, symbol]) => (
              <button type="button" key={dir} disabled={phase !== 'playing' || (started && !active)}
                aria-label={`${mode} ${dir.toLowerCase()}`} className={`pad-${dir.toLowerCase()}`} {...touch(`${mode}${dir}` as Held)}>
                {symbol}
              </button>
            ))}
          </fieldset>
        ))}
        <div className="kilnrun-human-actions">
          <p>Hold WASD to move and the arrow keys to shoot at the same time. On touchscreens, hold the two direction pads.</p>
          {phase === 'playing' && <button type="button" onClick={running ? pause : begin}>{running ? 'Pause game' : started ? 'Resume game' : 'Start game'}</button>}
          <button type="button" onClick={fresh}>Start a fresh run</button>
        </div>
      </div>
      <p className="note">Playable browser adaptation. Taking over preserves the recorded room, health, enemies and elapsed time; projectiles and attack timers reset. The browser uses simplified combat and AI rather than the official benchmark engine.</p>
    </div>
  );
}
