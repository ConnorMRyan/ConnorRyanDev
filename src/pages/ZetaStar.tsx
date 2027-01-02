import { useState } from 'react';
import Battle, { armies, clock, loadLoss, losses, WIN, type Game } from '../components/Battle';
import { useMotion } from '../live/useLoop';
import ProjectFrame from '../components/ProjectFrame';
import { source } from '../projects';

interface Story {
  button: string;
  title: string;
  intro: string;
  /** Which chapter to open on. */
  opening: number;
  chapters: { at: number; name: string; text: string }[];
  ending: string;
}

const WON: Story = {
  button: 'A comeback win',
  title: 'Outgunned, then unstoppable',
  intro: 'ZetaStar is a bot that plays StarCraft II entirely on its own. This is a real game it won against VeryHard, the toughest built-in AI that plays without cheating.',
  opening: 1,
  chapters: [
    { at: 0, name: 'Build-up', text: 'Both sides expand and raise an army. ZetaStar calls its units home to defend four times and doesn’t lose a single one.' },
    { at: 320, name: 'Outgunned', text: 'The AI pulls ahead. At 5:42 its army is worth 2,550, and ZetaStar’s is worth just 975.' },
    { at: 375, name: 'The attack', text: 'Reinforcements arrive in a rush. ZetaStar is still slightly behind when it gives the order to attack, and its army crosses the map.' },
    { at: 420, name: 'Breakthrough', text: 'The armies meet outside the AI’s newest base. In about 40 seconds the AI’s army drops from 2,575 to 500, and the base falls.' },
    { at: 542, name: 'No way back', text: 'ZetaStar attacks again. The AI keeps trying to rebuild, and ZetaStar takes down six of its Nexuses, the main building of every base.' },
  ],
  ending: 'ZetaStar wins. It never lost a worker or a building.',
};

const LOST_GAME: Story = {
  button: 'The loss that taught it more',
  title: 'Ahead, then overrun',
  intro: 'ZetaStar lost this game to the same VeryHard AI, this time playing Terran. It had the bigger army for three minutes and never used it well. Watching the units move shows why.',
  opening: 1,
  chapters: [
    { at: 0, name: 'Build-up', text: 'Both sides expand and raise an army. ZetaStar’s scout is killed before it can confirm where the enemy lives.' },
    { at: 379, name: 'A split army', text: 'ZetaStar sends about a dozen units to attack. They don’t know where the enemy is, so they search empty corners of the map, while every new unit waits at home.' },
    { at: 520, name: 'Ahead on paper', text: 'At 8:56 ZetaStar’s army is worth 5,850 against 4,700. But the army is still split in two, with more than half of it standing at home.' },
    { at: 560, name: 'Hit at home', text: 'The AI strikes at one of ZetaStar’s newest bases. In about a minute ZetaStar’s army drops from 5,700 to 1,700, and it loses more than 30 workers.' },
    { at: 660, name: 'Overrun', text: 'ZetaStar never rebuilds. The AI takes its bases one at a time.' },
  ],
  ending: 'ZetaStar loses. Its army was big enough, but it was never in one place.',
};

/** The bot's own messages, without its internal details. */
const messages = (game: Game) =>
  game.chat
    .filter(([, s]) => /^\[(DEFENSE|ATTACK|STRATEGY)\]|Blink|Warp Prism/.test(s))
    .map(([at, s]) => ({ at, text: s.replace(/^\[\w+\] /, '') }));

const LOST = [['army', 'Army units'], ['worker', 'Workers'], ['building', 'Buildings']] as const;

