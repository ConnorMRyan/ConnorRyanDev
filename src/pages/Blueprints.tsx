import { useState } from 'react';
import Plan, { feet, LAYERS, type Layer, type Point } from '../components/Plan';
import data from '../data/blueprint.json';
import ProjectFrame from '../components/ProjectFrame';

/** Corners on the sample sheet, in PDF points. */
const MEASURES: { name: string; points: [Point, Point] }[] = [
  { name: 'Whole cabin', points: [{ x: 130, y: 120 }, { x: 850, y: 120 }] },
  { name: 'Front door', points: [{ x: 400, y: 588 }, { x: 454, y: 588 }] },
  { name: 'Corner to corner', points: [{ x: 130, y: 120 }, { x: 850, y: 588 }] },
];

const share = (r: { changed: number; same: number }) => Math.round((r.changed / (r.changed + r.same)) * 100);

const VIEWS = [
  { id: 'rev-a', name: 'Revision A', text: 'The original plan.', alt: 'The original cabin floor plan' },
  { id: 'rev-b', name: 'Revision B', text: 'The new version. It arrived as an image, slightly rotated and shifted on the page, as scans often are.', alt: 'The revised floor plan, slightly tilted' },
  { id: 'stacked', name: 'Simply overlaid', text: `Laid straight on top of each other, the sheets barely match: ${share(data.stacked)}% of the ink looks changed.`, alt: 'Both plans overlaid, with almost every line doubled in red and green' },
  { id: 'lined-up', name: 'Lined up by BluePrints', text: `The engine works out the tilt and shift, undoes them, and the real changes jump out. Only ${share(data.linedUp)}% of the ink differs now. Red was removed and green was added.`, alt: 'The lined-up comparison. The bedroom wall and its doors have moved, a kitchen island and a window are new, and another window is wider.' },
];

const SAMPLES = 'https://github.com/ConnorMRyan/BluePrints/blob/main/examples';

const REAL = [
  { id: 'downtowner-april', name: 'April 2017', text: 'The floor plans sent in for an early start on the foundations.', alt: 'Floor plans of both storeys of a vacation rental, in April' },
  { id: 'downtowner-may', name: 'May 2017', text: 'The same sheet three weeks later, issued for the building permit.', alt: 'The same floor plans, in May' },
  { id: 'downtowner-changes', name: 'What changed', text: `BluePrints found ${data.real.changes} changes across the whole sheet, large and small. Red was removed and green was added. The grid on the first floor is its floorboards, which turned to run the other way.`, alt: 'The comparison. New steps appear outside, the stairwell and some paving lose their fill, and door labels are added.' },
];

/** Buttons that switch between pictures of a sheet. */
function Views({ views, label, width, height }: { views: typeof VIEWS; label: string; width: number; height: number }) {
  const [view, setView] = useState(views[views.length - 1]);
  return (
    <>
      <div className="picks" role="group" aria-label={label}>
        {views.map((v) => <button key={v.id} aria-pressed={v === view} onClick={() => setView(v)}>{v.name}</button>)}
      </div>
      <figure>
        <img src={`/blueprints/${view.id}.webp`} width={width} height={height} alt={view.alt} />
        <figcaption aria-live="polite">{view.text}</figcaption>
      </figure>
    </>
  );
}

export default function Blueprints() {
  const [hidden, setHidden] = useState<ReadonlySet<Layer>>(new Set());
  const [points, setPoints] = useState<Point[]>([]);
  const [round, setRound] = useState(0);

  const toggle = (layer: Layer) => {
    const next = new Set(hidden);
    if (!next.delete(layer)) next.add(layer);
    setHidden(next);
  };

  return (
    <ProjectFrame name="BluePrints">
      <section className="drafting">
        <div className="drafting-head">
          <h1>A PDF you can measure</h1>
          <p>
            BluePrints reads a blueprint as geometry instead of a picture. It pulled {data.total} line segments out of this sample PDF,
            sorted them by layer and read the scale bar. Press any two corners to measure between them.
          </p>
        </div>
        <Plan hidden={hidden} points={points} round={round} onPick={(p) => setPoints(points.length === 1 ? [points[0], p] : [p])} />
        <div className="drafting-side">
          <p className="measured" aria-live="polite">{points.length === 2 ? feet(points[0], points[1]) : points.length ? 'Now press a second corner' : 'Press a corner to start'}</p>
          <div className="picks" role="group" aria-label="Measure">
            {MEASURES.map((m) => <button key={m.name} onClick={() => setPoints(m.points)}>{m.name}</button>)}
          </div>
          <fieldset>
            <legend>Layers</legend>
            {LAYERS.map((layer) => (
              <label key={layer}>
                <input type="checkbox" checked={!hidden.has(layer)} onChange={() => toggle(layer)} />
                {layer}
              </label>
            ))}
          </fieldset>
          <button onClick={() => { setPoints([]); setRound(round + 1); }}>Draw it again</button>
          <p className="downloads">
            Take the result with you: <a href="/blueprints/cabin.dxf" download>DXF for CAD</a>,{' '}
            <a href="/blueprints/cabin.geojson" download>GeoJSON</a> or the <a href="/blueprints/cabin.pdf">original PDF</a>.
          </p>
        </div>
      </section>

      <section className="revisions">
        <h2>Spot what changed</h2>
        <p>Someone sends a new version of a drawing. What moved? BluePrints finds out, even when the new sheet is crooked.</p>
        <Views views={VIEWS} label="Comparison view" width={1700} height={1100} />
      </section>

      <section className="revisions">
        <h2>Now a real building</h2>
        <p>
          The Downtowner is a vacation rental in Lake Geneva, Wisconsin, and its architects publish their drawings. This one sheet
          holds {data.real.total.toLocaleString('en-US')} line segments. BluePrints read its scale, {data.real.scaleText}, from the notes.
        </p>
        <Views views={REAL} label="Downtowner view" width={1950} height={1200} />
        <p>
          Drawings by <a href="https://github.com/OpeningDesign/Vacation_Rental">OpeningDesign and the project team</a>,{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, cropped and compared here under the same
          license. Get the PDFs: <a href={`${SAMPLES}/downtowner_a101_2017-04-10.pdf`}>April</a>,{' '}
          <a href={`${SAMPLES}/downtowner_a101_2017-05-03.pdf`}>May</a> and{' '}
          <a href={`${SAMPLES}/CREDITS.md`}>what was removed from them</a>.
        </p>
      </section>

      <section className="prose">
        <h2>How it works</h2>
        <p>
          A PDF exported from CAD software still holds its original drawing commands. BluePrints reads those directly, so
          it gets exact coordinates, line weights and layer names, with no tracing or guesswork.
        </p>
        <dl>
          <dt>Finding the scale</dt>
          <dd>
            The engine looks for a scale bar whose numbers are spaced in proportion to their values and whose ends line up with
            a drawn shape. On this sheet it found “{data.scaleText.toLowerCase()}” and worked out that {data.pointsPerFoot} points
            on paper make one real foot. If there is no bar, it reads notes such as 1/4" = 1'-0".
          </dd>
          <dt>Lining up two sheets</dt>
          <dd>
            OpenCV picks out up to 5,000 distinctive spots on each sheet and matches them. A method called RANSAC then discards
            the bad matches and finds the one transformation that fits the rest.
          </dd>
        </dl>
        <p className="note">
          The cabin plan is a sample, drawn in code. The Python engine processed it ahead of time, and your browser draws the lines it
          found and does the measuring.
        </p>
      </section>
    </ProjectFrame>
  );
}
