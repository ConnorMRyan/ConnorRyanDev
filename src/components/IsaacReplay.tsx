import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildFloorScenario,
  floorFrameAtTick,
  FPS,
  isaacTimeLabel,
  type FloorOutcome,
  type FloorRun,
  type FloorScenario,
} from '../live/isaacFloor';
import { useLoop, useMotion } from '../live/useLoop';
import IsaacRoom, { isaacPalette } from './IsaacRoom';

const DEFAULT_SEED = 2028;
const HOME_SCENARIO = buildFloorScenario(DEFAULT_SEED, 5);

const OUTCOME_TEXT: Record<FloorOutcome, string> = {
  boss_win: 'Boss defeated',
  death: 'Defeated',
  timeout: 'Timed out before boss',
};

function Board({ scenario, run, tick }: { scenario: FloorScenario; run: FloorRun; tick: number }) {
  const over = tick >= run.durationTicks;
  const frame = floorFrameAtTick(run, Math.min(tick, run.durationTicks));
  const color = run.policy === 'controller_swap' ? isaacPalette.swapped : isaacPalette.endToEnd;
  const [, , hp, maxHp] = frame.player;
  return (
    <div>
      <h2>{run.label}</h2>
      <p>{over ? OUTCOME_TEXT[run.outcome] : `Room cell ${frame.cell} · ${frame.enemies.length > 0 ? 'In combat' : 'Navigating'}`}</p>
      <IsaacRoom scenario={scenario} frame={frame} color={color} id={run.policy} label={run.label} />
      <p className="kiln-hud">
        <span>Hearts <b>{hp.toFixed(1)}/{maxHp.toFixed(1)}</b></span>
        <span>Visited <b>{frame.visited.length}/{scenario.roomCount}</b></span>
        <span>Clears <b>{frame.roomsCleared}</b></span>
        <span>Time <b>{isaacTimeLabel(frame.tick)}</b></span>
      </p>
    </div>
  );
}

/** Winning 5-room controller-swap run on a loop, for the home page tile. */
export function IsaacAttract({ playing }: { playing: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const run = HOME_SCENARIO.runs[1];
  const clock = useRef(60);
  const [tick, setTick] = useState(60);
  useLoop(box, (dt) => {
    clock.current = (clock.current || 60) + (dt * FPS * 1.5) / 1000;
    if (clock.current > run.durationTicks + 45) clock.current = 1;
    setTick(clock.current);
  }, playing);
  return (
    <div className="isaac-attract" ref={box}>
      <IsaacRoom
        scenario={HOME_SCENARIO}
        frame={floorFrameAtTick(run, Math.min(tick, run.durationTicks))}
        color={isaacPalette.swapped}
        id="attract"
        label="controller-swap dungeon run"
        compact
      />
    </div>
  );
}

export default function IsaacReplay() {
  const boards = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const endHold = useRef(0);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const scenario = useMemo(() => buildFloorScenario(seed, 5), [seed]);
  const endTick = Math.max(...scenario.runs.map((r) => r.durationTicks));

  const [motion] = useMotion();
  const [playing, setPlaying] = useState(motion);
  const [tick, setTick] = useState(0);
  const [speed, setSpeed] = useState(2);

  useEffect(() => setPlaying(motion), [motion]);

  function seek(next: number) {
    clock.current = next;
    endHold.current = 0;
    setTick(next);
  }

  function newFloor() {
    setSeed((s) => s + 1);
    seek(0);
    setPlaying(true);
  }

  useLoop(boards, (dt) => {
    if (clock.current >= endTick) {
      endHold.current += dt;
      if (endHold.current >= 2200) seek(0);
      return;
    }
    clock.current = Math.min(endTick, clock.current + (dt * speed * FPS) / 1000);
    setTick(clock.current);
  }, playing);

  return (
    <>
      <div className="pair kiln-pair" ref={boards}>
        {scenario.runs.map((run) => <Board key={`${seed}-${run.policy}`} scenario={scenario} run={run} tick={tick} />)}
      </div>
      <div className="kiln-controls">
        <div className="kiln-buttons">
          <button type="button" className="go" onClick={newFloor}>New floor (seed {seed + 1})</button>
          <button
            type="button"
            onClick={() => {
              if (!playing && tick >= endTick) seek(0);
              setPlaying(!playing);
            }}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => { seek(0); setPlaying(true); }}>Start over</button>
          <label>
            Speed{' '}
            <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
              <option value={4}>4×</option>
            </select>
          </label>
        </div>
        <div>
          <label className="kiln-time" htmlFor="isaac-time">
            Floor time{' '}
            <output>{isaacTimeLabel(tick)} of {isaacTimeLabel(endTick)}</output>
          </label>
          <input
            id="isaac-time"
            type="range"
            min="0"
            max={endTick}
            step="1"
            value={Math.min(tick, endTick)}
            onChange={(e) => { setPlaying(false); seek(+e.target.value); }}
          />
        </div>
      </div>
      <ul className="maze-key kiln-key" aria-label="How to read the floor">
        <li><i style={{ background: isaacPalette.endToEnd }} />End-to-end PPO</li>
        <li><i style={{ background: isaacPalette.swapped }} />Swapped nav + combat</li>
        <li><i style={{ background: isaacPalette.enemy }} />Enemy</li>
        <li><i style={{ background: isaacPalette.boss }} />Boss</li>
        <li><i style={{ background: isaacPalette.doorOpen }} />Open door</li>
        <li><i style={{ background: isaacPalette.treasure }} />Treasure</li>
      </ul>
    </>
  );
}
