import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  activeOf, chooseAction, chooseReplacement, createTeam, defeated, effectiveness, fainted, isLegal, moveAt, other,
  POTION_HEAL, random, replace, resolveTurn, STRUGGLE, TEAM_SIZE, TYPES,
  type Action, type Battle, type Monster, type Move, type Side, type Species, type Status, type Step, type Team,
} from './engine.ts';
import { CastContext, SUSHI, type Cast } from './cast.ts';
import Dex, { MiniStats, STAT_LABEL, STATUS_LABEL, Types, type InBattle } from './Dex';
import Loader from './Loader';
import { Between, Condiments } from './Between';
import {
  battleFor, CHEFS, COURSES, EMPTY_SAVE, newRun, parseSave, restoreBattle, saveBattle, shuffle, winCourse,
  type Run, type Save,
} from './run.ts';
import type { Game as RomGame } from './rom/common.ts';
import Sprite, { ArtContext } from './Sprite';

const STEP_MS = 950;
/** Above this many creatures, the picker gets a search box and its own scrolling. */
const LARGE_CAST = 40;

const saveKey = (cast: Cast) => `nigirimon:${cast.id}`;

/** Progress is kept in this browser. Without storage, the game still works and simply forgets. */
function useSave(cast: Cast): [Save, (change: (old: Save) => Save) => void] {
  const [saves, setSaves] = useState<Record<string, Save>>({});
  useEffect(() => {
    let text: string | null = null;
    try {
      text = localStorage.getItem(saveKey(cast));
    } catch { /* Storage is switched off. */ }
    setSaves((old) => (old[cast.id] ? old : { ...old, [cast.id]: parseSave(cast, text) }));
  }, [cast]);
  const save = saves[cast.id] ?? EMPTY_SAVE;
  const update = (change: (old: Save) => Save) => {
    const next = change(save);
    setSaves((old) => ({ ...old, [cast.id]: next }));
    try {
      localStorage.setItem(saveKey(cast), JSON.stringify(next));
    } catch { /* Storage is switched off or full. */ }
  };
  return [save, update];
}

export default function Game() {
  const [rom, setRom] = useState<RomGame>();
  const [switched, setSwitched] = useState(false);
  const load = (game: RomGame | undefined) => {
    setSwitched(true);
    setRom(game);
  };
  const cast = useMemo<Cast>(
    () => (rom ? { id: rom.id, types: rom.species.some((s) => s.takes) ? TYPES : SUSHI.types, species: rom.species } : SUSHI),
    [rom],
  );
  return (
    <CastContext value={cast}>
      <ArtContext value={rom?.art}>
        <Table key={cast.id} switched={switched} loader={<Loader loaded={rom} onLoad={load} />} />
      </ArtContext>
    </CastContext>
  );
}

/** A button that was just switched off still counts as focused for a moment, but the browser is about to let go of it. */
const focusLost = () => {
  const at = document.activeElement;
  return !at || at === document.body || at.matches(':disabled');
};

type Screen =
  | { kind: 'pick' }
  | { kind: 'single'; round: number; start: Battle }
  | { kind: 'course'; run: Run; start: Battle }
  | { kind: 'between' };

