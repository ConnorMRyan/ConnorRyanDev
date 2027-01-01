import { GITHUB } from '../../components/Layout';
import Note from './Note';

const CODE = `${GITHUB}/Epsilon_Systems/blob/afbd2e1a03b8aad74c089053786d79858804a4d5`;

/** Measured with Redis, a Celery worker and the Django API running on one machine, 2027-01-01. */
const ROWS = [
  ['The worker is killed mid-job', '“Running” forever, and never retried', 'Back in the queue after 32 seconds, finished after 68'],
  ['Two jobs run, one after the other', 'The second map replaces the first', 'Each job keeps its own map'],
  ['Redis is down when a job arrives', 'A 19-second wait, then a server error', 'A clear “try again soon” in 5 milliseconds'],
  ['A request asks for an unknown algorithm', 'Quietly runs a different one', 'Refused, naming the field that’s wrong'],
];

function Breakages() {
  return (
    <figure>
      <table className="sides">
        <thead>
          <tr><th scope="col">What goes wrong</th><th scope="col">Before</th><th scope="col">Now</th></tr>
        </thead>
        <tbody>
          {ROWS.map(([name, before, after]) => (
            <tr key={name}><th scope="row">{name}</th><td>{before}</td><td>{after}</td></tr>
          ))}
        </tbody>
      </table>
      <figcaption>Each one was caused on purpose and timed with a real Redis server, worker and API on one machine. Of the 68 seconds, about half is the job itself running again.</figcaption>
    </figure>
  );
}

export default function LostJobs() {
  return (
    <Note
      path="/notes/lost-jobs/"
      lead="Kill a worker halfway through a simulation, and the job said “Running” for good. Nothing was running it, and nothing would ever notice."
      figure={<Breakages />}
    >
      <h2>Work that takes too long to wait for</h2>
      <p>
        <a href="/redistricting/">Epsilon</a>, my redistricting simulator, takes about half a minute to draw a map, which is too
        long to hold a web request open. So the Django API saves the job in its database, puts a message on a Redis queue and
        answers in under a tenth of a second. A separate program, a Celery worker, picks up the message and does the work.
      </p>
      <p>That’s a common design, and it works well until something stops halfway.</p>

      <h2>The job that nobody had</h2>
      <p>
        By default, Celery removes a message from the queue just before it starts the work. If the worker dies after that, the
        message is gone. The database still says “Running”, because the only program that would have changed it is dead.
      </p>
      <p>
        Celery can keep the message until the work is done, but that alone isn’t enough here. With Redis, an unfinished
        message only comes back after a fixed wait, an hour by default. Set that wait too short, and a slow job gets handed to a
        second worker while the first is still busy with it.
      </p>

      <h2>Let the database keep the truth</h2>
      <p>
        The fix gives each half one responsibility. The database row is the record of the job. The queue message carries
        nothing but the job’s ID, and all it means is “go and look at this row”.
      </p>
      <p>A worker has to claim the row before it starts:</p>
      <pre tabIndex={0} role="region" aria-label="Claiming a job"><code>{`taken = SimulationHistory.objects.filter(
    pk=sim_id, status='Pending'
).update(
    status='Running',
    attempts=F('attempts') + 1,
    heartbeat_at=timezone.now(),
    ...
)`}</code></pre>
      <p>
        The check and the change are a single database update, so if two workers get the same message, only one of them finds a
        row to claim. The other does nothing. That makes an extra message harmless, and sending another one is always safe.
      </p>

      <h2>Notice the silence</h2>
      <p>
        While it works, the worker updates the row’s heartbeat every 5 seconds. Every 10 seconds, each worker also looks for
        running jobs that have been silent for 30, and puts them back in the queue. In the test, the killed job was waiting again
        after 32 seconds, and its second attempt finished.
      </p>
      <p>Two rules keep that from causing new trouble:</p>
      <ul>
        <li><b>Three attempts at most.</b> If a job crashes every worker that touches it, it’s marked as failed, with the reason, instead of going around forever.</li>
        <li><b>Late results don’t count.</b> A worker that only seemed dead can’t overwrite the newer attempt, because its result is saved only if it still holds the job.</li>
      </ul>

      <h2>What else turned up</h2>
      <p>
        Breaking things on purpose showed more than the lost job. Every simulation wrote its map to the same file, so opening an
        old result showed the newest map. With Redis down, the API kept retrying for 19 seconds while the user waited, and left
        behind a job that would never run.
      </p>

      <h2>What this doesn’t cover</h2>
      <p>
        A recovered job starts again from the beginning, because progress inside a simulation isn’t saved. The live test used one
        worker on one machine. Tests cover repeated messages and late results, but it hasn’t been run with a fleet of workers
        under load. Recovery also needs at least one worker to be up, since the workers do the checking.
      </p>

      <h2>What I’d do next time</h2>
      <ul>
        <li>Decide where the truth lives before adding a queue, and keep the messages small.</li>
        <li>For every status that means “in progress”, ask who changes it if the worker disappears.</li>
        <li>Kill the worker by hand before calling a job system finished.</li>
      </ul>
      <p>
        See <a href={`${GITHUB}/Epsilon_Systems/pull/3`}>the full change</a>, <a href={`${CODE}/simulations/jobs.py`}>the recovery code</a>{' '}
        and <a href={`${CODE}/simulations/tests.py`}>its tests</a> on GitHub.
      </p>
    </Note>
  );
}
