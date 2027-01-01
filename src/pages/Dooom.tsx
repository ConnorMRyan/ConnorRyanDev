import { GITHUB } from '../components/Layout';
import Play from '../dooom/Play';

export default function Dooom() {
  return (
    <>
      <section className="dooom-stage">
        <header>
          <h1>DOOOM</h1>
          <p>No game engine, no image files, and a bigger wave of demons every time you win.</p>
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
            <tr><th scope="row">Esc</th><td>Pause</td></tr>
          </tbody>
        </table>
        <p>On a touch screen, use the buttons below the game and drag across it to look around.</p>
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
        <h2>From pygame to the browser</h2>
        <p>
          I wrote the original in Python with pygame. The browser version keeps the same map, enemies, weapons and timing, but draws
          directly into a pixel buffer. It also improves on two details. Enemies now disappear gradually behind corners, where the
          original showed or hid them all at once, and they start each wave a little farther away from you.
        </p>
        <p><a href={`${GITHUB}/DOOOM`}>See the Python original on GitHub</a></p>
      </section>
    </>
  );
}