/** When the creatures have just been switched, the page goes back up to show the new ones. */
function Table({ loader, switched }: { loader: ReactNode; switched: boolean }) {
  const cast = useContext(CastContext);
  const [picked, setPicked] = useState<Species[]>([]);
  const [screen, setScreen] = useState<Screen>({ kind: 'pick' });
  const [save, update] = useSave(cast);
  const top = useRef<HTMLDivElement>(null);

  const scene = screen.kind === 'single' ? `single ${screen.round}` : screen.kind === 'course' ? `course ${screen.run.course}` : screen.kind;
  const moved = useRef(switched);
  useEffect(() => {
    if (moved.current) {
      top.current?.scrollIntoView({ block: 'start' });
      // The button that led here is gone, so the keyboard would start from the top of the page again.
      if (focusLost()) top.current?.focus({ preventScroll: true });
    }
    moved.current = true;
  }, [scene]);

  const pick = () => setScreen({ kind: 'pick' });
  const single = () => {
    const rivals = shuffle(cast.species.filter((s) => !picked.includes(s)), random).slice(0, TEAM_SIZE);
    setScreen((old) => ({
      kind: 'single',
      round: old.kind === 'single' ? old.round + 1 : 1,
      start: { player: createTeam(picked), foe: createTeam(rivals) },
    }));
  };
  const play = (run: Run) => {
    update((old) => ({ ...old, run, battle: undefined }));
    setScreen({ kind: 'course', run, start: battleFor(cast, run) });
  };
  const resume = () => {
    const run = save.run!;
    const start = save.battle && restoreBattle(cast, run, save.battle);
    if (start) setScreen({ kind: 'course', run, start });
    else if (run.offers.length || run.course > 0) setScreen({ kind: 'between' });
    else play(run);
  };

  const finish = (run: Run, winner: Side, end: Battle) => {
    if (winner === 'foe') return update((old) => ({ ...old, run: undefined, battle: undefined }));
    const next = winCourse(cast, run, end, random);
    const won = next.course === COURSES;
    update((old) => ({
      run: won ? undefined : next,
      best: Math.max(old.best, next.course),
      finished: won ? [...new Set([...old.finished, ...next.team.map((m) => m.id)])] : old.finished,
    }));
  };

  let content: ReactNode;
  if (screen.kind === 'single') {
    content = (
      <Arena
        key={screen.round}
        start={screen.start}
        quit="Give up"
        onQuit={pick}
        ending={(winner) => ({
          text: winner === 'player' ? 'You won! Compliments to the chef.' : 'Your whole team has fainted. The rival wins.',
          buttons: <><button className="go" onClick={single}>New rival, same team</button><button onClick={pick}>Pick a new team</button></>,
        })}
      />
    );
  } else if (screen.kind === 'course') {
    const { run } = screen;
    const chef = CHEFS[run.course];
    const last = run.course === COURSES - 1;
    content = (
      <Arena
        key={`${run.course}-${run.rival.team.join()}`}
        start={screen.start}
        quit="Leave and finish later"
        onQuit={pick}
        banner={<><b>Course {run.course + 1} of {COURSES}: {chef.name}</b><Condiments yours={run.condiments} rivals={run.rival.condiments} /></>}
        onTurn={(battle) => {
          const winner = winnerOf(battle);
          if (winner) finish(run, winner, battle);
          else update((old) => ({ ...old, battle: saveBattle(battle) }));
        }}
        ending={(winner) => ({
          text: winner === 'foe'
            ? `Your whole team has fainted. ${chef.name} ends your run at course ${run.course + 1}.`
            : last ? 'You beat the Head Chef and finished all seven courses!' : `You beat ${chef.name}!`,
          buttons: winner === 'player' && !last
            ? <button className="go" onClick={() => setScreen({ kind: 'between' })}>Choose a reward</button>
            : <><button className="go" onClick={() => play(newRun(cast, picked.length === TEAM_SIZE ? picked.map((s) => s.id) : run.team.slice(0, TEAM_SIZE).map((m) => m.id), random))}>Start a new run</button><button onClick={pick}>Pick a new team</button></>,
        })}
      />
    );
  } else if (screen.kind === 'between' && save.run) {
    content = <Between run={save.run} onChange={(run) => update((old) => ({ ...old, run }))} onStart={() => play(save.run!)} onLeave={pick} />;
  } else {
    content = (
      <>
        <Picker
          picked={picked}
          setPicked={setPicked}
          save={save}
          onRun={() => play(newRun(cast, picked.map((s) => s.id), random))}
          onSingle={single}
          onResume={resume}
        />
        {loader}
      </>
    );
  }
  return <div className="game" ref={top} tabIndex={-1}>{content}</div>;
}

interface PickerProps {
  picked: Species[];
  setPicked: (s: Species[]) => void;
  save: Save;
  onRun: () => void;
  onSingle: () => void;
  onResume: () => void;
}

