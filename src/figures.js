// Drawings the pop-up's swarm builds inside a detail: each is strokes in a
// 160 x 90 space, y down, stretched over the pop-up's .figure box. `paths`
// are routes that couriers run along on top of the drawing.

import { line, box, sample } from './strokes.js';

export const FIGURE_W = 160, FIGURE_H = 90;

const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), head = (turn) => line(x2, y2, x2 - Math.cos(a + turn) * 3, y2 - Math.sin(a + turn) * 3);
  return [line(x1, y1, x2, y2), head(0.5), head(-0.5)];
};
const route = (x1, y1, x2, y2) => Array.from({ length: 24 }, (_, i) => [x1 + ((x2 - x1) * i) / 23, y1 + ((y2 - y1) * i) / 23]);

// The release pipeline: dev, release candidate, stable. The stage names are
// HTML laid over the boxes (see .figure in index.html).
const STAGES = [[8, 48], [60, 100], [112, 152]]; // x-extent of each box; all sit on y 33..57
const release = {
  strokes: [
    ...STAGES.flatMap(([x1, x2]) => box(x1, 33, x2, 57, 1.4)),
    ...arrow(48, 45, 60, 45), ...arrow(100, 45, 112, 45),
  ],
  // couriers only run between the boxes, so the stage names inside stay readable
  paths: [route(48, 45, 60, 45), route(100, 45, 112, 45)],
};

// Six course marks out of 20 as bars, with the degree's median as a dashed line.
const bar = (x, mark) => {
  const top = 78 - (mark / 20) * 60;
  return [...box(x, top, x + 14, 78, 1.3), ...Array.from({ length: Math.floor((78 - top) / 4) }, (_, k) => line(x, top + 4 + k * 4, x + 14, top + 4 + k * 4, 0.5))];
};
const grades = {
  strokes: [
    line(16, 78, 144, 78, 1.3),
    ...[20, 19, 19, 19, 19, 19].flatMap((mark, k) => bar(22 + k * 20, mark)),
    ...Array.from({ length: 13 }, (_, k) => line(16 + k * 10, 30, 22 + k * 10, 30)), // median 16
  ],
  paths: [],
};

export const FIGURES = { release, grades };
export const drawFigure = (figure, n) => sample(figure.strokes, n);
