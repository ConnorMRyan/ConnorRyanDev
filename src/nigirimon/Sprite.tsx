import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { PICTURE_SIZE, type Art, type Picture } from './rom/emerald.ts';

const INK = '#11182b';

const rice = (
  <>
    <path d="M24 104c0-24 24-34 56-34s56 10 56 34c0 20-20 28-56 28s-56-8-56-28z" fill="#fffdf6" />
    <path d="M24 104c0 20 20 28 56 28s56-8 56-28c-8 12-28 17-56 17s-48-5-56-17z" fill="#dfe1ea" />
    <path d="M36 98l5-4M120 96l5 4M112 124l6-2M44 122l6 2M72 127l7 0" stroke="#cdd1de" strokeWidth="3" strokeLinecap="round" />
  </>
);

/** A slab of fish or egg draped over the rice. */
const slab = (fill: string, shade: string, marks: ReactNode) => (
  <>
    <path d="M14 82C16 48 46 34 82 34s62 12 64 44c1 12-8 14-18 9-14-7-30-9-48-9s-32 3-46 11c-11 6-21 5-20-7z" fill={fill} />
    <path d="M14 82c-1 12 9 13 20 7 14-8 28-11 46-11s34 2 48 9c10 5 19 3 18-9-8 3-12-1-22-5-13-5-28-7-44-7s-30 2-42 8c-10 5-16 10-24 8z" fill={shade} />
    {marks}
  </>
);

const lines = (d: string, stroke: string, width = 5) => (
  <path d={d} stroke={stroke} strokeWidth={width} strokeLinecap="round" fill="none" />
);

/** The seaweed-wrapped cup that holds loose toppings. */
const boat = (
  <>
    <path d="M28 74h104v44c0 10-22 16-52 16s-52-6-52-16z" fill="#1d3a34" />
    <path d="M28 110v8c0 10 22 16 52 16s52-6 52-16v-8c0 9-22 14-52 14s-52-5-52-14z" fill="#12261f" />
  </>
);

const roe = [[44, 62], [64, 54], [86, 52], [108, 56], [120, 68], [54, 74], [76, 70], [98, 70], [36, 74], [114, 78], [88, 82], [64, 84]];

const beans = [[46, 64], [70, 56], [94, 56], [116, 64], [58, 76], [82, 72], [104, 76]];

interface Look {
  body: ReactNode;
  /** Where the eyes sit, and what colour they are. */
  eyes?: { y: number; fill?: string };
  brows?: boolean;
  mouth?: string;
}

