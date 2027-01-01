import { useEffect, useRef, useState } from 'react';
import recorded from '../data/kilnrun-replay.json';
import { frameAtTick, timeLabel, type Frame, type Replay, type ReplayRun } from '../live/kilnrunReplay';
import { useLoop, useMotion } from '../live/useLoop';
import KilnrunPlay from './KilnrunPlay';
import KilnrunRoom, { palette } from './KilnrunRoom';

const replay = recorded as unknown as Replay;
const endTick = Math.max(...replay.runs.map((run) => run.durationTicks));
const names = { bot: 'Scripted bot', random: 'Random actions' };
const outcomes = { clear: 'Room cleared', death: 'Defeated', timeout: 'Time limit reached' };

function Board({ run, tick, onTakeOver }: { run: ReplayRun; tick: number; onTakeOver: (run: ReplayRun) => void }) {
  const frame = frameAtTick(run, Math.min(tick, run.durationTicks));
  const [, , hp, maxHp] = frame.player;
  const result = tick >= run.durationTicks ? outcomes[run.outcome] : 'In progress';
  const color = palette[run.policy];
  return (
    <div className="kilnrun-board">
      <div className="kilnrun-board-head">
        <h3><i aria-hidden="true" style={{ background: color }} />{names[run.policy]}</h3>
        <span className={`kilnrun-outcome ${tick >= run.durationTicks ? run.outcome : ''}`}>{result}</span>
      </div>
      <KilnrunRoom replay={replay} frame={frame} color={color} id={run.policy} label={names[run.policy]} />
      <div className="kilnrun-board-foot">
        <span>Health <b>{hp / 2}/{maxHp / 2}</b></span>
        <span>Enemies <b>{frame.enemies.length}</b></span>
        <span>Time <b>{timeLabel(Math.min(tick, run.durationTicks), replay.ticksPerSecond)}</b></span>
      </div>
      <button type="button" className="kilnrun-takeover" title={tick >= run.durationTicks ? 'Restart or seek earlier to take control' : 'Take over at this recorded frame'} disabled={tick >= run.durationTicks} aria-label={`Take control of ${names[run.policy].toLowerCase()}`} onClick={() => onTakeOver(run)}>Take control →</button>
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
    const next = clock.current >= endTick ? endTick : Math.floor(clock.current / replay.sampleEveryTicks) * replay.sampleEveryTicks;
    setTick(next);
  }, running);

  return (
    <section className="kilnrun-demo" id="kilnrun-demo" aria-labelledby="kilnrun-demo-title">
      <div className="kilnrun-demo-head">
        <div>
          <p className="eyebrow">Kilnrun / benchmark replay</p>
          <h2 id="kilnrun-demo-title">Same room. Different decisions.</h2>
        </div>
        <p>Two actual runs from Basic-Clear-v1, starting on the same held-out level. Watch a hand-written bot and a random agent, take over mid-fight, or try the room yourself.</p>
      </div>

      {gameStart ? (
        <KilnrunPlay replay={replay} startFrame={gameStart.frame} origin={gameStart.label} onBack={() => { setGameStart(null); setPlaying(motion); }} />
      ) : (
      <>
      <div className="kilnrun-boards" ref={boards}>
        {replay.runs.map((run) => <Board key={run.policy} run={run} tick={tick} onTakeOver={takeOver} />)}
      </div>

      <div className="kilnrun-controls">
        <div className="kilnrun-buttons">
          <button type="button" onClick={() => {
            if (!running && tick >= endTick) seek(0);
            setPlaying(!running);
          }}>{running ? 'Pause replay' : 'Play replay'}</button>
          <button type="button" onClick={() => { seek(0); setPlaying(true); }}>Restart replay</button>
          <button type="button" className="kilnrun-fresh" onClick={freshRun}>Start a fresh run</button>
          <label>Speed <select value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Replay speed">
            <option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
          </select></label>
        </div>
        <div className="kilnrun-timeline">
          <label htmlFor="kilnrun-time">Replay timeline <output>{timeLabel(tick, replay.ticksPerSecond)} / {timeLabel(endTick, replay.ticksPerSecond)}</output></label>
          <input id="kilnrun-time" type="range" min="0" max={endTick} step="1" value={tick} onChange={(e) => { setPlaying(false); seek(+e.target.value); }} />
        </div>
      </div>

      </>
      )}

      <div className="kilnrun-caption">
        <ul aria-label="Replay legend">
          <li><i style={{ background: palette.enemy }} /> Enemy</li>
          <li><i style={{ background: palette.bullet }} /> Enemy projectile</li>
          <li><i style={{ background: palette.shot }} /> Player projectile</li>
        </ul>
        <p className="note">Level seed {replay.levelSeed.toLocaleString('en-US')} · {gameStart ? 'A fresh run resets the same room, so you can compare your play with the recordings.' : `Recorded at ${replay.ticksPerSecond / replay.sampleEveryTicks} FPS. Pause and scrub to choose a takeover moment. This is a single recorded comparison, not live training or an aggregate benchmark result.`}</p>
      </div>
    </section>
  );
}
