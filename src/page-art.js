// The drawing at the top of a project page. A swarm streams in from the
// right and settles into it, left to right, then keeps a faint shimmer.
// Each drawing is strokes in a 160 x 48 space, y down, stretched over the
// canvas; which one is drawn comes from <canvas class="art" data-art="...">.

import { TAU, line, path, box, arc, sample } from './strokes.js';
import { beeTone } from './tone.js';

const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), head = (turn) => line(x2, y2, x2 - Math.cos(a + turn) * 2.6, y2 - Math.sin(a + turn) * 2.6);
  return [line(x1, y1, x2, y2), head(0.5), head(-0.5)];
};
const rows = (x, y, widths, gap = 4) => widths.map((w, i) => line(x, y + i * gap, x + w, y + i * gap));

const ART = {
  // her message, the session that answers, two jobs at most, the CRM they write to
  crm: [
    ...box(6, 10, 42, 38, 1.3), ...rows(11, 17, [24, 18, 22, 12]),
    ...arrow(42, 24, 58, 24), arc(68, 24, 9, 0, TAU, 1.4), arc(68, 24, 3, 0, TAU, 2),
    ...arrow(77, 20, 96, 11), ...arrow(77, 28, 96, 37),
    ...box(96, 4, 122, 18, 1.2), ...rows(100, 9, [16, 11]), ...box(96, 30, 122, 44, 1.2), ...rows(100, 35, [14, 17]),
    ...arrow(122, 11, 138, 20), ...arrow(122, 37, 138, 28),
    ...box(138, 14, 154, 34, 1.3), line(138, 20, 154, 20), line(138, 27, 154, 27),
  ],
  // an envelope, a calendar and a list: three things behind one conversation
  donna: [
    ...box(10, 10, 46, 38, 1.3), ...path([[10, 10], [28, 26], [46, 10]]),
    ...box(62, 8, 98, 40, 1.3), line(62, 15, 98, 15, 1.3), line(70, 5, 70, 11), line(90, 5, 90, 11),
    ...[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => arc(69 + c * 7.4, 21 + r * 6.4, 0.9, 0, TAU, 2))),
    ...[0, 1, 2].flatMap((r) => [...box(116, 11 + r * 10, 121, 16 + r * 10), line(126, 13.5 + r * 10, 150 - r * 6, 13.5 + r * 10)]),
    ...path([[117, 13.5], [118.5, 15], [120.5, 12]]),
    line(28, 44, 133, 44, 0.6), line(28, 38, 28, 44, 0.6), line(80, 40, 80, 44, 0.6), line(133, 40, 133, 44, 0.6),
  ],
  // the internet, the reverse proxy, three apps, the repository behind each
  monitoring: [
    arc(12, 26, 5), arc(19, 21, 6), arc(26, 26, 5), line(9, 30, 29, 30),
    ...arrow(32, 25, 46, 25), ...box(46, 18, 64, 32, 1.4), arc(51, 25, 0.9, 0, TAU, 2), arc(55, 25, 0.9, 0, TAU, 2), arc(59, 25, 0.9, 0, TAU, 2),
    line(64, 25, 76, 25), line(76, 9, 76, 41),
    ...[9, 25, 41].flatMap((y) => [
      ...arrow(76, y, 90, y), ...box(90, y - 6, 112, y + 6, 1.3), ...rows(94, y - 2, [12, 8]),
      line(112, y, 134, y, 0.6), arc(141, y, 4.5, 0, TAU, 1.2), arc(141, y, 1.4, 0, TAU, 2),
    ]),
  ],
  // peers, each linked to its neighbours and the ones beyond, nothing in the middle
  p2p: (() => {
    const peers = [[10, 12], [34, 37], [58, 10], [82, 38], [106, 11], [130, 37], [151, 13]];
    return [
      ...peers.flatMap(([x, y]) => [arc(x, y, 3.6, 0, TAU, 1.4), arc(x, y, 1.2, 0, TAU, 2)]),
      ...peers.flatMap((p, i) => [1, 2].flatMap((d) => (peers[i + d] ? [line(...p, ...peers[i + d], d === 1 ? 1 : 0.5)] : []))),
    ];
  })(),
  // a client, the proxy, three backends: two answering, one down
  proxy: [
    ...box(6, 17, 26, 31, 1.3), ...rows(10, 22, [12, 8]),
    ...arrow(26, 24, 44, 24), ...box(44, 14, 68, 34, 1.4), arc(56, 24, 5, 0, TAU, 1.2), arc(56, 24, 1.4, 0, TAU, 2),
    line(68, 24, 84, 24), line(84, 9, 84, 39),
    ...[9, 24, 39].flatMap((y) => [...arrow(84, y, 100, y), ...box(100, y - 6, 128, y + 6, 1.3), ...rows(104, y - 2, [14, 9])]),
    arc(138, 9, 1.6, 0, TAU, 2), arc(138, 24, 1.6, 0, TAU, 2), line(134, 35, 142, 43, 1.4), line(142, 35, 134, 43, 1.4),
  ],
  // the spreadsheet, a column per language, and the screen that reads from it
  translator: [
    ...box(8, 6, 62, 42, 1.3), line(8, 14, 62, 14, 1.3), line(26, 6, 26, 42), line(44, 6, 44, 42),
    ...[0, 1, 2].map((c) => line(11 + c * 18, 10, 20 + c * 18, 10, 2)),
    ...[0, 1, 2, 3].flatMap((r) => [10, 8, 11].map((w, c) => line(11 + c * 18, 20 + r * 6, 11 + c * 18 + w, 20 + r * 6))),
    ...arrow(64, 24, 82, 24),
    ...box(86, 6, 152, 42, 1.2), line(92, 13, 122, 13, 2),
    ...box(92, 19, 146, 27), line(97, 23, 126, 23), ...box(92, 31, 146, 39), line(97, 35, 118, 35),
  ],
  // a T-shirt, and the code you show at the door to collect it
  dengoclub: [
    ...path([[40, 12], [52, 6], [58, 10], [66, 10], [72, 6], [84, 12], [92, 22], [84, 27], [80, 22], [80, 44], [44, 44], [44, 22], [40, 27], [32, 22], [40, 12]], 1.3),
    ...path([[54, 7], [58, 13], [66, 13], [70, 7]], 0.7), ...rows(54, 24, [16, 10]),
    ...box(112, 8, 148, 44, 1.2),
    ...[[116, 12], [136, 12], [116, 32]].flatMap(([x, y]) => [...box(x, y, x + 8, y + 8, 1.2), ...box(x + 2.5, y + 2.5, x + 5.5, y + 5.5, 2)]),
    ...[[128, 13], [128, 19], [131, 26], [138, 25], [143, 30], [128, 33], [134, 38], [141, 38], [129, 40]].flatMap(([x, y]) => box(x, y, x + 2.4, y + 2.4, 2)),
    ...arrow(94, 26, 108, 26),
  ],
  // a house, and the listing written about it
  magdaleal: [
    ...path([[16, 22], [42, 5], [68, 22]], 1.4), ...box(21, 22, 63, 44, 1.3),
    ...box(38, 31, 47, 44), ...box(26, 27, 34, 34), ...box(51, 27, 59, 34), line(55, 8, 55, 14), line(58, 8, 58, 16), line(55, 8, 58, 8),
    ...box(92, 6, 150, 44, 1.2), ...box(96, 10, 118, 26), ...path([[96, 26], [104, 17], [110, 22], [114, 18], [118, 26]], 0.7),
    ...rows(123, 12, [22, 16, 20, 10]), ...rows(96, 32, [50, 44, 30]),
    ...arrow(70, 28, 88, 28),
  ],
  // a front page: masthead, a lead story with its picture, columns of text
  criacovilha: [
    ...box(20, 4, 140, 46, 1.2), line(20, 11, 140, 11, 1.3), line(26, 7.5, 62, 7.5, 2),
    ...box(26, 15, 70, 34), ...path([[26, 34], [40, 22], [50, 29], [58, 23], [70, 34]], 0.7), arc(61, 20, 2),
    ...rows(26, 38, [44, 36]), ...rows(76, 16, [58, 52, 56, 40]), line(76, 34, 134, 34, 0.5), ...rows(76, 38, [26, 22]), ...rows(108, 38, [26, 18]),
  ],
};