const LOOKS: Record<string, Look> = {
  sakeshi: {
    body: <>{rice}{slab('#ff8a5c', '#e96a3c', lines('M44 44l-10 26M66 38l-7 28M90 37l-1 28M113 42l6 26', '#ffd3bd'))}</>,
  },
  wasabuff: {
    body: (
      <>
        <path d="M26 112c-6-26 12-34 14-52 6 4 8 8 9 14 6-10 12-26 30-48 12 18 20 30 26 46 3-6 7-9 13-11-2 18 22 26 16 52-3 14-24 21-54 21s-51-8-54-22z" fill="#9ccc4a" />
        <path d="M26 112c3 14 24 22 54 22s51-7 54-21c-14 8-32 10-54 10s-42-3-54-11z" fill="#74a62f" />
        <path d="M58 82c8-8 14-18 20-32" stroke="#cfeb8c" strokeWidth="7" strokeLinecap="round" fill="none" />
      </>
    ),
    brows: true,
  },
  norikage: {
    body: (
      <>
        <path d="M30 56h100v64c0 8-22 14-50 14s-50-6-50-14z" fill="#24503f" />
        <path d="M30 108v12c0 8 22 14 50 14s50-6 50-14v-12c0 9-22 14-50 14s-50-5-50-14z" fill="#173529" />
        <ellipse cx="80" cy="56" rx="50" ry="19" fill="#fffdf6" />
        <ellipse cx="80" cy="56" rx="50" ry="19" fill="none" stroke="#24503f" strokeWidth="6" />
        <circle cx="68" cy="55" r="8" fill="#ff8a5c" /><circle cx="84" cy="59" r="8" fill="#9ccc4a" /><circle cx="92" cy="51" r="7" fill="#ffc93c" />
        <path d="M34 82h92" stroke="#3b7560" strokeWidth="4" />
      </>
    ),
    eyes: { y: 98, fill: '#fff' },
    mouth: 'M73 109h14',
  },
  unagizap: {
    body: (
      <>
        {rice}
        {slab('#8a4524', '#63301a', lines('M36 62l84-12M34 72l92-10', '#c97a3f', 4))}
        <path d="M96 8L74 34h14l-9 21 27-29H92l12-18z" fill="#ffc93c" />
      </>
    ),
    brows: true,
  },
  tamagolem: {
    body: (
      <>
        {rice}
        <path d="M18 48c0-8 5-13 13-13h98c8 0 13 5 13 13v26c0 7-5 11-13 11H31c-8 0-13-4-13-11z" fill="#ffd45e" />
        <path d="M18 66v8c0 7 5 11 13 11h98c8 0 13-4 13-11v-8c0 6-5 9-13 9H31c-8 0-13-3-13-9z" fill="#e8ae2c" />
        {lines('M34 46h70M34 56h52', '#fff0b8', 4)}
        <path d="M47 35h66v94c-20 5-46 5-66 0z" fill="#1d3a34" />
      </>
    ),
    eyes: { y: 104, fill: '#fff' },
    brows: true,
    mouth: 'M72 117h16',
  },
  ebiblade: {
    body: (
      <>
        {rice}
        <path d="M130 52l24-32-4 26 9 4-24 16z" fill="#e8452c" />
        {slab('#ffa07d', '#ef7450', lines('M42 46c-6 8-8 16-8 24M64 38c-4 9-5 18-4 28M88 37c1 9 1 19-1 28M112 43c5 8 7 16 7 25', '#fff0e8', 7))}
      </>
    ),
    brows: true,
  },
  ikurai: {
    body: (
      <>
        {boat}
        {roe.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="12" fill="#f2583e" />
            <circle cx={x - 4} cy={y - 4} r="3.5" fill="#ffd0c2" />
          </g>
        ))}
      </>
    ),
    eyes: { y: 105, fill: '#fff' },
  },
  takogeist: {
    body: (
      <>
        <path d="M80 18c34 0 48 24 48 50 0 20 6 30 16 40-10 6-20 3-25-4-1 12-5 20-13 26-7-6-11-13-12-21-3 11-8 19-15 24-7-5-12-13-14-24-2 8-6 15-13 21-8-6-12-14-13-26-5 7-15 10-25 4 11-10 18-20 18-40 0-26 14-50 48-50z" fill="#b87fc9" />
        <path d="M128 68c0-26-14-50-48-50 20 8 30 26 28 52-1 18 1 40-2 60 8-6 12-14 13-26 5 7 15 10 25 4-10-10-16-20-16-40z" fill="#9457a8" />
        <circle cx="52" cy="42" r="6" fill="#e2c1ea" /><circle cx="66" cy="32" r="4" fill="#e2c1ea" />
      </>
    ),
    eyes: { y: 72 },
    mouth: 'M75 87a6 6 0 1 0 11 0a6 6 0 1 0-11 0',
  },
  fugufu: {
    body: (
      <>
        <path d="M80 14l7 16 14-12 1 17 17-7-4 17 18-1-10 14 17 6-14 10H28L14 64l17-6-10-14 18 1-4-17 17 7 1-17 14 12z" fill="#b98d1e" />
        <path d="M24 78c0-32 22-50 56-50s56 18 56 50-22 54-56 54-56-22-56-54z" fill="#ffc93c" />
        <path d="M26 92c12 10 32 14 54 14s42-4 54-14c-6 24-26 40-54 40S32 116 26 92z" fill="#fffdf6" />
        <circle cx="52" cy="48" r="6" fill="#b98d1e" /><circle cx="104" cy="44" r="7" fill="#b98d1e" /><circle cx="80" cy="42" r="4" fill="#b98d1e" />
      </>
    ),
    eyes: { y: 74 },
    mouth: 'M73 92a7 5 0 1 0 14 0a7 5 0 1 0-14 0',
  },
  tobikite: {
    body: (
      <>
        <path d="M46 66C26 58 10 38 6 14c22 4 46 18 56 42zM114 66c20-8 36-28 40-52-22 4-46 18-56 42z" fill="#a9d4ff" />
        {lines('M18 26l32 32M142 26l-32 32', '#fff', 4)}
        {rice}
        {slab('#4d8df0', '#1f5fd6', lines('M50 48c16-7 42-8 60-1', '#cfe2ff'))}
      </>
    ),
  },
  garirin: {
    body: (
      <>
        <path d="M80 132c-38 0-58-14-54-36 3-14 16-14 20-8-10-26 4-42 22-38 2-22 26-30 40-14 10 12 6 22 2 28 16-4 28 8 24 26 8 2 6 42-54 42z" fill="#ffb3c1" />
        <path d="M80 132c60 0 62-40 54-42-6 18-26 27-54 27s-46-6-54-21c-4 22 16 36 54 36z" fill="#f08ba0" />
        {lines('M48 88c6 6 14 6 20 2M68 50c-4 12 2 22 12 26M110 64c-6 8-14 12-24 10M96 34c-8 2-12 8-12 16', '#e8708a', 4)}
      </>
    ),
  },
  nattack: {
    body: (
      <>
        {lines('M58 34L44 12M102 34l14-22', '#6b3d1e', 4)}
        <circle cx="44" cy="12" r="5" fill="#6b3d1e" /><circle cx="116" cy="12" r="5" fill="#6b3d1e" />
        {boat}
        {beans.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <ellipse cx={x} cy={y} rx="13" ry="10" fill="#b9743a" />
            <ellipse cx={x - 4} cy={y - 4} rx="4" ry="2.5" fill="#e3b27c" />
          </g>
        ))}
        {lines('M36 70c-4 14-8 18-6 32M124 70c4 12 7 18 5 30M66 44c8 10 20 12 30 4', '#f1dfae', 3)}
      </>
    ),
    eyes: { y: 102, fill: '#fff' },
    brows: true,
    mouth: 'M73 114h14',
  },
  kitsunari: {
    body: (
      <>
        <path d="M34 62L30 14l34 26zM126 62l4-48-34 26z" fill="#d98a35" />
        <path d="M40 46l-3-18 15 12zM120 46l3-18-15 12z" fill="#fff0d2" />
        <path d="M22 108c0-40 18-72 58-72s58 32 58 72c0 18-22 26-58 26s-58-8-58-26z" fill="#eea64c" />
        <path d="M22 108c0 18 22 26 58 26s58-8 58-26c-8 10-28 14-58 14s-50-4-58-14z" fill="#c97a28" />
        <ellipse cx="80" cy="110" rx="26" ry="17" fill="#fff0d2" />
        {lines('M58 52c12-8 32-8 44 0M50 66c6-4 10-6 16-7', '#ffd191', 4)}
      </>
    ),
    eyes: { y: 88 },
    brows: true,
    mouth: 'M72 108l8 6 8-6',
  },
  kanikrush: {
    body: (
      <>
        {lines('M28 84L12 66M132 84l16-18', '#c93a22', 9)}
        <path d="M12 68C-4 54 0 28 18 22l2 18 14-12c8 18 0 36-22 40zM148 68c16-14 12-40-6-46l-2 18-14-12c-8 18 0 36 22 40z" fill="#f2583e" />
        {rice}
        {slab('#f2583e', '#c93a22', lines('M44 52c20-10 52-10 72 0M52 66c16-5 40-5 56 0', '#ffd0c2', 5))}
      </>
    ),
    brows: true,
    mouth: 'M68 114l6-5 6 5 6-5 6 5',
  },
  ikazuchi: {
    body: (
      <>
        <path d="M80 4L48 42h64z" fill="#e4ecff" />
        {rice}
        {slab('#f4f7ff', '#c5d2ee', lines('M52 48l12 12M70 44l12 12M90 44l12 12M108 50l8 10', '#a9bbe2', 3))}
        <path d="M66 35h28v56H66z" fill="#1d3a34" />
        <path d="M84 40l-14 24h9l-5 20 17-27h-9l7-17z" fill="#ffc93c" />
        {lines('M26 92L10 102l10 6-12 14M134 92l16 10-10 6 12 14', '#ffc93c', 5)}
      </>
    ),
  },
  unibarb: {
    body: (
      <>
        {lines('M80 76L80 6M80 76L44 12M80 76l36-64M80 76L16 34M80 76l64-42M80 76L4 68M80 76l152-8M80 76L8 104M80 76l72 28M80 76l-54 56M80 76l54 56', '#33264d', 7)}
        <circle cx="80" cy="80" r="50" fill="#4b3a6e" />
        <path d="M30 84c2 28 24 46 50 46s48-18 50-46c-10 20-28 28-50 28S40 104 30 84z" fill="#33264d" />
        <path d="M46 58c6-16 20-22 34-22s28 6 34 22c-8 8-14 2-18-2-4 8-12 8-16 0-4 8-12 8-16 0-4 4-10 10-18 2z" fill="#f5a623" />
      </>
    ),
    eyes: { y: 82, fill: '#fff' },
    mouth: 'M72 100c5-5 11-5 16 0',
  },
  hotagale: {
    body: (
      <>
        {lines('M10 40c10-10 24-6 24 4s-12 10-14 3M150 40c-10-10-24-6-24 4s12 10 14 3', '#9cc4ff', 5)}
        <path d="M62 120L46 134h68l-16-14z" fill="#d97c96" />
        <path d="M80 126C40 122 14 92 18 62c6-6 12-6 18-2 2-14 10-20 20-18 4-12 14-18 24-18s20 6 24 18c10-2 18 4 20 18 6-4 12-4 18 2 4 30-22 60-62 64z" fill="#ffd9c9" />
        {lines('M80 118V34M72 116L46 50M88 116l26-66M64 112L26 66M96 112l38-46', '#f0a58f', 4)}
      </>
    ),
    eyes: { y: 84 },
    mouth: 'M73 97c4 5 10 5 14 0',
  },
  maguroar: {
    body: (
      <>
        <path d="M40 46L28 14l26 20zM118 44l14-30-28 18z" fill="#7c1026" />
        {rice}
        {slab('#d92b46', '#a81833', lines('M40 58c22-12 58-16 88-2M44 70c22-8 50-10 76-4', '#f58a98', 4))}
        <path d="M70 34l10-18 10 18z" fill="#7c1026" />
      </>
    ),
    brows: true,
    mouth: 'M66 113l6 6 8-6 8 6 6-6',
  },
};

