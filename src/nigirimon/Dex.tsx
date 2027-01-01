import { useEffect, useRef } from 'react';
import {
  createMonster, effectiveness, fainted, isSpecial, stat, TYPES,
  type Monster, type Move, type Species, type Stat, type Type,
} from './engine.ts';
import { ROSTER } from './roster.ts';
import Sprite from './Sprite';

export const STAT_LABEL: Record<Stat, string> = { atk: 'attack', def: 'defense', spc: 'special', spd: 'speed' };

const FULL = new Map(ROSTER.map((s) => [s.id, createMonster(s)]));
const ROWS = [
  { key: 'hp', label: 'HP', read: (m: Monster) => m.maxHp },
  { key: 'atk', label: 'Attack', read: (m: Monster) => m.stats.atk },
  { key: 'def', label: 'Defense', read: (m: Monster) => m.stats.def },
  { key: 'spc', label: 'Special', read: (m: Monster) => m.stats.spc },
  { key: 'spd', label: 'Speed', read: (m: Monster) => m.stats.spd },
] as const;
const everyone = [...FULL.values()];
const RANGE = Object.fromEntries(
  ROWS.map(({ key, read }) => [key, { most: Math.max(...everyone.map(read)), mean: everyone.reduce((n, m) => n + read(m), 0) / everyone.length }]),
);

export const Types = ({ list }: { list: readonly Type[] }) => (
  <span className="types">{list.map((t) => <i key={t} className={`type ${t}`}>{t}</i>)}</span>
);

/** Five little bars for a pick card. */
export function MiniStats({ species }: { species: Species }) {
  const m = FULL.get(species.id)!;
  return (
    <span className="mini">
      {ROWS.map(({ key, label, read }) => (
        <span key={key}>
          <span>{label}</span>
          <i><i style={{ width: `${(read(m) / RANGE[key].most) * 100}%` }} /></i>
        </span>
      ))}
    </span>
  );
}

