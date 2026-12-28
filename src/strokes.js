// 2D drawing primitives for shapes that are drawn rather than modelled.
// A stroke is { len, at(t) -> [x, y], group? }; `sample` lays points down
// evenly along a list of them, which reads far cleaner in glyphs than random
// scatter. `weight` packs more points onto a stroke.

export const TAU = Math.PI * 2;

export const line = (x1, y1, x2, y2, weight = 1) => ({
  len: Math.hypot(x2 - x1, y2 - y1) * weight,
  at: (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t],
});

export const path = (pts, weight) => pts.slice(1).map((p, i) => line(...pts[i], ...p, weight));

export const box = (x1, y1, x2, y2, weight) => path([[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]], weight);

export const arc = (cx, cy, r, from = 0, to = TAU, weight = 1) => ({
  len: Math.abs(to - from) * r * weight,
  at: (t) => [cx + Math.cos(from + (to - from) * t) * r, cy + Math.sin(from + (to - from) * t) * r],
});

// a hanging cable from a to b, pulled towards mid
export const sag = (a, mid, b, weight = 1) => ({
  len: (Math.hypot(mid[0] - a[0], mid[1] - a[1]) + Math.hypot(b[0] - mid[0], b[1] - mid[1])) * weight,
  at: (t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * mid[k] + t * t * b[k]),
});

// A black-and-white picture as a stroke: points only where it is lit. `grid`
// is gw x gh bytes, row-major from the top; it is drawn into the box
// x..x+w, y..y+h with y up. `len` is its share of the point budget.
export function image(grid, gw, gh, x, y, w, h, len) {
  const lit = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] > 127) lit.push(i);
  return {
    len,
    at: (t) => {
      const i = lit[Math.min(lit.length - 1, Math.floor(t * lit.length))];
      // spread the points of one pixel across it
      const ox = (t * 7919) % 1, oy = (t * 104729) % 1;
      return [x + (((i % gw) + ox) / gw) * w, y + h - ((Math.floor(i / gw) + oy) / gh) * h];
    },
  };
}

// n points spread evenly over the strokes, as [x, y, group].
export function sample(strokes, n) {
  const total = strokes.reduce((s, k) => s + k.len, 0);
  const points = [];
  let i = 0, before = 0;
  for (let p = 0; p < n; p++) {
    const d = ((p + 0.5) / n) * total;
    while (d > before + strokes[i].len) before += strokes[i++].len;
    points.push([...strokes[i].at((d - before) / strokes[i].len), strokes[i].group ?? 0]);
  }
  return points;
}
