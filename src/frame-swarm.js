import { tone } from './tone.js';

// A second, separate swarm that exists only while a detail pop-up is open.
// It pours out of whatever was clicked, settles into a frame around the
// pop-up and keeps circling it, then scatters and is gone. Some pop-ups also
// give it a drawing to build inside. Drawn on its own 2D canvas so it stays
// sharp above the blurred page.

const COUNT = 6400;
const DRAWERS = 3000;            // how many of them build the drawing, when there is one
const COURIERS = 260;            // and how many run its routes, when it has any
const CW = 5, CH = 9;            // glyph cell, CSS px (same grid as the main cloud)
const RAMP = '.:-=+*x#%$';       // sparse to crowded

export function createFrameSwarm(canvas) {
  const ctx = canvas.getContext('2d');
  // each bee: where on the frame it belongs, how far out, when it leaves, how it wobbles
  const bees = Array.from({ length: COUNT }, () => ({
    slot: Math.random(), out: Math.random() * 11, delay: Math.random(), phase: Math.random() * 6.283,
    drift: 0.004 + Math.random() * 0.012, away: Math.random() * 6.283,
  }));
  let rect = null, origin = [0, 0], amount = 0, goal = 0, running = false, last = 0;
  let drawing = null; // { points: [[x, y]], paths: [[[x, y]]] } on screen

  function fit() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // A point `slot` of the way round the frame, `out` px outside it.
  function onFrame(slot, out) {
    const w = rect.width + 20, h = rect.height + 20, x = rect.x - 10, y = rect.y - 10;
    let d = (((slot % 1) + 1) % 1) * (w + h) * 2;
    if (d < w) return [x + d, y - out];
    if ((d -= w) < h) return [x + w + out, y + d];
    if ((d -= h) < w) return [x + w - d, y + h + out];
    return [x - out, y + h - (d - w)];
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    amount += (goal - amount) * (1 - Math.exp(-dt * 3.2));
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (goal === 0 && amount < 0.01) { running = false; return; }

    const t = now / 1000, crowd = new Map();
    for (let i = 0; i < COUNT; i++) {
      const b = bees[i];
      // staggered: the first bees are on the frame while the last are still leaving
      const k = Math.min(1, Math.max(0, (amount - b.delay * 0.45) / 0.55));
      if (k <= 0) continue;
      const e = k * k * (3 - 2 * k);
      let fx, fy;
      if (drawing && i < DRAWERS) [fx, fy] = drawing.points[i % drawing.points.length];
      else if (drawing?.paths.length && i < DRAWERS + COURIERS) {
        // a courier: runs one route end to end, over and over
        const route = drawing.paths[i % drawing.paths.length];
        [fx, fy] = route[Math.floor(((t * 0.3 + b.slot) % 1) * route.length)];
      } else [fx, fy] = onFrame(b.slot + t * b.drift, b.out);
      const buzz = (1 - e) * 60 + 1.5;
      // opening they come from the clicked spot; closing they scatter outwards from the frame
      const fromX = goal ? origin[0] : fx + Math.cos(b.away) * 260;
      const fromY = goal ? origin[1] : fy + Math.sin(b.away) * 260;
      const x = fromX + (fx - fromX) * e + Math.sin(t * 7 + b.phase) * buzz;
      const y = fromY + (fy - fromY) * e + Math.cos(t * 6 + b.phase * 1.7) * buzz;
      if (x < 0 || y < 0) continue;
      const key = Math.floor(x / CW) + Math.floor(y / CH) * 4096;
      crowd.set(key, (crowd.get(key) ?? 0) + 1);
    }
    ctx.font = `500 ${CH / 1.12}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = tone();
    ctx.globalAlpha = 0.72;
    for (const [key, n] of crowd) {
      ctx.fillText(RAMP[Math.min(RAMP.length, n * 2) - 1], (key % 4096) * CW, Math.floor(key / 4096) * CH);
    }
    requestAnimationFrame(frame);
  }

  return {
    // box: the pop-up's rect; from: [x, y] on screen where the swarm pours out;
    // picture: optional drawing for part of the swarm to build, in screen px
    open(box, from, picture = null) {
      rect = box;
      origin = from;
      drawing = picture;
      goal = 1;
      fit();
      if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
    },
    close() { goal = 0; },
    move(box, picture = null) { rect = box; drawing = picture; fit(); },
  };
}
