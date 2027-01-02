import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const d = JSON.parse(readFileSync(new URL('../src/data/zetastar.json', import.meta.url), 'utf8'));
const at = (t: number) => d.stats.filter((s: number[]) => s[0] <= t).at(-1);
const lost = (who: number, kind: string) => d.deaths.filter((x: unknown[]) => x[1] === who && x[4] === kind).length;

test('the replay page tells the game as it happened', () => {
  assert.deepEqual([at(343)[1], at(343)[3]], [975, 2550], 'outgunned at 5:42');
  const attack = d.chat.find((c: [number, string]) => c[1].includes('attack launched'))[0];
  assert.ok(at(attack)[1] < at(attack)[3], 'behind when it attacks');
  const overtakes = d.stats.filter((s: number[]) => s[1] < s[3]).at(-1)[0];
  assert.ok(overtakes < 380, 'ahead for good after 6:19');
  assert.deepEqual([at(421.5)[3], at(460)[3]], [2575, 500], 'the breakthrough');
  assert.equal(lost(1, 'worker') + lost(1, 'building'), 0);
  assert.equal(d.deaths.filter((x: unknown[]) => x[1] === 2 && x[5] === 'Nexus').length, 6);
  assert.equal(d.deaths.filter((x: [number, number]) => x[0] < 320 && x[1] === 1).length, 0);
  assert.equal(d.chat.filter((c: [number, string]) => c[0] < 320 && c[1].includes('defense engaged')).length, 4);
});

const loss = JSON.parse(readFileSync(new URL('../src/data/zetastar-terran.json', import.meta.url), 'utf8'));
const pathAt = (path: number[], t: number) => {
  let i = 0;
  while (i + 3 < path.length && path[i + 3] <= t) i += 3;
  return [path[i + 1], path[i + 2]];
};

test('the loss is told as it happened', () => {
  const value = (t: number) => loss.stats.filter((s: number[]) => s[0] <= t).at(-1);
  const gone = (kind: string, from: number, to: number) =>
    loss.deaths.filter((x: [number, number, number, number, string]) => x[1] === 1 && x[4] === kind && x[0] >= from && x[0] <= to).length;
  assert.ok(loss.chat.some((c: [number, string]) => Math.floor(c[0]) === 379 && c[1].includes('attack launched')));
  assert.ok(loss.stats.filter((s: number[]) => s[0] > 379 && s[0] < 571).every((s: number[]) => s[1] > s[3]), 'ahead for three minutes');
  assert.deepEqual([value(536)[1], value(536)[3]], [5850, 4700]);
  assert.deepEqual([value(565)[1], value(629)[1]], [5700, 1700]);
  assert.ok(gone('worker', 565, 629) > 30);
  assert.equal(loss.deaths.filter((x: [number, number, number, number, string, string]) => x[1] === 1 && x[5] === 'Nexus').length, 4);

  const fighting = loss.army.filter((u: [number, string, number | null, number[]]) =>
    u[0] === 1 && !['Observer', 'WarpPrism'].includes(u[1]) && u[3][0] <= 536 && (u[2] === null || u[2] > 536));
  const home = fighting.filter((u: [number, string, number | null, number[]]) => {
    const [x, y] = pathAt(u[3], 536);
    return x > 100 && y < 70;
  });
  assert.ok(home.length > fighting.length / 2, 'most of the army is at home');
  assert.ok(fighting.length - home.length >= 10, 'the rest is away');
});

test('army paths run forward in time and end where the unit died', () => {
  for (const game of [d, loss]) {
    for (const [, , end, path] of game.army) {
      for (let i = 3; i < path.length; i += 3) assert.ok(path[i] >= path[i - 3]);
      if (end !== null) assert.ok(Math.abs(path.at(-3) - end) <= 1);
    }
  }
});
