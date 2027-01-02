import { GITHUB } from '../../components/Layout';
import { BACK, changes, differ, FRONT, layer, SIZE } from '../../live/layers';
import { cutOut } from '../../nigirimon/rom/common';
import Note from './Note';

const CODE = `${GITHUB}/ConnorRyanDev/blob/8a1f9e4f487467a25f7590da88607ead36443d72`;

const COLORS = ['#ffffff', '#ff8a5c', '#d9562b', '#11182b'];
const PALETTE = Uint8Array.from(COLORS.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))));

/** Draws the pixels of each color as one shape. Anything without a color is see-through. */
function Pixels({ pixels, colors, label }: { pixels: Uint8Array; colors: readonly (string | undefined)[]; label: string }) {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      {colors.map((fill, c) => fill && (
        <path key={c} fill={fill} d={Array.from(pixels, (p, i) => (p === c ? `M${i % SIZE} ${Math.floor(i / SIZE)}h1v1h-1z` : '')).join('')} />
      ))}
    </svg>
  );
}

const first = layer(FRONT, 0);
const second = differ(layer(FRONT, 1), first);
const BITS = [undefined, 'currentColor'];
const STEPS = [
  { name: 'Layer 1, as stored', text: 'Only the changes along each row', pixels: changes(first), colors: BITS },
  { name: 'Layer 1, filled in', text: 'Each change flips the pixels after it', pixels: first, colors: BITS },
  { name: 'Layer 2, as stored', text: 'Changes again, in how it differs from layer 1', pixels: changes(second), colors: BITS },
  { name: 'Both together', text: 'Two bits a pixel, so four colors', pixels: FRONT, colors: COLORS },
];

function Layers() {
  return (
    <figure>
      <ol className="layers">
        {STEPS.map((s) => (
          <li key={s.name}><Pixels {...s} label={s.name} /><b>{s.name}</b><span>{s.text}</span></li>
        ))}
      </ol>
      <figcaption>How one kind of first-generation picture is put back together, shown with an original drawing. It’s not from any game.</figcaption>
    </figure>
  );
}

/** The real function, run on the drawing both ways. */
const BACKS = [
  { name: 'Before', text: 'The rice is cleared as background', behind: false },
  { name: 'Now', text: 'The bottom edge is left alone', behind: true },
].map((b) => ({ ...b, pixels: cutOut(SIZE, BACK, PALETTE, b.behind).pixels }));

function Backs() {
  return (
    <figure>
      <ol className="layers on-color">
        {BACKS.map((b) => (
          <li key={b.name}><Pixels pixels={b.pixels} colors={[undefined, ...COLORS.slice(1), COLORS[0]]} label={`${b.name}: ${b.text}`} /><b>{b.name}</b><span>{b.text}</span></li>
        ))}
      </ol>
      <figcaption>The same drawing from behind, run through the page’s own code with and without the fix.</figcaption>
    </figure>
  );
}

const FORMATS = [
  ['First', 'Two layers, packed two bits at a time', 'A picture doesn’t say which part of the file it’s in. The game works that out from the creature’s place in its own list'],
  ['Second', 'Plain bytes, runs, and copies of earlier bytes, which can be backwards or mirrored', 'The location written down for a picture is off by a fixed amount'],
  ['Third', 'Plain bytes and copies of earlier ones', 'Creatures are stored in the game’s own order, with a table to translate it'],
  ['Fourth', 'Not packed, but scrambled with a random number generator', 'The scrambling starts from a value in the picture itself: the last one in two of the games, and the first in the others'],
  ['Fifth', 'Like the third, with longer copies', 'Each picture is cut into four blocks, and every line of text is scrambled with its own key'],
];

