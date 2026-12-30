import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PROJECTS } from './projects.js';
import { FIGURES } from './figures.js';
import { stories } from './stories.js';

test('the project cards match the list on the home page, and every one has its page', () => {
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const listed = [...home.matchAll(/data-open="(\w+)"><strong>(.*?)<\/strong> <span>(.*?)<\/span><\/button><\/li>/g)].map((m) => m.slice(1));
  assert.deepEqual(PROJECTS, listed);
  assert.deepEqual(PROJECTS.map(([slug]) => `${slug}.html`).sort(), readdirSync(new URL('../projects', import.meta.url)).sort());
});

test('every project pop-up has a demo: a recording that exists, or a drawing that does', () => {
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const media = readdirSync(new URL('../public/media', import.meta.url));
  for (const [slug] of PROJECTS) {
    const [, tag, src, figure] = home.match(new RegExp(`data-pop="${slug}">\\s*(?:<div>\\s*)?<(video|div)(?: src="./media/(.*?)")?(?: class="figure" data-figure="(\\w+)")?`));
    assert.ok(tag === 'video' ? media.includes(src) : FIGURES[figure]?.strokes.length, slug);
  }
});

test('a story keeps its blocks on the stage, and the same number of them, all the way round', () => {
  for (const [name, { live, rest }] of Object.entries(stories)) {
    const n = live(rest).blocks.length;
    for (let s = 0; s < 40; s += 0.05) {
      const { blocks, say } = live(s);
      assert.equal(blocks.length, n, name);
      assert.ok(say && blocks.every(([x, y, w, h]) => x >= 0 && y >= 0 && w >= 0 && h >= 0 && x + w <= 160 && y + h <= 90), `${name} at ${s}`);
    }
  }
});

test('the sitemap lists the home page and every project, at the address each page gives as its own', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const pages = ['index.html', ...PROJECTS.map(([slug]) => `projects/${slug}.html`)];
  const own = pages.map((page) => read(page).match(/rel="canonical" href="(.*?)"/)[1]);
  assert.deepEqual([...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).sort(), own.sort());
});

test('the tree on the 404 page lists every project, and only sections the home page has', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const lost = read('public/404.html');
  assert.deepEqual([...lost.matchAll(/href="\/projects\/(\w+)\.html">\1</g)].map((m) => m[1]), PROJECTS.map(([slug]) => slug));
  for (const [, id] of lost.matchAll(/href="\/#([\w-]+)"/g)) assert.ok(read('index.html').includes(`id="${id}"`), id);
});