const SIDES = ROWS.length;
const corner = (i: number, r: number) => {
  const a = (i / SIDES) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
const ring = (radius: (i: number) => number) => ROWS.map((_, i) => corner(i, radius(i)).map((n) => n.toFixed(1)).join()).join(' ');

/** Stats as a pentagon, over the outline of the average creature. Each corner is the best in the game. */
function Radar({ monster }: { monster: Monster }) {
  return (
    <svg className="radar" viewBox="-160 -98 320 196" role="img" aria-label={ROWS.map((r) => `${r.label} ${r.read(monster)}`).join(', ')}>
      {[1, 0.66, 0.33].map((k) => <polygon key={k} points={ring(() => 70 * k)} fill="none" stroke="var(--line)" />)}
      <polygon points={ring((i) => (70 * ROWS[i].read(monster)) / RANGE[ROWS[i].key].most)} fill="var(--mark)" fillOpacity="0.8" stroke="var(--blue)" strokeWidth="2" strokeLinejoin="round" />
      <polygon points={ring((i) => (70 * RANGE[ROWS[i].key].mean) / RANGE[ROWS[i].key].most)} fill="none" stroke="var(--text)" strokeWidth="2" strokeDasharray="4 4" />
      {ROWS.map(({ key, label, read }, i) => {
        const [x, y] = corner(i, 80);
        return (
          <text key={key} x={x} y={y + (i === 0 ? -6 : y > 30 ? 12 : 0)} textAnchor={Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end'}>
            {label} <tspan fontWeight="750">{read(monster)}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

const times = (x: number) => (x === 0.5 ? '½×' : x === 0.25 ? '¼×' : `${x}×`);

/** What a move does, in a few words. */
export function effect(move: Move): string {
  if (move.boost) {
    const { stat: name, by, target } = move.boost;
    return `${by > 0 ? 'Raises' : 'Lowers'} ${target === 'self' ? 'its own' : 'the foe’s'} ${STAT_LABEL[name]}${Math.abs(by) > 1 ? ' a lot' : ''}`;
  }
  return [
    isSpecial(move) ? 'Uses special' : 'Uses attack',
    move.priority && 'goes first',
    move.burns && 'can burn',
    (move.accuracy ?? 100) < 100 && `hits ${move.accuracy}%`,
  ].filter(Boolean).join(', ');
}

/** Creatures in the current battle. The rival's appear once they have been sent out. */
export interface InBattle {
  mine: readonly Monster[];
  rivals: readonly Monster[];
  hidden: number;
  /** Who each side has in right now. */
  facing: { mine: Monster; rival: Monster };
}

interface Props {
  shown: string;
  onShow: (id: string) => void;
  onClose: () => void;
  battle?: InBattle;
}

export default function Dex({ shown, onShow, onClose, battle }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  useEffect(() => {
    detail.current!.scrollTop = 0;
  }, [shown]);

  const species = ROSTER.find((s) => s.id === shown)!;
  const rival = battle?.rivals.find((m) => m.species.id === shown);
  const live = rival ?? battle?.mine.find((m) => m.species.id === shown);
  const opponent = battle && (rival ? battle.facing.mine : battle.facing.rival);
  const against = (factor: (x: number) => boolean) => TYPES.filter((t) => factor(effectiveness(t, species)));
  const weak = against((x) => x > 1);
  const resists = against((x) => x < 1 && x > 0);
  const immune = against((x) => x === 0);
  const changes = live ? (Object.keys(STAT_LABEL) as Stat[]).filter((k) => stat(live, k) !== live.stats[k]) : [];

  const item = (s: Species, out = false) => (
    <li key={s.id}>
      <button aria-pressed={s.id === shown} onClick={() => onShow(s.id)}>
        <Sprite id={s.id} />
        <span>{s.name}{out && <small> fainted</small>}</span>
      </button>
    </li>
  );
  const playing = new Set([...(battle?.mine ?? []), ...(battle?.rivals ?? [])].map((m) => m.species.id));

  return (
    <dialog
      ref={dialog}
      className="dex"
      aria-label="Sushi dex"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current!.close()}
    >
      <div className="dex-bar">
        <h2>Sushi dex</h2>
        <button onClick={() => dialog.current!.close()}>Close</button>
      </div>
      <div className="dex-body">
        <nav aria-label="Creatures">
          {battle && (
            <>
              <h3>Rival</h3>
              <ul>{battle.rivals.map((m) => item(m.species, fainted(m)))}</ul>
              {battle.hidden > 0 && <p>{battle.hidden} not seen yet</p>}
              <h3>Your team</h3>
              <ul>{battle.mine.map((m) => item(m.species, fainted(m)))}</ul>
              <h3>Everyone else</h3>
            </>
          )}
          <ul>{ROSTER.filter((s) => !playing.has(s.id)).map((s) => item(s))}</ul>
        </nav>

        <div className="dex-page" ref={detail} tabIndex={0} role="region" aria-label={species.name}>
          <header>
            <Sprite id={shown} />
            <div>
              <h3>{species.name}</h3>
              <p>{species.topping}</p>
              <Types list={species.types} />
            </div>
          </header>

          {live && (
            <p className="now">
              <b>{rival ? 'Rival’s' : 'Yours'}:</b>{' '}
              {fainted(live) ? 'fainted' : `${live.hp} of ${live.maxHp} HP`}
              {live.burned && ', burned'}
              {changes.map((k) => `, ${STAT_LABEL[k]} now ${stat(live, k)}`)}
            </p>
          )}

          <Radar monster={FULL.get(shown)!} />
          <p className="key">The dashed line is the average creature.</p>

          <h4>Moves{opponent && ` against ${opponent.species.name}`}</h4>
          <ul className="moves">
            {species.moves.map((m, i) => {
              const x = opponent && m.power ? effectiveness(m.type, opponent.species) : 1;
              return (
                <li key={m.name}>
                  <b>{m.name}</b>
                  <span className="power">{m.power ? `Power ${m.power}` : 'Status'}</span>
                  <small>{effect(m)}</small>
                  <span className="tags">
                    {x !== 1 && <em className={x > 1 ? 'good' : ''}>{times(x)}</em>}
                    {m.power && m.type && <i className={`type ${m.type}`}>{m.type}</i>}
                    <small>{live ? `${live.pp[i]} of ${m.pp}` : m.pp} uses</small>
                  </span>
                </li>
              );
            })}
          </ul>

          <h4>Taking hits</h4>
          <dl className="taking">
            {weak.length > 0 && <div><dt>Hurt most by</dt><dd><Types list={weak} /></dd></div>}
            {resists.length > 0 && <div><dt>Resists</dt><dd><Types list={resists} /></dd></div>}
            {immune.length > 0 && <div><dt>Immune to</dt><dd><Types list={immune} /></dd></div>}
          </dl>
        </div>
      </div>
    </dialog>
  );
}
