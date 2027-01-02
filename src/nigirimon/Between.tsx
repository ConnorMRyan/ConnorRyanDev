import { useContext, useState } from 'react';
import { CastContext } from './cast.ts';
import { random } from './engine.ts';
import {
  CHEFS, CONDIMENTS, COURSES, describeReward, leadWith, speciesOf, takeReward, tally,
  type Condiment, type Run,
} from './run.ts';
import Sprite from './Sprite';

const list = (condiments: readonly Condiment[]) =>
  tally(condiments).map(({ id, n }) => `${CONDIMENTS[id].name} (${CONDIMENTS[id].label(n)})`).join(', ');

/** What each side's condiments do. */
export function Condiments({ yours, rivals = [] }: { yours: readonly Condiment[]; rivals?: readonly Condiment[] }) {
  return (
    <>
      {yours.length > 0 && <p className="condiments">You have: {list(yours)}</p>}
      {rivals.length > 0 && <p className="condiments">Rival has: {list(rivals)}</p>}
    </>
  );
}

interface Props { run: Run; onChange: (run: Run) => void; onStart: () => void; onLeave: () => void }

/** The break between two courses: take a reward, then choose who goes first. */
export function Between({ run, onChange, onStart, onLeave }: Props) {
  const cast = useContext(CastContext);
  const [taken, setTaken] = useState<string>();
  const chef = CHEFS[run.course];
  return (
    <div className="arena between">
      <div>
        <h3>Course {run.course} cleared</h3>
        <p>Everyone has rested and recovered some health. Next is course {run.course + 1} of {COURSES}, <b>{chef.name}</b>. {chef.hint}</p>
      </div>
      <ol className="courses" aria-hidden="true">
        {CHEFS.map((c, i) => <li key={c.name} className={i < run.course ? 'done' : i === run.course ? 'next' : ''} />)}
      </ol>

      {run.offers.length > 0 ? (
        <div role="group" aria-labelledby="reward">
          <h3 id="reward">Take one reward</h3>
          <div className="choices">
            {run.offers.map((offer) => {
              const { name, text } = describeReward(cast, run, offer);
              return (
                <button
                  key={name}
                  className={offer.kind === 'invite' ? 'member' : ''}
                  onClick={() => {
                    setTaken(name);
                    onChange(takeReward(cast, run, offer, random));
                  }}
                >
                  {offer.kind === 'invite' && <Sprite id={offer.id} />}
                  <span className="label"><b>{name}</b><span>{text}</span></span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div role="group" aria-labelledby="lead">
            <h3 id="lead">Who goes first?</h3>
            {taken && <p role="status">You took: {taken}.</p>}
            <Condiments yours={run.condiments} />
            <div className="choices">
              {run.team.map(({ id, health }, i) => (
                <button key={id} className="member" aria-pressed={i === 0} onClick={() => onChange(leadWith(run, id))}>
                  <Sprite id={id} />
                  <span className="label"><b>{speciesOf(cast, id).name}</b><span>{Math.round(health * 100)}% health{i === 0 && ', goes first'}</span></span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="choices">
        <button className="go" disabled={run.offers.length > 0} onClick={onStart}>Start course {run.course + 1}</button>
        <button onClick={onLeave}>Leave and finish later</button>
      </div>
    </div>
  );
}
