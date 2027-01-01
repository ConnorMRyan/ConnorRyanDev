import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const data = JSON.parse(readFileSync(new URL('../src/data/blueprint.json', import.meta.url), 'utf8'));

test('the scale turns the sample plan into its real size', () => {
  const xs = data.layers.Walls.flatMap((l: number[]) => [l[0], l[2]]);
  const ys = data.layers.Walls.flatMap((l: number[]) => [l[1], l[3]]);
  assert.equal((Math.max(...xs) - Math.min(...xs)) / data.pointsPerFoot, 40);
  assert.equal((Math.max(...ys) - Math.min(...ys)) / data.pointsPerFoot, 26);
});
