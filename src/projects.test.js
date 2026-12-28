import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PROJECTS } from './projects.js';

test('the project cards match the list on the home page, and every one has its page', () => {
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const listed = [...home.matchAll(/data-open="(\w+)"><strong>(.*?)<\/strong> <span>(.*?)<\/span><\/button><\/li>/g)].map((m) => m.slice(1));
  assert.deepEqual(PROJECTS, listed);
  assert.deepEqual(PROJECTS.map(([slug]) => `${slug}.html`).sort(), readdirSync(new URL('../projects', import.meta.url)).sort());
});
