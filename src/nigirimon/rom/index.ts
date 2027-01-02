// Works out which game a visitor has dropped in, and hands it to the right reader.
import { RomError, type Game } from './common.ts';
import { readEmerald } from './emerald.ts';
import { readGen1 } from './gen1.ts';
import { readGen2 } from './gen2.ts';
import { readGen4 } from './gen4.ts';
import { readGen5 } from './gen5.ts';
import { isZip, unzip } from './zip.ts';

const MIB = 1024 * 1024;
const HEAD = 0x200;

interface Entry {
  id: string;
  /** Where the game's own code or title is, and what it says. */
  at: number;
  code: string;
  /** The smallest and largest a complete copy can be, in MiB. */
  size: [number, number];
  read: (file: Blob, id: string) => Promise<Game>;
}

const whole = (read: (bytes: Uint8Array, id: string) => Promise<Game>) => async (file: Blob, id: string) =>
  read(new Uint8Array(await file.arrayBuffer()), id);

const TITLE = 0x134;
const COLOR_CODE = 0x13f;
const GBA_CODE = 0xac;
const DS_CODE = 0x0c;
const GAMES: readonly Entry[] = [
  { id: 'red', at: TITLE, code: 'POKEMON RED\0', size: [1, 4], read: whole(readGen1) },
  { id: 'blue', at: TITLE, code: 'POKEMON BLUE\0', size: [1, 4], read: whole(readGen1) },
  { id: 'yellow', at: TITLE, code: 'POKEMON YELLOW', size: [1, 4], read: whole(readGen1) },
  { id: 'gold', at: COLOR_CODE, code: 'AAUE', size: [2, 4], read: whole(readGen2) },
  { id: 'silver', at: COLOR_CODE, code: 'AAXE', size: [2, 4], read: whole(readGen2) },
  { id: 'crystal', at: COLOR_CODE, code: 'BYTE', size: [2, 4], read: whole(readGen2) },
  { id: 'emerald', at: GBA_CODE, code: 'BPEE', size: [16, 32], read: whole(readEmerald) },
  ...([['diamond', 'ADAE'], ['pearl', 'APAE'], ['platinum', 'CPUE'], ['heartgold', 'IPKE'], ['soulsilver', 'IPGE']] as const)
    .map(([id, code]): Entry => ({ id, at: DS_CODE, code, size: [1, 512], read: readGen4 })),
  ...([['black', 'IRBO'], ['white', 'IRAO'], ['black2', 'IREO'], ['white2', 'IRDO']] as const)
    .map(([id, code]): Entry => ({ id, at: DS_CODE, code, size: [1, 512], read: readGen5 })),
];

/** The games whose real copies have been read and looked over. The others are only known from made-up files. */
const TRIED: ReadonlySet<string> = new Set(['red', 'crystal', 'emerald', 'platinum', 'black', 'black2']);

const start = async (file: Blob) => new Uint8Array(await file.slice(0, HEAD).arrayBuffer());

/** Reads a game, or a zip with one game in it. */
export async function readGame(chosen: Blob): Promise<Game> {
  let file = chosen;
  let head = await start(file);
  if (isZip(head)) {
    file = await unzip(file);
    head = await start(file);
  }
  const game = GAMES.find(({ at, code }) => String.fromCharCode(...head.subarray(at, at + code.length)) === code);
  if (!game) throw new RomError('That isn’t a file this page can read. It understands the US versions of Red, Blue, Yellow, Gold, Silver, Crystal, Emerald, Diamond, Pearl, Platinum, HeartGold, SoulSilver, and both pairs of Black and White.');
  if (file.size < game.size[0] * MIB) throw new RomError('That file is too small to be a complete copy of the game.');
  if (file.size > game.size[1] * MIB) throw new RomError('That file is too big to be this game.');
  return { ...(await game.read(file, game.id)), untried: !TRIED.has(game.id) };
}
