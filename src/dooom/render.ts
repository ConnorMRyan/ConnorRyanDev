import { castRay, SPIT_GLOW, SPRITES, type Game, type Kind, type Thing } from './engine.ts';
import { LEVELS } from './maps.ts';

const FOV = Math.PI / 3;
const TEXTURE = 64;

type Pixels = { size: [number, number]; data: Uint32Array };
const rgb = (r: number, g: number, b: number) => (255 << 24) | (b << 16) | (g << 8) | r;

/** Mortar lines and speckled brick, as in the Python version. */
function brick([r, g, b]: [number, number, number]): Uint32Array {
  const out = new Uint32Array(TEXTURE * TEXTURE);
  for (let y = 0; y < TEXTURE; y++) {
    const shift = (Math.floor(y / 8) % 2) * 8;
    for (let x = 0; x < TEXTURE; x++) {
      const mortar = y % 8 === 0 || (x + shift) % 16 === 0;
      const speck = Math.random() < 0.12 ? 0.8 + Math.random() * 0.4 : 1;
      out[y * TEXTURE + x] = mortar ? rgb(50, 50, 50) : rgb(r * speck, g * speck, b * speck);
    }
  }
  return out;
}

// The demon, drawn in text. Letters are palette entries.
const DEMON = [
  '    kkkkkkkkk   ', '   krmmmmmmmmrk ', '  krmmmmmmmmmrk ', '  krmmmmmmmmmrk ', ' krmhyYYmYYyhmrk',
  ' krmhyYBmBYyhmrk', ' krmhyYYmYYyhmrk', ' krmmmmmmmmmmmrk', ' krmmmmmmmmmmmrk', ' krmmdkdkdkdmmrk',
  ' krmmWwWwWwWmmrk', ' krmmmmmdmmmmmrk', ' krrmmmmmmmmmrrk', '  krrrmmmmrrrk  ', '   krrrrrrrrk   ',
  '   krmmmmmmrk   ', '  krmmmmmmmmmrk ', ' krrrmmmmmmmrrrk', ' kCCrmmmmmmrCCk ', 'kCCCrmmmmmmrCCCk',
];
// The spitter is a demon with its mouth open and a fire inside.
const SPITTER = [
  ...DEMON.slice(0, 9), ' krmmmkkkkkmmmrk', ' krmmkoOOOokmmrk', ' krmmmkoOokmmmrk', ...DEMON.slice(12),
];

function demon(main: number, shadow: number, bright: number, art = DEMON): Pixels {
  const palette: Record<string, number> = {
    k: rgb(15, 5, 0), r: shadow, m: main, h: bright, y: rgb(175, 125, 0), Y: rgb(255, 215, 10), B: rgb(5, 5, 12),
    d: rgb(55, 9, 2), W: rgb(255, 248, 224), w: rgb(180, 170, 150), C: rgb(218, 192, 150),
    o: rgb(255, 130, 0), O: rgb(255, 225, 110),
  };
  const size: [number, number] = [16, art.length];
  const data = new Uint32Array(size[0] * size[1]);
  art.forEach((line, y) => [...line].forEach((ch, x) => (data[y * 16 + x] = palette[ch] ?? 0)));
  return { size, data };
}

function paint(size: number, color: (x: number, y: number) => number): Pixels {
  return { size: [size, size], data: Uint32Array.from({ length: size * size }, (_, i) => color(i % size, Math.floor(i / size))) };
}

