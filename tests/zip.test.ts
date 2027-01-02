import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { readGame } from '../src/nigirimon/rom/index.ts';
import { unzip } from '../src/nigirimon/rom/zip.ts';
import { madeUpRed } from './made-up-others.ts';

interface Item {
  name: string;
  data: Uint8Array;
  method?: number;
  flags?: number;
  /** What the zip says the size is, when that isn't true. */
  claims?: number;
}

/** Writes a plain zip. Checksums are left at zero, since nothing reads them. */
function zip(items: Item[], comment = ''): Blob {
  const files: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const { name, data, method = 8, flags = 0, claims = data.length } of items) {
    const packed = method === 8 ? deflateRawSync(data) : Buffer.from(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(5, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(flags, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(claims, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    files.push(local, Buffer.from(name), Buffer.alloc(5), packed);
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + 5 + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(items.length, 10);
  end.writeUInt32LE(Buffer.concat(list).length, 12);
  end.writeUInt32LE(at, 16);
  end.writeUInt16LE(comment.length, 20);
  return new Blob([Buffer.concat([...files, ...list, end, Buffer.from(comment)])]);
}

const text = (s: string) => new TextEncoder().encode(s);
const hello = text('hello '.repeat(5000));
const note = { name: 'read me.txt', data: text('hi') };

test('a zipped game plays like the game itself', async () => {
  const bytes = madeUpRed() as Uint8Array<ArrayBuffer>;
  const game = await readGame(zip([note, { name: 'folder/Mine.GB', data: bytes }, { name: '__MACOSX/folder/._Mine.GB', data: text('x') }], 'a comment'));
  assert.deepEqual(game, await readGame(new Blob([bytes])));
});

test('files that were stored without packing come out whole', async () => {
  for (const method of [0, 8]) {
    const out = await unzip(zip([note, { name: 'a.nds', data: hello, method }]));
    assert.deepEqual(new Uint8Array(await out.arrayBuffer()), hello);
  }
});

test('zips it can’t use say why', async () => {
  const a = { name: 'a.gba', data: hello };
  await assert.rejects(unzip(zip([])), /no game/);
  await assert.rejects(unzip(zip([note])), /no game/);
  await assert.rejects(unzip(zip([a, { ...a, name: 'b.gb' }])), /2 games/);
  await assert.rejects(unzip(zip([{ ...a, flags: 1 }])), /password/);
  await assert.rejects(unzip(zip([{ ...a, method: 14 }])), /can’t open/);
  await assert.rejects(unzip(zip([{ ...a, claims: 600 * 1024 * 1024 }])), /too big/);
  await assert.rejects(readGame(zip([a])), /isn’t a file this page can read/);
});

test('damaged zips, and ones that lie about their size, are refused', async () => {
  const a = { name: 'a.gba', data: hello };
  await assert.rejects(unzip(zip([{ ...a, claims: 100 }])), /damaged/, 'more comes out than promised');
  await assert.rejects(unzip(zip([{ ...a, claims: hello.length + 1 }])), /damaged/, 'less comes out');
  await assert.rejects(unzip(zip([{ ...a, method: 0, claims: 5 }])), /damaged/);
  const whole = zip([a]);
  await assert.rejects(unzip(whole.slice(0, whole.size - 30)), /damaged/, 'cut short');
  await assert.rejects(unzip(whole.slice(40)), /damaged/, 'missing its start');
  const bytes = new Uint8Array(await whole.arrayBuffer());
  bytes.fill(0xff, 45, 60);
  await assert.rejects(unzip(new Blob([bytes])), /damaged/, 'scrambled');
});
