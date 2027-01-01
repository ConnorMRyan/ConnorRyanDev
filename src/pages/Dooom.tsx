import { GITHUB } from '../components/Layout';
import Play from '../dooom/Play';

export default function Dooom() {
  return (
    <>
      <section className="dooom-stage">
        <header>
          <h1>DOOOM</h1>
          <p>Clear a wave and a bigger one comes.</p>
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
        <p>On a touch screen, use the buttons under the picture and drag the picture to look around.</p>
      </section>

      <section className="prose">
        <h2>There is no 3D in it</h2>
        <p>
          The world is a 15 by 15 grid of text. For every column of pixels, the game sends one ray across the grid until
          it meets a wall, then draws a strip of brick whose height depends on how far the ray went. Distance is measured
          straight ahead instead of along the ray, or the walls would bulge like a fisheye lens.
        </p>
        <p>
          There are no image files either. The bricks come from a few lines of arithmetic, and the demon is twenty rows
          of letters, one letter per pixel.
        </p>
      </section>

      <section className="prose">
        <h2>From pygame to the browser</h2>
        <p>
          The original is a Python game built on pygame. This version keeps its map, enemies, weapons and timings, and
          draws straight into a pixel buffer. Enemies now slide behind corners one column at a time, where the original
          showed or hid them whole. They also give you a little more room when a wave starts.
        </p>
        <p><a href={`${GITHUB}/DOOOM`}>The Python original on GitHub</a></p>
      </section>
    </>
  );
}
