// Drawings the pop-up's swarm builds inside a detail: each is strokes in a
// 160 x 90 space, y down, stretched over the pop-up's .figure box. The ones that
// move, step by step, are in stories.js.

import { line, box, sample } from './strokes.js';
import { stories } from './stories.js';

export const FIGURE_W = 160, FIGURE_H = 90;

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
};

export const FIGURES = { grades, ...stories };
export const drawFigure = (figure, n) => sample(figure.strokes, n);