/** Draws a frame column by column into a pixel buffer. */
export class Renderer {
  private readonly image: ImageData;
  private readonly out: Uint32Array;
  private readonly depth: Float32Array;
  private readonly walls = LEVELS.map((level) => brick(level.brick));
  private readonly sprites: Record<Kind, Pixels> = {
    demon: demon(rgb(192, 44, 16), rgb(110, 16, 5), rgb(245, 95, 44)),
    stalker: demon(rgb(16, 120, 192), rgb(5, 40, 110), rgb(44, 160, 245)),
    spitter: demon(rgb(70, 140, 40), rgb(30, 70, 15), rgb(130, 200, 80), SPITTER),
    fireball: paint(16, (x, y) => {
      const reach = Math.hypot(x - 7.5, y - 7.5);
      return reach > 7.5 ? 0 : reach > 5 ? rgb(255, 90, 0) : reach > 2.5 ? rgb(255, 180, 30) : rgb(255, 255, 210);
    }),
    health: paint(20, (x, y) => {
      const cross = (Math.abs(x - 9.5) < 2 && Math.abs(y - 9.5) < 6) || (Math.abs(y - 9.5) < 2 && Math.abs(x - 9.5) < 6);
      return cross ? rgb(230, 20, 20) : Math.hypot(x - 9.5, y - 9.5) < 8.5 ? rgb(255, 255, 255) : 0;
    }),
    ammo: paint(20, (x, y) => {
      const reach = Math.max(Math.abs(x - 9.5), Math.abs(y - 9.5));
      return reach > 6 ? 0 : reach > 2.5 && reach < 4 ? rgb(0, 0, 0) : rgb(255, 215, 0);
    }),
  };
  private readonly g: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.image = this.g.createImageData(canvas.width, canvas.height);
    this.out = new Uint32Array(this.image.data.buffer);
    this.depth = new Float32Array(canvas.width);
  }

  /** `guides` adds the map and the marker for where a hit came from. */
  draw(game: Game, guides = false) {
    const { width: w, height: h } = this.image;
    const screen = w / 2 / Math.tan(FOV / 2);
    const half = h / 2;
    const wall = this.walls[LEVELS.indexOf(game.level)];
    for (let y = 0; y < h; y++) {
      const v = y < half ? 62 - (y / half) * 34 : 12 + ((y - half) / half) * 34;
      this.out.fill(rgb(v, v, v + (y < half ? 4 : 0)), y * w, (y + 1) * w);
    }
    for (let x = 0; x < w; x++) {
      const off = Math.atan((x + 0.5 - w / 2) / screen);
      const hit = castRay(game.map, game.x, game.y, game.angle + off);
      const depth = hit.depth * Math.cos(off);
      this.depth[x] = depth;
      const tall = screen / depth;
      const light = (1 / (1 + depth * 0.28)) * (hit.vertical ? 0.95 : 1.35);
      const u = Math.floor(hit.offset * TEXTURE);
      const top = half - tall / 2;
      const to = Math.min(h, Math.ceil(top + tall));
      for (let y = Math.max(0, Math.ceil(top)); y < to; y++) {
        const t = Math.min(TEXTURE - 1, Math.floor(((y - top) / tall) * TEXTURE));
        this.out[y * w + x] = this.shade(wall[t * TEXTURE + u], light);
      }
    }
    const far = [...game.enemies, ...game.fireballs, ...game.pickups]
      .map((thing) => {
        const off = game.bearing(thing);
        const distance = Math.hypot(thing.x - game.x, thing.y - game.y);
        return { thing, off, depth: distance * Math.cos(off) };
      })
      .filter((s) => s.depth > 0.3)
      .sort((a, b) => b.depth - a.depth);
    for (const s of far) this.sprite(s.thing, Math.tan(s.off) * screen + w / 2, s.depth, screen);
    this.g.putImageData(this.image, 0, 0);
    this.gun(game);
    if (game.hurt > 0) {
      this.g.fillStyle = `rgb(255 0 0 / ${0.24 * (game.hurt / 200)})`;
      this.g.fillRect(0, 0, w, h);
    }
    if (guides) this.guides(game);
  }

  private guides(game: Game) {
    const { g } = this;
    const { width: w, height: h } = this.image;
    if (game.hurt > 0) {
      const from = game.hurtFrom - game.angle - Math.PI / 2;
      g.strokeStyle = `rgb(255 70 40 / ${0.4 + 0.6 * (game.hurt / 200)})`;
      g.lineWidth = 9;
      g.beginPath();
      g.arc(w / 2, h / 2, h * 0.24, from - 0.4, from + 0.4);
      g.stroke();
    }

    const size = 6;
    const [left, top] = [w - game.map.length * size - 10, 10];
    g.fillStyle = 'rgb(0 0 0 / 0.6)';
    g.fillRect(left, top, game.map.length * size, game.map.length * size);
    g.fillStyle = 'rgb(255 255 255 / 0.4)';
    game.map.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && g.fillRect(left + x * size, top + y * size, size, size)));
    const dot = (t: { x: number; y: number }, color: string, r = 3) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(left + t.x * size, top + t.y * size, r, 0, Math.PI * 2);
      g.fill();
    };
    for (const p of game.pickups) dot(p, p.kind === 'health' ? '#fff' : '#ffd70a', 2.5);
    // Enemies out of sight stay off the map, until only two are left to track down.
    for (const e of game.enemies) if (game.enemies.length <= 2 || game.sees(e)) dot(e, '#ff5a3c');
    g.save();
    g.translate(left + game.x * size, top + game.y * size);
    g.rotate(game.angle);
    g.fillStyle = '#6ee7ff';
    g.beginPath();
    g.moveTo(6, 0);
    g.lineTo(-4, -4);
    g.lineTo(-4, 4);
    g.fill();
    g.restore();
  }

  private shade(c: number, k: number): number {
    return rgb(Math.min(255, (c & 255) * k), Math.min(255, ((c >> 8) & 255) * k), Math.min(255, ((c >> 16) & 255) * k));
  }

  private sprite(thing: Thing, centre: number, depth: number, screen: number) {
    const { width: w, height: h } = this.image;
    const { size: [sw, sh], data } = this.sprites[thing.kind];
    const { scale, shift, ratio } = SPRITES[thing.kind];
    const tall = (screen / depth) * scale;
    const wide = tall * ratio;
    const left = centre - wide / 2;
    const top = h / 2 - tall / 2 + tall * shift;
    // A spitter glows before it spits, and fire never gets dimmer.
    const ready = thing.kind === 'spitter' && thing.charge > SPIT_GLOW;
    const light = ready ? 1.8 : thing.kind === 'fireball' ? 1 : Math.min(1, 1.5 / (1 + depth * 0.16));
    for (let x = Math.max(0, Math.ceil(left)); x < Math.min(w, left + wide); x++) {
      if (this.depth[x] < depth) continue;
      const u = Math.min(sw - 1, Math.floor(((x - left) / wide) * sw));
      for (let y = Math.max(0, Math.ceil(top)); y < Math.min(h, top + tall); y++) {
        const c = data[Math.min(sh - 1, Math.floor(((y - top) / tall) * sh)) * sw + u];
        if (c) this.out[y * w + x] = thing.flash > 0 ? rgb(255, 190, 170) : this.shade(c, light);
      }
    }
  }

  private gun({ weapon, shot }: Game) {
    const { g } = this;
    const { width: w, height: h } = this.image;
    const k = h / 720;
    const drop = (shot < 0 ? 0 : shot < 3 ? shot : 5 - shot) * 15;
    const box = (color: string, x: number, y: number, bw: number, bh: number) => {
      g.fillStyle = color;
      g.fillRect(w / 2 + (x - 200) * k, h - (300 - y) * k, bw * k, bh * k);
    };
    if (shot === 1) {
      const size = (weapon ? 80 : 50) * k;
      for (const [color, r] of [['#ffc800', size], ['#ffffc8', size / 2]] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(w / 2, h - 260 * k, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (weapon) {
      box('#1e5a1e', 140, 100 + drop, 120, 220);
      box('#143c14', 140, 40 + drop, 120, 140);
      box('#323232', 185, 40 + drop, 30, 140);
    } else {
      box('#4f4f55', 170, 120 + drop, 60, 200);
      box('#2c2c31', 170, 70 + drop, 60, 100);
      box('#6a6a72', 176, 70 + drop, 8, 100);
    }
  }
}
