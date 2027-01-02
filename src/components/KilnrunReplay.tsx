import { useEffect, useMemo, useRef, useState } from 'react';
import recorded from '../data/kilnrun-rooms.json';
import type { KilnrunGame } from '../live/kilnrunGame';
import { RunPlayer, timeLabel, type Frame, type Policy, type Recording, type Room } from '../live/kilnrunReplay';
import { useLoop, useMotion } from '../live/useLoop';
import KilnrunPlay from './KilnrunPlay';
import KilnrunRoom, { palette } from './KilnrunRoom';

const { rooms } = recorded as unknown as Recording;
const blurbs = [
  'Two chasers and a charger',
  'Three chargers and a turret',
  'Two chasers and three turrets',
  'Five turrets, and the bot loses',
];
const policies: Policy[] = ['bot', 'random'];
const names = { bot: 'Scripted bot', random: 'Random player' };
const outcomes = { clear: 'Room cleared', death: 'Defeated', timeout: 'Time limit reached' };
const playersFor = (room: Room) => ({ bot: new RunPlayer(room, room.runs.bot), random: new RunPlayer(room, room.runs.random) });

function Board({ room, policy, player, tick, onTakeOver }: { room: Room; policy: Policy; player: RunPlayer; tick: number; onTakeOver: () => void }) {
  const run = room.runs[policy];
  const over = tick >= run.ticks;
  const frame = player.frame(tick);
  return (
    <div>
      <h2>{names[policy]}</h2>
      <p>{over ? `${outcomes[run.outcome]} after ${(run.ticks / 60).toFixed(1)} seconds` : 'In progress'}</p>
      <KilnrunRoom room={room} frame={frame} color={palette[policy]} id={policy} label={names[policy]} />
      <Hud frame={frame} />
      <button type="button" title={over ? 'Restart or move the timeline back to take control' : undefined} disabled={over} aria-label={`Take control here, from the ${names[policy].toLowerCase()}`} onClick={onTakeOver}>Take control here</button>
    </div>
  );
}

export function Hud({ frame }: { frame: Frame }) {
  return (
    <p className="kiln-hud">
      <span>Health <b>{frame.player[2] / 2}/3</b></span>
      <span>Enemies <b>{frame.enemies.length}</b></span>
      <span>Time <b>{timeLabel(frame.tick)}</b></span>
    </p>
  );
}

/** The scripted bot's run on a loop, for the home page. */
export function KilnrunAttract({ playing }: { playing: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const [tick, setTick] = useState(120);
  const room = rooms[0];
  const player = useMemo(() => new RunPlayer(room, room.runs.bot), [room]);
  useLoop(box, (dt) => {
    clock.current = (clock.current || 120) + dt * .06;
    if (clock.current > room.runs.bot.ticks + 90) clock.current = 1;
    setTick(clock.current);
  }, playing);
  return (
    <div className="kiln-attract" ref={box}>
      <KilnrunRoom room={room} frame={player.frame(tick)} color={palette.bot} id="attract" label="the scripted bot" />
    </div>
  );
}

/** Recorded runs of the Python game, played back through the same rules you play by. */
export default function KilnrunReplay() {
  const boards = useRef<HTMLDivElement>(null);
  const clock = useRef(0);
  const endHold = useRef(0);
  const [motion] = useMotion();
  const [playing, setPlaying] = useState(motion);
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [gameStart, setGameStart] = useState<{ from?: KilnrunGame; origin?: string } | null>(null);
  useEffect(() => setPlaying(motion), [motion]);

  const room = rooms[index];
  const players = useMemo(() => playersFor(room), [room]);
  const endTick = Math.max(room.runs.bot.ticks, room.runs.random.ticks);
  const running = !gameStart && playing;
  function seek(next: number) {
    clock.current = next;
    endHold.current = 0;
    setTick(next);
  }
  function choose(next: number) {
    setIndex(next);
    seek(0);
    if (gameStart) setGameStart({});
  }
  useLoop(boards, (dt) => {
    if (clock.current >= endTick) {
      // Leave the outcomes visible briefly, then return to the opening frame.
      endHold.current += dt;
      if (endHold.current >= 2200) seek(0);
      return;
    }
    clock.current = Math.min(endTick, clock.current + dt * speed * .06);
    setTick(clock.current);
  }, running);

  return (
    <>
      <div className="kiln-rooms" role="group" aria-label="Choose a room">
        {rooms.map((r, i) => (
          <button type="button" key={r.level} aria-pressed={i === index} onClick={() => choose(i)}><b>Room {i + 1}</b> {blurbs[i]}</button>
        ))}
      </div>
      {gameStart ? (
        <KilnrunPlay key={room.level} room={room} from={gameStart.from} origin={gameStart.origin} onBack={() => { setGameStart(null); setPlaying(motion); }} />
      ) : (
        <>
          <div className="pair kiln-pair" ref={boards}>
            {policies.map((policy) => (
              <Board key={policy} room={room} policy={policy} player={players[policy]} tick={tick}
                onTakeOver={() => setGameStart({ from: players[policy].at(tick).clone(), origin: names[policy].toLowerCase() })} />
            ))}
          </div>
          <div className="kiln-controls">
            <div className="kiln-buttons">
              <button type="button" className="go" onClick={() => setGameStart({})}>Play it yourself</button>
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
              <label className="kiln-time" htmlFor="kilnrun-time">Time in the room <output>{timeLabel(tick)} of {timeLabel(endTick)}</output></label>
              <input id="kilnrun-time" type="range" min="0" max={endTick} step="1" value={tick} onChange={(e) => { setPlaying(false); seek(+e.target.value); }} />
            </div>
          </div>
        </>
      )}
      <ul className="maze-key kiln-key" aria-label="How to read the rooms">
        <li><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /></svg>Chaser: follows you</li>
        <li><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="1" /></svg>Turret: aims and fires</li>
        <li><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0L15 8L8 16L1 8Z" /></svg>Charger: dashes when it lines up with you</li>
        <li><i style={{ background: palette.bullet }} />Enemy shot</li>
        <li><i style={{ background: palette.shot }} />Player shot</li>
      </ul>
    </>
  );
}