export default function ZetaStar() {
  const [motion, toggleMotion] = useMotion();
  const [playing, setPlaying] = useState(true);
  const [game, setGame] = useState(WIN);
  const [failed, setFailed] = useState(false);
  const story = game === WIN ? WON : LOST_GAME;
  const [t, setT] = useState(WON.chapters[WON.opening].at);
  const running = motion && playing && t < game.end;
  const chapter = story.chapters.filter((c) => c.at <= t).at(-1)!;
  const said = messages(game).filter((l) => l.at <= t).at(-1);
  const [bot, ai] = armies(game, t);

  const go = (at: number) => {
    setT(at);
    setPlaying(true);
  };
  const toggle = () => {
    if (t >= game.end) go(0);
    else if (!motion) {
      toggleMotion();
      setPlaying(true);
    } else setPlaying(!playing);
  };
  const choose = async (next: Story) => {
    if (next === story) return;
    try {
      setGame(next === WON ? WIN : await loadLoss());
      setFailed(false);
      go(next.chapters[next.opening].at);
    } catch {
      setFailed(true);
    }
  };

  return (
    <ProjectFrame name="ZetaStar">
      <section className="war">
        <div className="war-head">
          <h1>{story.title}</h1>
          <p>{story.intro}</p>
          <div className="picks" role="group" aria-label="Choose a game">
            {[WON, LOST_GAME].map((s) => <button key={s.button} aria-pressed={s === story} onClick={() => choose(s)}>{s.button}</button>)}
          </div>
          {failed && <p role="alert">That game didn’t load. Check your connection and try again.</p>}
        </div>
        <div className="war-view">
          <Battle game={game} t={t} playing={running} onTime={setT} chart />
          <input type="range" min={0} max={game.end} step={1} value={t} aria-label="Time in the game" aria-valuetext={clock(t)} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          <p className="war-key">
            <span><i className="bot" />ZetaStar</span>
            <span><i className="ai" />VeryHard AI</span>
            <span><i className="building" />Building</span>
            <span><i className="unit" />Army unit</span>
            <span><b aria-hidden="true">×</b>Destroyed</span>
          </p>
        </div>
        <div className="war-side">
          <p className="war-clock"><button onClick={toggle}>{t >= game.end ? 'Watch from the start' : running ? 'Pause' : 'Play'}</button> {clock(t)}</p>
          <div className="picks" role="group" aria-label="Jump to">
            {story.chapters.map((c) => <button key={c.name} aria-pressed={c === chapter} onClick={() => go(c.at)}>{c.name}</button>)}
          </div>
          <p className="war-story">{t >= game.end ? story.ending : chapter.text}</p>
          <p className="war-said">{said && <>ZetaStar at {clock(said.at)}: “{said.text}”</>}</p>
          <table>
            <thead><tr><td /><th scope="col">ZetaStar</th><th scope="col">AI</th></tr></thead>
            <tbody>
              <tr><th scope="row">Army value</th><td>{bot.toLocaleString('en')}</td><td>{ai.toLocaleString('en')}</td></tr>
              {LOST.map(([kind, name]) => (
                <tr key={kind}><th scope="row">{name} lost</th><td>{losses(game, t, 1, kind)}</td><td>{losses(game, t, 2, kind)}</td></tr>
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
        <h3>What the loss changed</h3>
        <p>
          Following every unit through that game turned up habits that the score alone had hidden. ZetaStar’s newest version
          changes each of them:
        </p>
        <ul>
          <li>It rules out empty corners while scouting, so it can work out where the enemy lives and attack there first.</li>
          <li>It waits until its army is large enough, and sends new units after an attack in groups.</li>
          <li>It answers a small raid with a few units, and calls everyone home only for a serious attack.</li>
          <li>It builds a pylon at every base, so it can defend each one with a shield battery.</li>
        </ul>
        <p>
          The next step is a benchmark that plays 30 games with the old version and 30 with the new one from the same starting
          conditions, to measure what the changes are worth. It’s part of <a href={source('ZetaStar')}>the source</a>.
        </p>
        <h3>About these replays</h3>
        <p>
          Everything on the map comes from each game’s own replay file, including ZetaStar’s messages. A replay doesn’t store
          where every unit is at every moment. ZetaStar’s units are worked out by following each order it gave them, then corrected
          wherever the file recorded a position. The AI’s orders aren’t stored, so its units wait where they were last seen and
          then walk to the next place. Army value is the minerals and gas spent on units alive at the time. Both games come from a
          three-game test run in which ZetaStar beat VeryHard twice.
        </p>
      </section>
    </ProjectFrame>
  );
}
