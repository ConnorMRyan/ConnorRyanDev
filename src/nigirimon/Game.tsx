import { useEffect, useRef, useState } from 'react';
import {
  activeOf, chooseAction, chooseReplacement, createTeam, defeated, effectiveness, fainted, isLegal, moveAt, other,
  POTION_HEAL, replace, resolveTurn, STRUGGLE, TEAM_SIZE, TYPES,
  type Action, type Battle, type Monster, type Move, type Side, type Species, type Step, type Team,
} from './engine.ts';
import { ROSTER } from './roster.ts';
import Dex, { MiniStats, STAT_LABEL, Types, type InBattle } from './Dex';
import Sprite from './Sprite';

const STEP_MS = 950;

const shuffled = <T,>(list: readonly T[]): T[] =>
  list.map((item) => ({ item, key: Math.random() })).sort((a, b) => a.key - b.key).map(({ item }) => item);

export default function Game() {
  const [picked, setPicked] = useState<Species[]>([]);
  const [teams, setTeams] = useState<{ player: Species[]; foe: Species[]; round: number }>();
  const top = useRef<HTMLDivElement>(null);

  const start = () => {
    const rivals = shuffled(ROSTER.filter((s) => !picked.includes(s))).slice(0, TEAM_SIZE);
    setTeams((t) => ({ player: picked, foe: rivals, round: (t?.round ?? 0) + 1 }));
  };
  const shown = teams?.round;
  useEffect(() => {
    if (shown) top.current?.scrollIntoView({ block: 'start' });
  }, [shown]);

  return (
    <div className="game" ref={top}>
      {teams ? (
        <Arena key={teams.round} player={teams.player} foe={teams.foe} onRematch={start} onNewTeam={() => setTeams(undefined)} />
      ) : (
        <Picker picked={picked} setPicked={setPicked} onStart={start} />
      )}
    </div>
  );
}

function Picker({ picked, setPicked, onStart }: { picked: Species[]; setPicked: (s: Species[]) => void; onStart: () => void }) {
  const toggle = (s: Species) => {
    if (picked.includes(s)) setPicked(picked.filter((p) => p !== s));
    else if (picked.length < TEAM_SIZE) setPicked([...picked, s]);
  };
  const left = TEAM_SIZE - picked.length;
  const [dex, setDex] = useState<string>();
  // Types the whole team struggles with: somebody is weak to them and nobody resists.
  const exposed = picked.length === TEAM_SIZE
    ? TYPES.filter((t) => ROSTER.some((s) => s.moves.some((m) => m.power && m.type === t))
        && picked.some((s) => effectiveness(t, s) > 1) && picked.every((s) => effectiveness(t, s) >= 1))
    : [];
  return (
    <>
      <ul className="roster" aria-label="Creatures">
        {ROSTER.map((s) => {
          const on = picked.includes(s);
          return (
            <li key={s.id}>
              <button aria-pressed={on} disabled={!on && left === 0} onClick={() => toggle(s)}>
                <Sprite id={s.id} />
                <b>{s.name}</b>
                <span>{s.topping}</span>
                <Types list={s.types} />
                <MiniStats species={s} />
              </button>
              <button className="peek" aria-label={`${s.name}’s moves and matchups`} onClick={() => setDex(s.id)}>Moves and matchups</button>
            </li>
          );
        })}
      </ul>
      <div className="tray">
        <div className="plan" aria-live="polite">
          <p>{left === TEAM_SIZE ? 'Pick three creatures. Your first pick starts the battle.' : (
            <><b>{picked.map((s) => s.name).join(', ')}</b>{left > 0 && `. Pick ${left} more.`}</>
          )}</p>
          {exposed.length > 0 && <p>Nobody on your team resists <Types list={exposed} /></p>}
        </div>
        <div>
          <button onClick={() => setDex(picked.at(-1)?.id ?? ROSTER[0].id)}>Open the dex</button>
          <button onClick={() => setPicked(shuffled(ROSTER).slice(0, TEAM_SIZE))}>Pick for me</button>
          <button className="go" disabled={left > 0} onClick={onStart}>Start battle</button>
        </div>
      </div>
      {dex && <Dex shown={dex} onShow={setDex} onClose={() => setDex(undefined)} />}
    </>
  );
}

interface ArenaProps { player: Species[]; foe: Species[]; onRematch: () => void; onNewTeam: () => void }

