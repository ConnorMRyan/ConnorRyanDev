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
