import { tone } from './tone.js';

// A second, separate swarm that exists only while a detail pop-up is open.
// It pours out of whatever was clicked, settles into a frame around the
// pop-up and keeps circling it, then scatters and is gone. Some pop-ups also
// give it a drawing to build inside. Drawn on its own 2D canvas so it stays
// sharp above the blurred page.

const COUNT = 6400;
const ACTORS = 900;              // and how many fill the blocks that move, when it is a story (stories.js)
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
  let drawing = null; // { points: [[x, y]], live?() -> [[x, y, w, h]], clip: [top, bottom] } on screen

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

    const t = now / 1000, crowd = new Map(), bright = new Map();
    const drawers = drawing?.points.length ?? 0, blocks = drawing?.live?.();
    for (let i = 0; i < COUNT; i++) {
      const b = bees[i];
      // staggered: the first bees are on the frame while the last are still leaving
      const k = Math.min(1, Math.max(0, (amount - b.delay * 0.45) / 0.55));
      if (k <= 0) continue;
      const e = k * k * (3 - 2 * k);
      let fx, fy, into = crowd;
      if (drawing && i < drawers) [fx, fy] = drawing.points[i % drawing.points.length];
      else if (blocks && i < drawers + ACTORS) {
        // an actor: stays with its block, a little late, so a block that moves strings out behind itself
        const [x, y, w, h] = blocks[i % blocks.length], lag = goal ? 1 - Math.exp(-dt * (9 + b.slot * 14)) : 0;
        const tx = x + ((b.slot * 97) % 1) * w, ty = y + ((b.phase * 31) % 1) * h;
        fx = b.x = (b.x ?? tx) + (tx - (b.x ?? tx)) * lag;
        fy = b.y = (b.y ?? ty) + (ty - (b.y ?? ty)) * lag;
        into = bright;
      } else [fx, fy] = onFrame(b.slot + t * b.drift, b.out);
      // the pop-up may be scrolled: what is out of its sight is not drawn over its frame
      if (drawing && i < drawers + (blocks ? ACTORS : 0) && (fy < drawing.clip[0] || fy > drawing.clip[1])) continue;
      const buzz = (1 - e) * 60 + 1.5;
      // opening they come from the clicked spot; closing they scatter outwards from the frame
      const fromX = goal ? origin[0] : fx + Math.cos(b.away) * 260;
      const fromY = goal ? origin[1] : fy + Math.sin(b.away) * 260;
      const x = fromX + (fx - fromX) * e + Math.sin(t * 7 + b.phase) * buzz;
      const y = fromY + (fy - fromY) * e + Math.cos(t * 6 + b.phase * 1.7) * buzz;
      if (x < 0 || y < 0) continue;
      const key = Math.floor(x / CW) + Math.floor(y / CH) * 4096;
      into.set(key, (into.get(key) ?? 0) + 1);
    }
    ctx.font = `500 ${CH / 1.12}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = tone();
    for (const [cells, alpha] of [[crowd, blocks ? 0.5 : 0.72], [bright, 1]]) {
      ctx.globalAlpha = alpha;
      for (const [key, n] of cells) {
        if (cells === crowd && bright.has(key)) continue;
        ctx.fillText(RAMP[Math.min(RAMP.length, n * 2) - 1], (key % 4096) * CW, Math.floor(key / 4096) * CH);
      }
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
      for (const b of bees) b.x = b.y = undefined;
      goal = 1;
      fit();
      if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
    },
    close() { goal = 0; },
    move(box, picture = null) { rect = box; drawing = picture; fit(); },
  };
}
