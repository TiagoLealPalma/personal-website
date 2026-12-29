import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from './shapes.js';
import { FIGURES, drawFigure, FIGURE_W, FIGURE_H } from './figures.js';

test('every shape yields n finite points', () => {
  const n = 500;
  for (const { make } of SHAPES) {
    const { positions: pts, groups } = make(n);
    assert.equal(pts.length, n * 3, make.name);
    assert.equal(groups.length, n, make.name);
    assert.ok(pts.every((v) => Number.isFinite(v) && Math.abs(v) < 100), make.name);
  }
});

test('shapes are deterministic', () => {
  for (const { make } of SHAPES) assert.deepEqual(make(50), make(50), make.name);
});

test('every pop-up figure stays inside its box', () => {
  const inside = ([x, y]) => x >= 0 && x <= FIGURE_W && y >= 0 && y <= FIGURE_H;
  for (const [name, figure] of Object.entries(FIGURES)) {
    assert.equal(drawFigure(figure, 400).length, 400, name);
    assert.ok(drawFigure(figure, 400).every(inside), name);
  }
});

test('the name fits on two lines: same letters, half as wide', () => {
  const xs = SHAPES[0].make(4000, true).positions.filter((_, i) => i % 3 === 0), ys = SHAPES[0].make(4000, true).positions.filter((_, i) => i % 3 === 1);
  assert.ok(Math.max(...xs) <= 2.9 && Math.min(...xs) >= -2.9 && Math.max(...ys) <= 1.44 && Math.min(...ys) >= -1.44);
});
