import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractHrefs, extractIds, validateInternalLinks } from '../scripts/validate-links.mjs';

test('extractIds and extractHrefs parse double and single quoted attributes', () => {
  const html = `
    <section id="results"><a href="/isaac-rl/">Isaac-RL</a></section>
    <div id='tab-demo'><a class="btn" href='/coffeeshop/#results'>Results</a></div>
  `;
  assert.deepEqual([...extractIds(html)], ['results', 'tab-demo']);
  assert.deepEqual(extractHrefs(html), ['/isaac-rl/', '/coffeeshop/#results']);
});

test('validateInternalLinks passes valid routes, anchors, static files and external URLs', () => {
  const pages = new Map([
    [
      '/',
      '<section id="research"><a href="/coffeeshop/#results">Results</a><a href="#research">Top</a><a href="/resume.pdf">PDF</a><a href="https://github.com/ConnorMRyan">GH</a><a href="mailto:test@example.com">Mail</a></section>',
    ],
    ['/coffeeshop/', '<section id="results"><a href="/isaac-rl/">Isaac-RL</a></section>'],
    ['/isaac-rl/', '<main id="main"></main>'],
  ]);
  const errors = validateInternalLinks(pages, (p) => p === '/resume.pdf');
  assert.deepEqual(errors, []);
});

test('validateInternalLinks catches missing routes, missing #fragments, and relative paths', () => {
  const pages = new Map([
    [
      '/',
      '<a href="/missing/">Missing</a><a href="/coffeeshop/#missing-anchor">Bad anchor</a><a href="relative/path">Rel</a>',
    ],
    ['/coffeeshop/', '<section id="results"></section>'],
  ]);
  const errors = validateInternalLinks(pages);
  assert.equal(errors.length, 3);
  assert.match(errors[0], /\/missing\//);
  assert.match(errors[1], /missing-anchor/);
  assert.match(errors[2], /relative\/path/);
});