export default function GameFiles() {
  return (
    <Note
      path="/notes/game-files/"
      lead="NigiriMon can play with creatures from your own game files, across five generations that each store things their own way. The hard part was reading them all without trusting any of them."
      figure={<Layers />}
    >
      <h2>A bonus for people who kept their games</h2>
      <p>
        <a href="/nigirimon/">NigiriMon</a> comes with its own cast of sushi creatures. If you have your own copy of a US
        Pokémon game, you can also give that file to the page and battle with what’s inside. The browser does all of the
        reading, and the file is never uploaded.
      </p>
      <p>
        A game file wasn’t made to be read by anything but the game. In the older ones, no list of contents says “the
        pictures are here”. Names, stats, moves and pictures each sit in their own table, in a format picked to suit the hardware of the day.
      </p>

      <h2>Five generations, five formats</h2>
      <div className="scroll" tabIndex={0} role="region" aria-label="How each generation stores its pictures">
        <table className="sides formats">
          <thead><tr><th scope="col">Generation</th><th scope="col">How pictures are stored</th><th scope="col">What makes it tricky</th></tr></thead>
          <tbody>
            {FORMATS.map(([name, pictures, quirk]) => <tr key={name}><th scope="row">{name}</th><td>{pictures}</td><td>{quirk}</td></tr>)}
          </tbody>
        </table>
      </div>
      <p>
        So each generation has its own reader, and they all hand over the same thing: a list of creatures the battle engine
        already knows how to use. The engine never learns which game they came from.
      </p>

      <h2>Finding a table by its shape</h2>
      <p>
        A known address only helps if this copy of the game keeps its table there. So for the Game Boy games, the page checks that what it finds looks right
        before using it. A list of names has to read like names, for example.
      </p>
      <p>
        Some tables need no address at all. In the first generation, the rows of stats are 28 bytes long and begin with 1, 2, 3
        and so on, up to 150. Nothing else in the file is likely to look like that, so the page simply searches for it.
      </p>

      <h2>Every number could be a lie</h2>
      <p>
        The file could be damaged, edited, or built to cause trouble. Most of the numbers in it say where to look next, so a bad
        one could send the reader anywhere. Numbers are read through a small class that refuses to look outside the file:
      </p>
      <pre tabIndex={0} role="region" aria-label="The bounds check"><code>{`u8(at: number): number {
  if (!(at >= 0 && at < this.bytes.length))
    throw new RomError('The file points outside itself.');
  return this.bytes[at];
}`}</code></pre>
      <p>A few more rules build on that one:</p>
      <ul>
        <li><b>Nothing unpacks without a limit.</b> Each picture has a known size, and unpacking stops there. A zip can also lie about how big its contents are, so the page counts what really comes out.</li>
        <li><b>One bad creature doesn’t spoil the rest.</b> It’s skipped. If fewer than 12 are left, the page says the file can’t be read.</li>
        <li><b>The page can’t phone home.</b> It has no code for sending data, and its security policy tells the browser to block its connections too.</li>
      </ul>

      <h2>Reading 1.5 MB out of 512</h2>
      <p>
        Nintendo DS games are far bigger, but they do have a real file system, with folders and archives. The page follows it to
        the few archives it needs and reads single pieces from them. For Black 2, a 512 MB file, that came to about 1.5 MB to
        load all 649 creatures.
      </p>

      <h2>What made-up files couldn’t show</h2>
      <p>
        The automatic tests can’t include a real game, so they build small made-up files with the same layouts. Those are good at
        proving that a picture unpacks correctly and that damage is handled. They only know what their author already believed,
        though, and real copies turned up two mistakes.
      </p>
      <p>
        The first was in the pictures. Game Boy pictures have no see-through color, so the page clears any light area that touches the
        edge. Creatures seen from behind are cut off at the bottom, which meant a pale body touched the edge too, and
        some of them lost it:
      </p>
      <Backs />
      <p>
        The second was being too strict. The copy of Crystal used for testing seems to have been edited, and some creatures in it learn moves
        above level 100, which the original game doesn’t allow. The page turned the whole game away over it, even though battles here are at level 50 and those
        moves are never used. Now it ignores them.
      </p>

      <h2>What has been tested</h2>
      <p>
        The readers have been run on real US copies of Red, Crystal, Emerald, Platinum, Black and Black 2. Every creature
        loaded, and all 5,158 front and back pictures were looked over. The games also check each other: Platinum, Black and Black 2
        agree on the name, types and stats of every creature they share, although Platinum’s format is quite different.
      </p>
      <p>
        Blue, Yellow, Gold, Silver, Diamond, Pearl, HeartGold, SoulSilver, White and White 2 haven’t been tried with a real copy,
        and neither has an unedited Crystal. The page will read those ten games if it can, and tells you they’re untested. Most other regions’ versions aren’t supported.
      </p>

      <h2>What I’d do next time</h2>
      <ul>
        <li>Be strict about anything that could do harm, and relaxed about anything that won’t be used.</li>
        <li>Look at the output. No test was checking for a missing body, but it was obvious in a sheet of pictures.</li>
        <li>Say which inputs have really been tried, on the page as well as in the code.</li>
      </ul>
      <p>
        See <a href={`${CODE}/src/nigirimon/rom`}>the readers</a> and <a href={`${CODE}/tests/rom-others.test.ts`}>their tests</a> on
        GitHub, or <a href="/nigirimon/">play NigiriMon</a>.
      </p>
    </Note>
  );
}