function Arena({ player, foe, onRematch, onNewTeam }: ArenaProps) {
  const [battle, setBattle] = useState<Battle>(() => ({ player: createTeam(player), foe: createTeam(foe) }));
  const [queue, setQueue] = useState<Step[]>([]);
  const [step, setStep] = useState<Pick<Step, 'text' | 'hit'>>({ text: `The rival sent out ${foe[0].name}. Go, ${player[0].name}!` });
  const [switching, setSwitching] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set([foe[0].id]));
  const [dex, setDex] = useState<string>();

  const advance = () => {
    const [next, ...rest] = queue;
    if (!next) return;
    const after = next.battle;
    const more = [...rest];
    // Once a turn has played out, the rival replaces a fainted creature.
    if (!rest.length && fainted(activeOf(after.foe)) && !defeated(after.foe) && !defeated(after.player)) {
      const sent = replace(after, 'foe', chooseReplacement(after.foe, activeOf(after.player)));
      more.push({ text: `The rival sent out ${activeOf(sent.foe).species.name}.`, battle: sent });
    }
    setBattle(after);
    setStep(next);
    setQueue(more);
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
  const winner: Side | undefined = busy ? undefined : (['player', 'foe'] as Side[]).find((s) => defeated(battle[other(s)]));
  const mustReplace = !busy && !winner && fainted(me);

  const act = (action: Action) => {
    if (busy || !isLegal(battle.player, action)) return;
    const [first, ...rest] = resolveTurn(battle, { player: action, foe: chooseAction(battle, 'foe') });
    setSwitching(false);
    setBattle(first.battle);
    setStep(first);
    setQueue(rest);
  };
  const sendIn = (index: number) => {
    if (!mustReplace) return act({ kind: 'switch', index });
    const next = replace(battle, 'player', index);
    setBattle(next);
    setStep({ text: `Go, ${activeOf(next.player).species.name}!` });
  };

  return (
    <div className="arena">
      <div className="scene">
        <div className="noren" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <Fighter side="foe" team={battle.foe} hit={step.hit === 'foe'} onInspect={setDex} />
        <Fighter side="player" team={battle.player} hit={step.hit === 'player'} onInspect={setDex} />
      </div>
      <button className="log" onClick={advance} disabled={!busy} aria-label={busy ? 'Skip ahead' : undefined}>
        <span role="status">{winner ? (winner === 'player' ? 'You won! Compliments to the chef.' : 'Your whole team has fainted. The rival wins.') : step.text}</span>
      </button>

      {winner ? (
        <div className="choices">
          <button className="go" onClick={onRematch}>New rival, same team</button>
          <button onClick={onNewTeam}>Pick a new team</button>
        </div>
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
              {battle.player.potions ? `Green tea (+${POTION_HEAL} HP)` : 'Out of green tea'}
            </button>
            <button onClick={() => setDex(rival.species.id)}>Check the dex</button>
            <button onClick={onNewTeam}>Give up</button>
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
  const x = effectiveness(move.type, target.species);
  const matchup = x === 0 ? 'no effect' : x > 1 ? 'super effective' : x < 1 ? 'not very effective' : '';
  return [`Power ${move.power}`, move.priority && 'goes first', move.burns && 'burns', matchup].filter(Boolean).join(', ');
}

function Fighter({ side, team, hit, onInspect }: { side: Side; team: Team; hit: boolean; onInspect: (id: string) => void }) {
  const m = activeOf(team);
  const share = m.hp / m.maxHp;
  return (
    <div className={`fighter ${side}`}>
      <div className="plate">
        <div key={`${m.species.id}-${hit ? m.hp : ''}`} className={`body${hit ? ' hit' : ''}${fainted(m) ? ' down' : ''}`}>
          <Sprite id={m.species.id} />
        </div>
      </div>
      <div className="status">
        <p><b>{m.species.name}</b> <Types list={m.species.types} />{m.burned && <i className="type fire">burned</i>}</p>
        <div className="hp" role="meter" aria-label={`${m.species.name} HP`} aria-valuemin={0} aria-valuemax={m.maxHp} aria-valuenow={m.hp}>
          <i style={{ width: `${share * 100}%` }} className={share > 0.5 ? '' : share > 0.2 ? 'mid' : 'low'} />
        </div>
        <p>
          {m.hp} of {m.maxHp} HP
          <button onClick={() => onInspect(m.species.id)} aria-label={`Look up ${m.species.name}`}>Look up</button>
          <span className="left" role="img" aria-label={`${team.monsters.filter((x) => !fainted(x)).length} of ${TEAM_SIZE} creatures left`}>
            {team.monsters.map((x) => <i key={x.species.id} className={fainted(x) ? 'out' : ''} />)}
          </span>
        </p>
      </div>
    </div>
  );
}