function Picker({ picked, setPicked, save, onRun, onSingle, onResume }: PickerProps) {
  const cast = useContext(CastContext);
  const [search, setSearch] = useState('');
  const large = cast.species.length > LARGE_CAST;
  const words = search.trim().toLowerCase();
  const shown = words ? cast.species.filter((s) => s.name.toLowerCase().includes(words) || s.types.some((t) => t.startsWith(words))) : cast.species;
  const toggle = (s: Species) => {
    if (picked.includes(s)) setPicked(picked.filter((p) => p !== s));
    else if (picked.length < TEAM_SIZE) setPicked([...picked, s]);
  };
  const left = TEAM_SIZE - picked.length;
  const [dex, setDex] = useState<string>();
  const [sure, setSure] = useState(false);
  // Types the whole team struggles with: somebody is weak to them and nobody resists.
  const exposed = picked.length === TEAM_SIZE
    ? cast.types.filter((t) => cast.species.some((s) => s.moves.some((m) => m.power && m.type === t))
        && picked.some((s) => effectiveness(t, s) > 1) && picked.every((s) => effectiveness(t, s) >= 1))
    : [];
  return (
    <>
      {save.run && (
        <div className="resume">
          <p><b>You have a run in progress.</b> {save.battle ? 'You’re in the middle of' : 'Next is'} course {save.run.course + 1} of {COURSES}, {CHEFS[save.run.course].name}.</p>
          <button className="go" onClick={onResume}>Continue your run</button>
        </div>
      )}
      {large && (
        <div className="search">
          <label htmlFor="creature-search">Find a creature by name or type</label>
          <input id="creature-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <span role="status">{shown.length} of {cast.species.length}</span>
        </div>
      )}
      <ul className={`roster${large ? ' large' : ''}`} aria-label="Creatures" tabIndex={large ? 0 : undefined}>
        {shown.map((s) => {
          const on = picked.includes(s);
          return (
            <li key={s.id}>
              <button aria-pressed={on} disabled={!on && left === 0} onClick={() => toggle(s)}>
                <Sprite id={s.id} />
                <b>{s.name}</b>
                {s.topping && <span>{s.topping}</span>}
                <Types list={s.types} />
                <MiniStats species={s} />
                {save.finished.includes(s.id) && <span className="medal">Finished a run</span>}
              </button>
              <button className="peek" aria-label={`${s.name}’s moves and matchups`} onClick={() => setDex(s.id)}>Moves and matchups</button>
            </li>
          );
        })}
      </ul>
      <div className="tray">
        <div className="plan" aria-live="polite">
          <p>{left === TEAM_SIZE ? `Pick three creatures. Your first pick starts the battle.${save.best ? ` Your best run cleared ${save.best} of ${COURSES} courses.` : ''}` : (
            <><b>{picked.map((s) => s.name).join(', ')}</b>{left > 0 && `. Pick ${left} more.`}</>
          )}</p>
          {exposed.length > 0 && <p>Nobody on your team resists <Types list={exposed} /></p>}
        </div>
        <div>
          <button onClick={() => setDex(picked.at(-1)?.id ?? cast.species[0].id)}>Open the dex</button>
          <button onClick={() => setPicked(shuffle(cast.species, random).slice(0, TEAM_SIZE))}>Pick for me</button>
          <button disabled={left > 0} onClick={onSingle}>Single battle</button>
          <button className="go" disabled={left > 0} onClick={() => (save.run ? setSure(true) : onRun())}>{save.run ? 'Start a new run' : 'Start a run'}</button>
        </div>
      </div>
      {sure && save.run && (
        <div className="resume sure" role="group" aria-labelledby="sure">
          <p id="sure">A new run replaces the one you have in progress, which is on course {save.run.course + 1} of {COURSES}.</p>
          <div>
            <button className="go" autoFocus onClick={() => setSure(false)}>Keep my run</button>
            <button disabled={left > 0} onClick={onRun}>Replace it</button>
          </div>
        </div>
      )}
      {dex && <Dex shown={dex} onShow={setDex} onClose={() => setDex(undefined)} />}
    </>
  );
}

interface ArenaProps {
  start: Battle;
  banner?: ReactNode;
  quit: string;
  onQuit: () => void;
  /** Called as soon as a turn is decided, before it plays out, so that reloading can't undo it. */
  onTurn?: (battle: Battle) => void;
  ending: (winner: Side) => { text: string; buttons: ReactNode };
}

const winnerOf = (battle: Battle) => (['player', 'foe'] as Side[]).find((s) => defeated(battle[other(s)]));

/** Plays a turn, then lets the rival replace a fainted creature. */
function playTurn(battle: Battle, action: Action): Step[] {
  const steps = resolveTurn(battle, { player: action, foe: chooseAction(battle, 'foe') });
  const after = steps.at(-1)!.battle;
  if (!winnerOf(after) && fainted(activeOf(after.foe))) {
    const sent = replace(after, 'foe', chooseReplacement(after.foe, activeOf(after.player)));
    steps.push({ text: `The rival sent out ${activeOf(sent.foe).species.name}.`, battle: sent });
  }
  return steps;
}

