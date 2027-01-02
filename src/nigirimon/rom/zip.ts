// Takes the one game file out of a zip, using the browser's own decompressor.
import { Reader, RomError } from './common.ts';

const MIB = 1024 * 1024;
/** The largest game there is. Nothing bigger is ever unpacked. */
const MOST = 512 * MIB;
/** The list of contents ends with a short record, followed by a comment of up to 64 KiB. */
const END = 22;
const LONGEST_COMMENT = 0xffff;
const LONGEST_LIST = 4 * MIB;
const STORED = 0;
const DEFLATED = 8;
const LOCKED = 1;
const GAME_FILE = /\.(gb|gbc|gba|nds)$/i;
/** Macs add a hidden companion to each file, with the same ending. */
const COMPANION = /(^|\/)\._|^__MACOSX\//;

interface Packed {
  flags: number;
  method: number;
  packed: number;
  size: number;
  at: number;
}

const broken = () => new RomError('That zip is damaged or incomplete.');

export const isZip = (head: Uint8Array) => head[0] === 0x50 && head[1] === 0x4b;

const part = async (file: Blob, at: number, length: number) => {
  if (at + length > file.size) throw broken();
  return new Reader(new Uint8Array(await file.slice(at, at + length).arrayBuffer()));
};

/** Reads only the list at the end of the zip, and returns the games in it. */
async function games(file: Blob): Promise<Packed[]> {
  const length = Math.min(file.size, END + LONGEST_COMMENT);
  if (length < END) throw broken();
  const tail = await part(file, file.size - length, length);
  let end = length - END;
  while (end >= 0 && !(tail.u32(end) === 0x06054b50 && end + END + tail.u16(end + 20) <= length)) end--;
  if (end < 0) throw broken();

  const count = tail.u16(end + 10);
  const listSize = tail.u32(end + 12);
  if (listSize > LONGEST_LIST) throw new RomError('That zip holds too many files. Use one with only the game inside.');
  const list = await part(file, tail.u32(end + 16), listSize);
  const found: Packed[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > listSize || list.u32(at) !== 0x02014b50) throw broken();
    const next = at + 46 + list.u16(at + 28) + list.u16(at + 30) + list.u16(at + 32);
    if (next > listSize) throw broken();
    const name = new TextDecoder().decode(list.bytes.subarray(at + 46, at + 46 + list.u16(at + 28)));
    if (GAME_FILE.test(name) && !COMPANION.test(name)) {
      found.push({ flags: list.u16(at + 8), method: list.u16(at + 10), packed: list.u32(at + 20), size: list.u32(at + 24), at: list.u32(at + 42) });
    }
    at = next;
  }
  return found;
}

/** The sizes in a zip can lie, so this counts what really comes out and stops if it's too much. */
async function inflate(packed: Blob, size: number): Promise<Blob> {
  let unpacker: DecompressionStream;
  try {
    unpacker = new DecompressionStream('deflate-raw');
  } catch {
    throw new RomError('This browser can’t open zips. Unzip it first, then choose the game file inside.');
  }
  let total = 0;
  const counter = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, out) {
      total += chunk.length;
      if (total > size) throw broken();
      out.enqueue(chunk);
    },
  });
  let game: Blob;
  try {
    game = await new Response(packed.stream().pipeThrough(unpacker).pipeThrough(counter)).blob();
  } catch {
    throw broken();
  }
  if (game.size !== size) throw broken();
  return game;
}

export async function unzip(file: Blob): Promise<Blob> {
  const found = await games(file);
  if (!found.length) throw new RomError('There’s no game in that zip. It should hold a .gb, .gbc, .gba or .nds file.');
  if (found.length > 1) throw new RomError(`There are ${found.length} games in that zip. Unzip it and choose one of them.`);
  const [game] = found;
  if (game.flags & LOCKED) throw new RomError('That zip has a password. Unzip it first, then choose the game file inside.');
  if (game.method !== STORED && game.method !== DEFLATED) throw new RomError('That zip is packed in a way this page can’t open. Unzip it first, then choose the game file inside.');
  if (game.size > MOST) throw new RomError('The file in that zip is too big to be a game this page can read.');

  const header = await part(file, game.at, 30);
  if (header.u32(0) !== 0x04034b50) throw broken();
  const start = game.at + 30 + header.u16(26) + header.u16(28);
  if (start + game.packed > file.size) throw broken();
  const packed = file.slice(start, start + game.packed);
  if (game.method === DEFLATED) return inflate(packed, game.size);
  if (game.packed !== game.size) throw broken();
  return packed;
}