/** Pictures from a visitor's own game, while one is loaded. */
export const ArtContext = createContext<ReadonlyMap<string, Art> | undefined>(undefined);

function Pixels({ picture: { pixels, palette } }: { picture: Picture }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new ImageData(PICTURE_SIZE, PICTURE_SIZE);
    // Rest the picture on the bottom edge, so that nobody floats above their plate.
    let last = pixels.length - 1;
    while (last > 0 && !pixels[last]) last--;
    const shift = (PICTURE_SIZE - 1 - Math.floor(last / PICTURE_SIZE)) * PICTURE_SIZE;
    for (let i = 0; i + shift < pixels.length; i++) {
      const color = pixels[i] * 3;
      if (color) image.data.set([palette[color], palette[color + 1], palette[color + 2], 255], (i + shift) * 4);
    }
    canvas.current!.getContext('2d')!.putImageData(image, 0, 0);
  }, [pixels, palette]);
  return <canvas ref={canvas} className="sprite pixels" width={PICTURE_SIZE} height={PICTURE_SIZE} aria-hidden="true" />;
}

export default function Sprite({ id, from = 'front' }: { id: string; from?: keyof Art }) {
  const art = useContext(ArtContext)?.get(id);
  return art ? <Pixels picture={art[from]} /> : <Sushi id={id} />;
}

function Sushi({ id }: { id: string }) {
  const { body, eyes = { y: 101 }, brows, mouth = 'M73 111c4 5 10 5 14 0' } = LOOKS[id];
  const fill = eyes.fill ?? INK;
  return (
    <svg className="sprite" viewBox="0 0 160 140" aria-hidden="true">
      {body}
      <ellipse cx="60" cy={eyes.y} rx="5" ry="6.5" fill={fill} />
      <ellipse cx="100" cy={eyes.y} rx="5" ry="6.5" fill={fill} />
      {brows && lines(`M50 ${eyes.y - 13}l16 5M110 ${eyes.y - 13}l-16 5`, fill, 4)}
      <path d={mouth} stroke={fill} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