const W = 160, H = 48, RAMP = '.:-=+*x#%$', COUNT = 2600, FLIGHT = 1.1, STAGGER = 1.3;

// cell: the height of a glyph, in px
export function drawArt(canvas, cell = 9) {
  const strokes = ART[canvas.dataset.art];
  if (!strokes) return;
  const CH = cell, CW = (cell * 5) / 9;
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0, height = 0, bees = [];

  function fit() {
    const dpr = Math.min(devicePixelRatio, 2);
    ({ width, height } = canvas.getBoundingClientRect());
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the drawing keeps its proportions, centred in the canvas
    const k = Math.min(width / W, height / H), ox = (width - W * k) / 2, oy = (height - H * k) / 2;
    bees = sample(strokes, COUNT).map(([x, y]) => ({
      x: ox + x * k, y: oy + y * k,
      // leftmost lands first, so the drawing is laid from the left
      wait: (x / W) * STAGGER + Math.random() * 0.25, from: Math.random() * height, phase: Math.random() * TAU,
    }));
  }

  let begun = 0, last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    begun ||= now;
    const t = (now - begun) / 1000, settled = t > STAGGER + FLIGHT + 0.4;
    if (settled && now - last < 110) return; // once it has landed, a slow shimmer is enough
    last = now;
    ctx.clearRect(0, 0, width, height);
    const crowd = new Map();
    for (const b of bees) {
      const k = still ? 1 : Math.min(1, Math.max(0, (t - b.wait) / FLIGHT));
      if (k <= 0) continue;
      const e = 1 - (1 - k) ** 3, air = Math.sin(e * Math.PI);
      const x = width + 20 + (b.x - width - 20) * e + Math.sin(t * 7 + b.phase) * (air * 14 + 0.6);
      const y = b.from + (b.y - b.from) * e + Math.cos(t * 6 + b.phase * 1.7) * (air * 14 + 0.6);
      if (x < 0 || y < 0) continue;
      const key = Math.floor(x / CW) + Math.floor(y / CH) * 4096;
      crowd.set(key, (crowd.get(key) ?? 0) + 1);
    }
    ctx.font = `500 ${CH / 1.12}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = beeTone();
    for (const [key, n] of crowd) ctx.fillText(RAMP[Math.min(RAMP.length, n * 2) - 1], (key % 4096) * CW, Math.floor(key / 4096) * CH);
  }

  fit();
  addEventListener('resize', fit);
  // it is built when it comes into view, not before
  new IntersectionObserver(([seen], eye) => {
    if (!seen.isIntersecting) return;
    eye.disconnect();
    document.fonts.load('500 16px "IBM Plex Mono"').finally(() => requestAnimationFrame(frame));
  }, { threshold: 0.3 }).observe(canvas);
}
