// The Nintendo DS file system. Games are large, so only the parts that are needed are read from the visitor's file.
import { Reader, RomError } from './common.ts';

/** Nothing we need from a game comes in a bigger piece than this. */
const MAX_PIECE = 4 * 1024 * 1024;

async function slice(file: Blob, from: number, length: number): Promise<Reader> {
  if (length < 0 || length > MAX_PIECE || from + length > file.size) throw new RomError('The file points outside itself.');
  return new Reader(new Uint8Array(await file.slice(from, from + length).arrayBuffer()));
}

/** An archive of numbered files, of which each creature or move usually has a few. */
export class Archive {
  private readonly file: Blob;
  private readonly data: number;
  private readonly table: Reader;
  readonly count: number;
  private constructor(file: Blob, data: number, table: Reader) {
    this.file = file;
    this.data = data;
    this.table = table;
    this.count = table.bytes.length / 8;
  }

  static async open(file: Blob, start: number, end: number): Promise<Archive> {
    const head = await slice(file, start, 28);
    if (String.fromCharCode(...head.bytes.subarray(0, 4)) !== 'NARC') throw new RomError('An archive isn’t where it should be.');
    const count = head.u16(24);
    const names = start + 16 + head.u32(20);
    const table = await slice(file, start + 28, count * 8);
    const namesSize = (await slice(file, names, 8)).u32(4);
    const data = names + namesSize + 8;
    if (data > end) throw new RomError('The file points outside itself.');
    return new Archive(file, data, table);
  }

  async get(index: number): Promise<Reader> {
    const from = this.table.u32(index * 8);
    return slice(this.file, this.data + from, this.table.u32(index * 8 + 4) - from);
  }
}

export class DsFiles {
  private readonly file: Blob;
  private readonly names: Reader;
  private readonly table: Reader;
  private constructor(file: Blob, names: Reader, table: Reader) {
    this.file = file;
    this.names = names;
    this.table = table;
  }

  static async open(file: Blob): Promise<DsFiles> {
    const head = await slice(file, 0, 0x60);
    return new DsFiles(file, await slice(file, head.u32(0x40), head.u32(0x44)), await slice(file, head.u32(0x48), head.u32(0x4c)));
  }

  /** Walks the folders to find a file's number. */
  private find(path: string): number {
    let folder = 0;
    const parts = path.split('/');
    for (const [depth, part] of parts.entries()) {
      let at = this.names.u32(folder * 8);
      let file = this.names.u16(folder * 8 + 4);
      let next: number | undefined;
      for (;;) {
        const size = this.names.u8(at);
        if (size === 0) break;
        const length = size & 0x7f;
        const isFolder = size > 0x7f;
        const name = String.fromCharCode(...this.names.bytes.subarray(at + 1, at + 1 + length));
        if (name === part && isFolder === depth < parts.length - 1) {
          next = isFolder ? this.names.u16(at + 1 + length) & 0xfff : file;
          break;
        }
        if (!isFolder) file++;
        at += 1 + length + (isFolder ? 2 : 0);
      }
      if (next === undefined) throw new RomError('That looks like the right game, but a file is missing from it. It may be damaged or heavily modified.');
      folder = next;
    }
    return folder;
  }

  archive(path: string): Promise<Archive> {
    const index = this.find(path);
    return Archive.open(this.file, this.table.u32(index * 8), this.table.u32(index * 8 + 4));
  }
}
