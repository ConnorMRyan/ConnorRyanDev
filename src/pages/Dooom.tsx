import { LEVELS } from '../dooom/maps';
import Play from '../dooom/Play';
import SoundTest from '../dooom/SoundTest';
import ProjectFrame from '../components/ProjectFrame';

export default function Dooom() {
  return (
    <ProjectFrame name="DOOOM">
      <section className="dooom-stage">
        <header>
          <h1>DOOOM</h1>
          <p>No game engine, no image files, no recorded sounds, and a bigger wave of demons every time you win.</p>
        </header>
        <Play />
      </section>

      <section className="prose keys">
        <h2>Controls</h2>
        <table>
          <tbody>
            <tr><th scope="row">W A S D</th><td>Move</td></tr>
            <tr><th scope="row">Mouse or ← →</th><td>Look</td></tr>
            <tr><th scope="row">Click or space</th><td>Shoot</td></tr>
            <tr><th scope="row">1, 2</th><td>Pistol, shotgun</td></tr>
            <tr><th scope="row">R</th><td>Reload, or start the next wave</td></tr>
            <tr><th scope="row">P or Esc</th><td>Pause</td></tr>
            <tr><th scope="row">M</th><td>Turn sound on or off</td></tr>
          </tbody>
        </table>
        <p>On a touch screen, the game fills the screen while you play. Use the buttons to move and shoot, and drag across the picture to look around.</p>
      </section>

      <section className="prose">
        <h2>The 3D is an illusion</h2>
        <p>
          The world is really a flat, 15 by 15 grid of text. For every column of pixels on the screen, the game sends a ray across
          the grid until it hits a wall, then draws a strip of brick that gets shorter the farther away the wall is. Distances
          are measured straight ahead instead of along the ray, because otherwise the walls would bulge as if seen through a
          fisheye lens.
        </p>
        <p>
          There isn’t a single image file, either. A few lines of arithmetic generate every brick, and the demon is twenty rows of
          letters, with one letter for each pixel.
        </p>
      </section>

      <section className="prose">
        <h2>Four maps and three kinds of demon</h2>
        <p>
          Every wave moves to the next map, so a hiding place that worked a minute ago is gone. Red demons are slow and tough, and
          the small blue stalkers from wave 2 are twice as fast. From wave 3, green spitters keep their distance and throw fireballs.
          A spitter glows just before it fires, which gives you half a second to step aside.
        </p>
        <div className="levels">
          {LEVELS.map(({ rows, brick }, i) => (
            <svg key={i} viewBox="0 0 15 15" role="img" aria-label={`The map for wave ${i + 1}`} style={{ color: `rgb(${brick.map((c) => c * 1.5).join(' ')})` }}>
              <path fill="currentColor" d={rows.flatMap((row, y) => [...row].map((ch, x) => (ch === '#' ? `M${x} ${y}h1.02v1.02h-1.02z` : ''))).join('')} />
            </svg>
          ))}
        </div>
        <p>
          Demons find you with a breadth-first search, which spreads out from your square one step at a time until every square knows
          how far away you are. Each demon then heads for a square with a smaller number. The two guns suit different moments. The
          shotgun fires seven pellets in a fan, so it’s deadly up close but weak across a room, and you have to find its shells. The
          pistol is exact at any distance and never runs out of spare bullets.
        </p>
      </section>

      <section className="prose">
        <h2>The sound is arithmetic too</h2>
        <p>
          Each sound is a few notes that slide from one pitch to another, mixed with random hiss. The game works them out one sample
          at a time, then plays growls and fireballs from the side they’re on, so you can hear a demon coming before you see it.
        </p>
        <SoundTest />
      </section>

      <section className="prose">
        <h2>From pygame to the browser</h2>
        <p>
          I wrote the original in Python with pygame. The browser version has the same maps, demons, weapons and sounds, but draws
          directly into a pixel buffer. Improvements go both ways. Demons learned to walk around corners in the browser first, and the
          Python game now does the same.
        </p>
      </section>
    </ProjectFrame>
  );
}
