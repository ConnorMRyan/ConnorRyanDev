import { useEffect, useRef, useState } from 'react';
import recorded from '../data/kilnrun-replay.json';
import { frameAtTick, smoothFrame, timeLabel, type Frame, type Replay, type ReplayRun } from '../live/kilnrunReplay';
import { useLoop, useMotion } from '../live/useLoop';
import KilnrunPlay from './KilnrunPlay';
import KilnrunRoom, { palette } from './KilnrunRoom';

const replay = recorded as unknown as Replay;
const endTick = Math.max(...replay.runs.map((run) => run.durationTicks));
const names = { bot: 'Scripted bot', random: 'Random player' };
const outcomes = { clear: 'Room cleared', death: 'Defeated', timeout: 'Time limit reached' };

function Board({ run, tick, onTakeOver }: { run: ReplayRun; tick: number; onTakeOver: (run: ReplayRun) => void }) {
  const over = tick >= run.durationTicks;
  const frame = smoothFrame(run, Math.min(tick, run.durationTicks));
  return (
    <div>
      <h2>{names[run.policy]}</h2>
      <p>{over ? outcomes[run.outcome] : 'In progress'}</p>
      <KilnrunRoom replay={replay} frame={frame} color={palette[run.policy]} id={run.policy} label={names[run.policy]} />
      <Hud frame={frame} />
      <button type="button" title={over ? 'Restart or move the timeline back to take control' : undefined} disabled={over} aria-label={`Take control here, from the ${names[run.policy].toLowerCase()}`} onClick={() => onTakeOver(run)}>Take control here</button>
    </div>
  );
}

export function Hud({ frame }: { frame: Frame }) {
  const [, , hp, maxHp] = frame.player;
  return (
    <p className="kiln-hud">
      <span>Health <b>{hp / 2}/{maxHp / 2}</b></span>
      <span>Enemies <b>{frame.enemies.length}</b></span>
      <span>Time <b>{timeLabel(frame.tick, replay.ticksPerSecond)}</b></span>
    </p>
  );
}

/** The scripted bot's run on a loop, for the home page. */
export function KilnrunAttract({ playing }: { playing: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const [tick, setTick] = useState(120);
  const run = replay.runs.find((r) => r.policy === 'bot')!;
  useLoop(box, (dt) => {
    clock.current = (clock.current || 120) + dt * replay.ticksPerSecond / 1000;
    if (clock.current > run.durationTicks + 90) clock.current = 1;
    setTick(clock.current);
  }, playing);
  return (
    <div className="kiln-attract" ref={box}>
      <KilnrunRoom replay={replay} frame={smoothFrame(run, Math.min(tick, run.durationTicks))} color={palette.bot} id="attract" label="the scripted bot" />
    </div>
  );
}

/** Replays render actual engine states; the separately labeled play mode uses a browser adaptation. */
export default function KilnrunReplay() {
  const boards = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const endHold = useRef(0);
  const [motion] = useMotion();
  const [playing, setPlaying] = useState(motion);
  const [tick, setTick] = useState(0);
  const [speed, setSpeed] = useState(2);
  const [gameStart, setGameStart] = useState<{ frame?: Frame; label: string } | null>(null);
  useEffect(() => setPlaying(motion), [motion]);

  function takeOver(run: ReplayRun) {
    if (tick >= run.durationTicks) return;
    setGameStart({ frame: frameAtTick(run, tick), label: names[run.policy] });
  }
  function freshRun() {
    setGameStart({ label: 'Fresh run' });
  }

  const running = !gameStart && playing;
  function seek(next: number) {
    clock.current = next;
    endHold.current = 0;
    setTick(next);
  }
  useLoop(boards, (dt) => {
    if (clock.current >= endTick) {
      // Leave the outcomes visible briefly, then return to the opening frame.
      endHold.current += dt;
      if (endHold.current >= 2200) seek(0);
      return;
    }
    clock.current = Math.min(endTick, clock.current + dt * speed * replay.ticksPerSecond / 1000);
    setTick(clock.current);
  }, running);

  if (gameStart) {
    return <KilnrunPlay replay={replay} startFrame={gameStart.frame} origin={gameStart.label} onBack={() => { setGameStart(null); setPlaying(motion); }} />;
  }
  return (
    <>
      <div className="pair kiln-pair" ref={boards}>
        {replay.runs.map((run) => <Board key={run.policy} run={run} tick={tick} onTakeOver={takeOver} />)}
      </div>
      <div className="kiln-controls">
        <div className="kiln-buttons">
          <button type="button" className="go" onClick={freshRun}>Play it yourself</button>
          <button type="button" onClick={() => {
            if (!running && tick >= endTick) seek(0);
            setPlaying(!running);
          }}>{running ? 'Pause' : 'Play the replay'}</button>
          <button type="button" onClick={() => { seek(0); setPlaying(true); }}>Start over</button>
          <label>Speed <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
            <option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
          </select></label>
        </div>
        <div>
          <label className="kiln-time" htmlFor="kilnrun-time">Time in the room <output>{timeLabel(tick, replay.ticksPerSecond)} of {timeLabel(endTick, replay.ticksPerSecond)}</output></label>
          <input id="kilnrun-time" type="range" min="0" max={endTick} step="1" value={tick} onChange={(e) => { setPlaying(false); seek(+e.target.value); }} />
        </div>
      </div>
      <ul className="maze-key kiln-key" aria-label="How to read the rooms">
        <li><i style={{ background: palette.bot }} />Scripted bot</li>
        <li><i style={{ background: palette.random }} />Random player</li>
        <li><i style={{ background: palette.enemy }} />Enemy</li>
        <li><i style={{ background: palette.bullet }} />Enemy shot</li>
        <li><i style={{ background: palette.shot }} />Player shot</li>
      </ul>
    </>
  );
}
