import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLoop, useMotion } from '../live/useLoop';
import { Game, IDLE, WEAPONS, type Input } from './engine';
import { Renderer } from './render';
import './dooom.css';

type Held = 'forward' | 'back' | 'left' | 'right' | 'turnLeft' | 'turnRight' | 'fire';

const KEYS: Record<string, Held> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right',
  ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', Space: 'fire',
};

const hud = (g: Game) => ({
  health: Math.ceil(g.health), kills: g.kills, wave: g.wave, ammo: g.ammo, weapon: g.weapon, reloading: g.reload > 0, phase: g.phase,
});

export default function Play() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const renderer = useRef<Renderer | null>(null);
  const held = useRef(new Set<Held>());
  const look = useRef(0);
  const drag = useRef<number | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [state, setState] = useState({ health: 100, kills: 0, wave: 1, ammo: 30, weapon: 0, reloading: false, phase: 'playing' });

  const [motion] = useMotion();

  const playing = started && !paused;

  function input(): Input {
    const on = (k: Held) => (held.current.has(k) ? 1 : 0);
    return {
      forward: on('forward') - on('back'),
      strafe: on('right') - on('left'),
      turn: on('turnRight') - on('turnLeft'),
      fire: held.current.has('fire'),
    };
  }

  function begin() {
    if (!started || state.phase === 'dead') game.current = new Game();
    else if (state.phase === 'clear') game.current!.nextWave();
    held.current.clear();
    setStarted(true);
    setPaused(false);
    setState(hud(game.current!));
    stage.current!.focus({ preventScroll: true });
    // Mouse look needs the pointer. Touch screens and browsers that refuse still have drag and keys.
    if (window.matchMedia('(pointer: fine)').matches) canvas.current!.requestPointerLock?.()?.catch?.(() => {});
  }

  function pause() {
    held.current.clear();
    setPaused(true);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function choose(weapon: number) {
    if (game.current!.shot < 0) game.current!.weapon = weapon;
  }

  useEffect(() => {
    game.current = new Game();
    renderer.current = new Renderer(canvas.current!);
    renderer.current.draw(game.current);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const action = KEYS[e.code];
      // Let a focused button keep its own space bar.
      if (action && !(e.code === 'Space' && e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (e.type === 'keydown') held.current.add(action);
        else held.current.delete(action);
      }
      if (e.type !== 'keydown' || e.repeat) return;
      if (e.code === 'KeyR') {
        if (game.current!.phase === 'playing') game.current!.startReload();
        else begin();
      }
      if (e.code === 'Digit1') choose(0);
      if (e.code === 'Digit2') choose(1);
      if (e.code === 'Escape' || e.code === 'KeyP') pause();
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement === canvas.current) look.current += e.movementX;
    };
    const press = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas.current || e.button !== 0) return;
      if (e.type === 'mousedown') held.current.add('fire');
      else held.current.delete('fire');
    };
    const unlock = () => {
      if (!document.pointerLockElement && game.current!.phase === 'playing') pause();
    };
    const hide = () => pause();
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', hide);
    document.addEventListener('mousemove', move);
    document.addEventListener('mousedown', press);
    document.addEventListener('mouseup', press);
    document.addEventListener('pointerlockchange', unlock);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', hide);
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mousedown', press);
      document.removeEventListener('mouseup', press);
      document.removeEventListener('pointerlockchange', unlock);
    };
  }, [playing, state.phase]);

  useLoop(
    canvas,
    (dt) => {
      const g = game.current!;
      g.angle += look.current * 0.0026;
      look.current = 0;
      g.update(dt, g.phase === 'playing' ? input() : IDLE);
      renderer.current!.draw(g);
      const next = hud(g);
      if (JSON.stringify(next) !== JSON.stringify(state)) setState(next);
      if (next.phase !== 'playing' && document.pointerLockElement) document.exitPointerLock();
    },
    playing,
  );
  // Until someone presses play, the game plays itself behind the title.
  useLoop(
    canvas,
    (dt) => {
      if (game.current!.phase !== 'playing') game.current = new Game();
      game.current!.update(dt, game.current!.autopilot(dt));
      renderer.current!.draw(game.current!);
    },
    motion && !started,
  );

  const hold = (action: Held) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      held.current.add(action);
    },
    onPointerUp: () => held.current.delete(action),
    onPointerCancel: () => held.current.delete(action),
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  });

  const message = !started
    ? { title: 'DOOOM', button: 'Play' }
    : paused
      ? { title: 'Paused', button: 'Keep playing' }
      : state.phase === 'dead'
        ? { title: `You got ${state.kills}`, button: 'Try again' }
        : state.phase === 'clear'
          ? { title: `Wave ${state.wave} cleared`, button: 'Next wave' }
          : null;

  return (
    <div className="dooom" ref={stage} tabIndex={-1}>
      <div className="screen">
        <canvas
          ref={canvas}
          width={640}
          height={400}
          role="img"
          aria-label="First-person view of a brick maze"
          onPointerDown={(e) => {
            if (document.pointerLockElement) return;
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            look.current += (e.clientX - drag.current) * 1.4;
            drag.current = e.clientX;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        {!message && <i className="cross" />}
        {message && (
          <div className="message" role="status">
            <p>{message.title}</p>
            <button onClick={begin}>{message.button}</button>
          </div>
        )}
      </div>
      <div className="hud">
        <span className={state.health < 30 ? 'low' : ''}>Health <b>{state.health}</b></span>
        <span>Wave <b>{state.wave}</b></span>
        <span>Kills <b>{state.kills}</b></span>
        <span className={state.ammo === 0 ? 'low' : ''}>{state.reloading ? 'Reloading' : <>Ammo <b>{state.ammo}</b></>}</span>
      </div>
      <div className="pad">
        <div className="move">
          <button aria-label="Forward" {...hold('forward')}>▲</button>
          <button aria-label="Turn left" {...hold('turnLeft')}>◀</button>
          <button aria-label="Back" {...hold('back')}>▼</button>
          <button aria-label="Turn right" {...hold('turnRight')}>▶</button>
        </div>
        <div className="act">
          <button onClick={() => choose(1 - state.weapon)}>{WEAPONS[1 - state.weapon].name}</button>
          <button onClick={() => game.current!.startReload()}>Reload</button>
          <button className="fire" {...hold('fire')}>Fire</button>
        </div>
      </div>
    </div>
  );
}
