import type { ReactNode } from 'react';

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

export default function Sprite({ id }: { id: string }) {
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
