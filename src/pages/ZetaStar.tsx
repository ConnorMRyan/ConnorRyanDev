import { useState } from 'react';
import Battle, { armies, clock, END, losses } from '../components/Battle';
import { GITHUB } from '../components/Layout';
import data from '../data/zetastar.json';
import { useMotion } from '../live/useLoop';

const CHAPTERS = [
  { at: 0, name: 'Build-up', text: 'Both sides expand and raise an army. ZetaStar calls its units home to defend four times and doesn’t lose a single one.' },
  { at: 320, name: 'Outgunned', text: 'The AI pulls ahead. At 5:42 its army is worth 2,550, and ZetaStar’s is worth just 975.' },
  { at: 375, name: 'The attack', text: 'Reinforcements arrive in a rush. ZetaStar is still slightly behind when it gives the order to attack, and its army crosses the map.' },
  { at: 420, name: 'Breakthrough', text: 'The armies meet outside the AI’s newest base. In about 40 seconds the AI’s army drops from 2,575 to 500, and the base falls.' },
  { at: 542, name: 'No way back', text: 'ZetaStar attacks again. The AI keeps trying to rebuild, and ZetaStar takes down six of its Nexuses, the main building of every base.' },
];

/** The bot's own messages, without its internal details. */
const lines = data.chat
  .filter(([, s]) => /^\[(DEFENSE|ATTACK|STRATEGY)\]|Blink|Warp Prism/.test(s as string))
  .map(([at, s]) => ({ at: at as number, text: (s as string).replace(/^\[\w+\] /, '') }));

const LOST = [['army', 'Army units'], ['worker', 'Workers'], ['building', 'Buildings']] as const;

export default function ZetaStar() {
  const [motion] = useMotion();
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(CHAPTERS[1].at);
  const running = motion && playing && t < END;
  const chapter = CHAPTERS.filter((c) => c.at <= t).at(-1)!;
  const said = lines.filter((l) => l.at <= t).at(-1);
  const [bot, ai] = armies(t);

  const [, toggleMotion] = useMotion();
  const go = (at: number) => {
    setT(at);
    setPlaying(true);
  };
  const toggle = () => {
    if (t >= END) go(0);
    else if (!motion) {
      toggleMotion();
      setPlaying(true);
    } else setPlaying(!playing);
  };

  return (
    <>
      <section className="war">
        <div className="war-head">
          <h1>Outgunned, then unstoppable</h1>
          <p>
            ZetaStar is a bot that plays StarCraft II entirely on its own. This is a real game it won against VeryHard, the
            toughest built-in AI that plays without cheating.
          </p>
        </div>
        <div className="war-view">
          <Battle t={t} playing={running} onTime={setT} chart />
          <input type="range" min={0} max={END} step={1} value={t} aria-label="Time in the game" aria-valuetext={clock(t)} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          <p className="war-key">
            <span><i className="bot" />ZetaStar</span>
            <span><i className="ai" />VeryHard AI</span>
            <span><i className="order" />ZetaStar’s orders</span>
            <span><b aria-hidden="true">×</b>Destroyed</span>
          </p>
        </div>
        <div className="war-side">
          <p className="war-clock"><button onClick={toggle}>{t >= END ? 'Watch from the start' : running ? 'Pause' : 'Play'}</button> {clock(t)}</p>
          <div className="choices" role="group" aria-label="Jump to">
            {CHAPTERS.map((c) => <button key={c.name} aria-pressed={c === chapter} onClick={() => go(c.at)}>{c.name}</button>)}
          </div>
          <p className="war-story">{t >= END ? 'ZetaStar wins. It never lost a worker or a building.' : chapter.text}</p>
          <p className="war-said">{said && <>ZetaStar at {clock(said.at)}: “{said.text}”</>}</p>
          <table>
            <thead><tr><td /><th scope="col">ZetaStar</th><th scope="col">AI</th></tr></thead>
            <tbody>
              <tr><th scope="row">Army value</th><td>{bot.toLocaleString('en')}</td><td>{ai.toLocaleString('en')}</td></tr>
              {LOST.map(([kind, name]) => (
                <tr key={kind}><th scope="row">{name} lost</th><td>{losses(t, 1, kind)}</td><td>{losses(t, 2, kind)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="prose">
        <h2>How it plays</h2>
        <p>
          A StarCraft II player has to run an economy, build bases, scout and fight, all at once. ZetaStar splits that work
          between managers that each handle one job.
        </p>
        <dl>
          <dt>Strategy</dt>
          <dd>It sends out a scout and picks from four game plans based on what it finds, such as an early rush or a greedy expansion. It can switch in the middle of a game.</dd>
          <dt>Economy and production</dt>
          <dd>These managers decide when to expand, which workers go where, and which units to build against the enemy’s army.</dd>
          <dt>Army</dt>
          <dd>One director decides when to attack, when to fall back and when to rush home to defend.</dd>
        </dl>
        <h3>About this replay</h3>
        <p>
          Everything on the map comes from the game’s own replay file, including ZetaStar’s messages. Replays don’t store the path of every unit, so the white
          dots show where ZetaStar’s orders were aimed. Army value is the minerals and gas spent on units alive at the time. The game comes from a
          three-game test run in which ZetaStar beat VeryHard twice.
        </p>
        <p><a href={`${GITHUB}/ZetaStar`}>See ZetaStar on GitHub</a></p>
      </section>
    </>
  );
}