function Arena({ start, banner, quit, onQuit, onTurn, ending }: ArenaProps) {
  const [battle, setBattle] = useState(start);
  const opening = [activeOf(start.foe).species, activeOf(start.player).species];
  const [queue, setQueue] = useState<Step[]>([]);
  const [step, setStep] = useState<Pick<Step, 'text' | 'hit'>>({
    // A battle can be picked up right after a creature fainted.
    text: fainted(activeOf(start.player)) ? `${opening[1].name} fainted. Who goes in next?` : `The rival sent out ${opening[0].name}. Go, ${opening[1].name}!`,
  });
  const [switching, setSwitching] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<string>>(
    () => new Set(start.foe.monsters.filter((m, i) => i === start.foe.active || m.hp < m.maxHp).map((m) => m.species.id)),
  );
  const [dex, setDex] = useState<string>();

  const advance = () => {
    const [next, ...rest] = queue;
    if (!next) return;
    setBattle(next.battle);
    setStep(next);
    setQueue(rest);
  };
  const advanceRef = useRef(advance);
  advanceRef.current = advance;
  useEffect(() => {
    // The battle waits while the dex is open.
    if (!queue.length || dex) return;
    const timer = setTimeout(() => advanceRef.current(), STEP_MS);
    return () => clearTimeout(timer);
  }, [queue, dex]);

  const me = activeOf(battle.player);
  const rival = activeOf(battle.foe);
  const busy = queue.length > 0;
  useEffect(() => setSeen((old) => new Set(old).add(rival.species.id)), [rival.species.id]);
  const inBattle: InBattle = {
    mine: battle.player.monsters,
    rivals: battle.foe.monsters.filter((m) => seen.has(m.species.id)),
    hidden: battle.foe.monsters.filter((m) => !seen.has(m.species.id)).length,
    facing: { mine: me, rival },
  };
  const winner = busy ? undefined : winnerOf(battle);
  const end = winner && ending(winner);
  const mustReplace = !busy && !winner && fainted(me);

  // Buttons are switched off or swapped out as a turn goes on, which drops the keyboard's place. This puts it back:
  // on the message while a turn plays out, then on the last move used, or the first choice there is.
  const arena = useRef<HTMLDivElement>(null);
  const lastMove = useRef(0);
  useEffect(() => {
    if (!focusLost()) return;
    const choices = [...arena.current!.querySelectorAll<HTMLButtonElement>('.choices button')];
    const usual = !switching && !mustReplace && !end ? choices[lastMove.current] : undefined;
    const next = busy ? arena.current!.querySelector<HTMLButtonElement>('.log') : usual && !usual.disabled ? usual : choices.find((b) => !b.disabled);
    next?.focus({ preventScroll: true });
  });

  const act = (action: Action) => {
    if (busy || !isLegal(battle.player, action)) return;
    if (action.kind === 'move') lastMove.current = action.index;
    const steps = playTurn(battle, action);
    onTurn?.(steps.at(-1)!.battle);
    const [first, ...rest] = steps;
    setSwitching(false);
    setBattle(first.battle);
    setStep(first);
    setQueue(rest);
  };
  const sendIn = (index: number) => {
    if (!mustReplace) return act({ kind: 'switch', index });
    const next = replace(battle, 'player', index);
    onTurn?.(next);
    setBattle(next);
    setStep({ text: `Go, ${activeOf(next.player).species.name}!` });
  };

  // Holding Enter to skip ahead shouldn't also choose the next move.
  return (
    <div className="arena" ref={arena} onKeyDown={(e) => e.repeat && e.key === 'Enter' && e.preventDefault()}>
      {banner && <div className="banner">{banner}</div>}
      <div className="scene">
        <div className="noren" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <Fighter side="foe" team={battle.foe} hit={step.hit === 'foe'} onInspect={setDex} />
        <Fighter side="player" team={battle.player} hit={step.hit === 'player'} onInspect={setDex} />
      </div>
      <button className="log" onClick={advance} disabled={!busy} aria-label={busy ? 'Skip ahead' : undefined}>
        <span role="status">{end ? end.text : step.text}</span>
      </button>

      {end ? (
        <div className="choices">{end.buttons}</div>
      ) : switching || mustReplace ? (
        <div className="choices" role="group" aria-label="Choose who goes in">
          {battle.player.monsters.map((m, i) => (
            <button key={m.species.id} disabled={!isLegal(battle.player, { kind: 'switch', index: i })} onClick={() => sendIn(i)}>
              <b>{m.species.name}</b>
              <span>{fainted(m) ? 'Fainted' : i === battle.player.active ? 'In battle' : `${m.hp} of ${m.maxHp} HP`}</span>
              <Types list={m.species.types} />
            </button>
          ))}
          {!mustReplace && <button onClick={() => setSwitching(false)}>Back</button>}
        </div>
      ) : (
        <>
          <div className="choices" role="group" aria-label={`${me.species.name}’s moves`}>
            {me.species.moves.map((m, i) => {
              const move = moveAt(me, i);
              return (
                <button key={m.name} disabled={busy || !isLegal(battle.player, { kind: 'move', index: i })} onClick={() => act({ kind: 'move', index: i })}>
                  <b>{move.name}</b>
                  <span>{describe(move, rival)}</span>
                  <span>
                    {move.type && <i className={`type ${move.type}`}>{move.type}</i>}
                    {move !== STRUGGLE && ` ${me.pp[i]} left`}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="extras">
            <button disabled={busy || battle.player.monsters.filter((m) => !fainted(m)).length < 2} onClick={() => setSwitching(true)}>Switch</button>
            <button disabled={busy || !isLegal(battle.player, { kind: 'potion' })} onClick={() => act({ kind: 'potion' })}>
              {battle.player.potions ? `Green tea ×${battle.player.potions} (+${POTION_HEAL} HP)` : 'Out of green tea'}
            </button>
            <button onClick={() => setDex(rival.species.id)}>Check the dex</button>
            <button onClick={onQuit}>{quit}</button>
          </div>
        </>
      )}
      {dex && <Dex shown={dex} onShow={setDex} onClose={() => setDex(undefined)} battle={inBattle} />}
    </div>
  );
}

function describe(move: Move, target: Monster): string {
  if (move.boost) {
    const { stat, by, target: on } = move.boost;
    return `${by > 0 ? 'Raises' : 'Lowers'} ${on === 'self' ? 'your' : 'rival’s'} ${STAT_LABEL[stat]}${Math.abs(by) > 1 ? ' a lot' : ''}`;
  }
  if (move.heal) return `Recovers ${move.heal * 100}% of your HP`;
  if (!move.power && move.inflicts) {
    const { status, chance } = move.inflicts;
    return `Leaves rival ${STATUS_LABEL[status]}${chance < 100 ? `, ${chance}% of the time` : ''}`;
  }
  const x = effectiveness(move.type, target.species);
  const matchup = x === 0 ? 'no effect' : x > 1 ? 'super effective' : x < 1 ? 'not very effective' : '';
  return [`Power ${move.power}`, move.priority && 'goes first', move.inflicts && `may leave it ${STATUS_LABEL[move.inflicts.status]}`, move.drain && 'heals you', move.recoil && 'recoil', matchup].filter(Boolean).join(', ');
}

const STATUS_COLOR: Record<Status, string> = { burn: 'fire', poison: 'poison', numb: 'electric', sleep: 'ghost' };

function Fighter({ side, team, hit, onInspect }: { side: Side; team: Team; hit: boolean; onInspect: (id: string) => void }) {
  const m = activeOf(team);
  const share = m.hp / m.maxHp;
  return (
    <div className={`fighter ${side}`}>
      <div className="plate">
        <div key={`${m.species.id}-${hit ? m.hp : ''}`} className={`body${hit ? ' hit' : ''}${fainted(m) ? ' down' : ''}`}>
          <Sprite id={m.species.id} from={side === 'player' ? 'back' : 'front'} />
        </div>
      </div>
      <div className="status">
        <p><b>{m.species.name}</b> <Types list={m.species.types} />{m.status && <i className={`type ${STATUS_COLOR[m.status]}`}>{STATUS_LABEL[m.status]}</i>}</p>
        <div className="hp" role="meter" aria-label={`${m.species.name} HP`} aria-valuemin={0} aria-valuemax={m.maxHp} aria-valuenow={m.hp}>
          <i style={{ width: `${share * 100}%` }} className={share > 0.5 ? '' : share > 0.2 ? 'mid' : 'low'} />
        </div>
        <p>
          {m.hp} of {m.maxHp} HP
          <button onClick={() => onInspect(m.species.id)} aria-label={`Look up ${m.species.name}`}>Look up</button>
          <span className="left" role="img" aria-label={`${team.monsters.filter((x) => !fainted(x)).length} of ${team.monsters.length} creatures left`}>
            {team.monsters.map((x) => <i key={x.species.id} className={fainted(x) ? 'out' : ''} />)}
          </span>
        </p>
      </div>
    </div>
  );
}
