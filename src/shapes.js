// Every shape is the same number of points: point i of one shape travels to
// point i of the next, which is what makes the morph one continuous cloud.

import { TAU, line, path, box, arc, sag, image, sample } from './strokes.js';
import { CHARGER, CHARGER_W, CHARGER_H } from './charger-data.js';
import { TUNE } from './tune.js';

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// parts: [weight, sampler(rnd) -> [x, y, z, group?]]. Points sharing a group
// id light up together when that part of the shape is hovered.
function build(n, seed, parts) {
  const rnd = mulberry32(seed);
  const total = parts.reduce((s, p) => s + p[0], 0);
  const out = new Float32Array(n * 3), groups = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let pick = rnd() * total;
    let part = parts[parts.length - 1];
    for (const p of parts) {
      if (pick < p[0]) { part = p; break; }
      pick -= p[0];
    }
    const [x, y, z, g = 0] = part[1](rnd);
    out.set([x, y, z], i * 3);
    groups[i] = g;
  }
  return { positions: out, groups };
}

const pickOf = (r, n) => Math.min(n - 1, Math.floor(r() * n));

/* ---------- the shapes ---------- */

// The name as a one-line block-letter banner. Every lit cell is packed
// solid with points, so at rest it reads as plain static lettering.
const FONT = {
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
};
// A font cell is exactly 2 glyphs wide and 1 tall on screen (see `banner`),
// and glyphs are 5:9, hence the 0.9. Lined up like that, every glyph cell is
// either fully inside a stroke or fully outside, which is what makes it solid.
const TITLE = 'TIAGO PALMA', CELL_W = 0.2, CELL_H = CELL_W * 0.9;
const TITLE_W = 61 * CELL_W, TITLE_H = 7 * CELL_H; // 10 letters of 5, 8 gaps of 1, a space of 3
const titleCells = [...TITLE].flatMap((letter, i) => (FONT[letter] ?? []).flatMap((row, y) =>
  [...row].flatMap((on, x) => (on === '1'
    ? [[(i * 6 - (i > 5 ? 4 : 0) + x) * CELL_W - TITLE_W / 2, TITLE_H / 2 - (y + 1) * CELL_H]] : []))));
function title(n) {
  return build(n, 1, [[1, (r) => {
    const [x, y] = titleCells[pickOf(r, titleCells.length)];
    return [x + (0.03 + r() * 0.94) * CELL_W, y + (0.03 + r() * 0.94) * CELL_H, 0];
  }]]);
}

// A server cabinet in clean lines: a frame on feet and ten units, the
// detail all on the front face and just the outlines running back, so the
// far side never muddles the near one. Nine are machines, each with what you would see on its front:
// screws, status lights, a vent, a row of drive bays. The fourth is a patch
// panel, between my own work and the clients'. Each unit is its own group.
const W = 2.2, H = 4.8, D = 1.5, U = 10, uh = H / U, PATCH = 3;
const unitY = (u) => -H / 2 + uh * (u + 0.5);
// a flat stroke stood up in space: `to` maps its [a, b] to [x, y, z]
const lift = (to) => (stroke) => ({ ...stroke, at: (t) => to(...stroke.at(t)) });
const onFront = lift((x, y) => [x, y, D / 2]);
const onSide = (x) => lift((z, y) => [x, y, z]); // drawn as [depth, height]
const unit = (u) => {
  const y = unitY(u), h = uh * 0.39, dot = (x, dy = 0, r = 0.035) => arc(x, y + dy, r, 0, TAU, 2.5);
  const front = u === PATCH
    ? [-1, 1].flatMap((row) => Array.from({ length: 12 }, (_, k) => box(-0.8 + k * 0.14, y + row * 0.08 - 0.04, -0.72 + k * 0.14, y + row * 0.08 + 0.04)).flat())
    : [
      ...[0, 1, 2].map((k) => dot(-0.82 + k * 0.14)),                                    // status lights
      ...[-1, 0, 1].map((k) => line(-0.36, y + k * 0.09, 0.16, y + k * 0.09)),            // vent
      ...box(0.3, y - 0.14, 0.96, y + 0.14, 1.3),                                        // drive bays
      ...[1, 2, 3, 4].map((k) => line(0.3 + k * 0.132, y - 0.14, 0.3 + k * 0.132, y + 0.14)),
      ...[0, 1, 2, 3, 4].map((k) => line(0.33 + k * 0.132, y - 0.09, 0.4 + k * 0.132, y - 0.09, 2)), // a handle on each
    ];
  return [
    ...[...box(-W / 2, y - h, W / 2, y + h, 1.5), dot(-W / 2 + 0.08, 0, 0.02), dot(W / 2 - 0.08, 0, 0.02), ...front].map(onFront),
    ...[-1, 1].flatMap((side) => box(-D / 2, y - h, D / 2, y + h, 0.5).map(onSide(side * W / 2))),           // its two flanks
  ].map((stroke) => ({ ...stroke, group: u + 1 }));
};
const X = W / 2 + 0.14, TOP = H / 2 + 0.3, FOOT = -H / 2 - 0.12;
const cabinet = [
  ...[
    ...box(-X, FOOT, X, TOP, 1.8),
    ...[0, 1, 2, 3, 4, 5].map((k) => line(-0.5 + k * 0.2, H / 2 + 0.12, -0.38 + k * 0.2, H / 2 + 0.12)), // top vent
    ...[-1, 1].flatMap((side) => box(side * 0.95 - 0.16, FOOT - 0.14, side * 0.95 + 0.16, FOOT)),             // feet
  ].map(onFront),
  ...[-1, 1].flatMap((side) => box(-D / 2, FOOT, D / 2, TOP, 0.8).map(onSide(side * X))),
  ...[FOOT, TOP].map((y) => lift((x) => [x, y, -D / 2])(line(-X, 0, X, 0, 0.8))),                           // the back
  ...Array.from({ length: U }, (_, u) => unit(u)).flat(),
];
function rack(n) {
  const rnd = mulberry32(4);
  const positions = new Float32Array(n * 3), groups = new Float32Array(n);
  sample(cabinet, n).forEach(([x, y, z, group], i) => {
    positions.set([x + (rnd() - 0.5) * 0.012, y + (rnd() - 0.5) * 0.012, z], i * 3); // a hair of thickness
    groups[i] = group;
  });
  return { positions, groups };
}

/* ---------- how I got here: a deploy log, with a drawing behind two of its entries ---------- */

// The drawings are made with the ground on y = GROUND.
const GROUND = -2;
// a window with a cross in it
const pane = (x1, y1, x2, y2) => [
  ...box(x1, y1, x2, y2), line((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, 0.6), line(x1, (y1 + y2) / 2, x2, (y1 + y2) / 2, 0.6),
];

// a university: steps, six columns, pediment, a wing either side
const university = [
  line(-3.5, GROUND + 0.15, 3.5, GROUND + 0.15), line(-3.3, GROUND + 0.3, 3.3, GROUND + 0.3),
  ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].flatMap((x) => box(x - 0.15, GROUND + 0.3, x + 0.15, 0.7)),
  ...box(-3.05, 0.7, 3.05, 1.0, 1.3),
  ...path([[-3.25, 1.0], [0, 2.3], [3.25, 1.0]], 1.3), ...path([[-2.4, 1.12], [0, 2.02], [2.4, 1.12], [-2.4, 1.12]], 0.7),
  arc(0, 1.48, 0.22),
  ...box(-0.38, GROUND + 0.3, 0.38, -0.5),
  ...[-1, 1].flatMap((side) => [
    ...box(side * 3.3, GROUND, side * 5.1, 0.45, 1.2), line(side * 3.2, 0.6, side * 5.2, 0.6),
    ...[3.55, 4.35].flatMap((x) => [0, 1].flatMap((row) =>
      pane(side * x, -1.5 + row * 1.05, side * (x + 0.5), -0.85 + row * 1.05))),
  ]),
];

// An EV plugged into a SICHARGE D. The car is drawn in its own units (52
// long, 17 tall, wheels on y = 0), nose-first at the charger; the charger is
// line art traced from a product photo.
const CAR_X = -5.7, CAR_K = 0.158, FINE = 1;
const car = (x, y) => [CAR_X + x * CAR_K, GROUND + y * CAR_K];
const carPath = (pts, weight) => path(pts.map((p) => car(...p)), weight);
const carArc = (cx, cy, r, from, to, weight) => arc(...car(cx, cy), r * CAR_K, from, to, weight);
const wheel = (cx) => [
  carArc(cx, 3.4, 3.4, 0, TAU, 1.6), carArc(cx, 3.4, 3.0, 0, TAU, 1.6), carArc(cx, 3.4, 2.6, 0, TAU, 1.6),
  carArc(cx, 3.4, 1.9), carArc(cx, 3.4, 0.5, 0, TAU, 2),
  ...[0, 1, 2, 3, 4].map((k) => line(...car(cx, 3.4), ...car(cx + Math.cos(k * TAU / 5 + 0.3) * 1.9, 3.4 + Math.sin(k * TAU / 5 + 0.3) * 1.9), 0.8)),
];
const ARCH = [-0.28, Math.PI + 0.28];
const PORT = car(46, 8.2);
const charging = [
  ...carPath([[1, 2.2], [0.6, 5.5], [1.2, 8.6], [3, 9.8], [9, 10.6], [12, 12.4], [16, 14.4], [20, 15.3], [25, 15.7],
    [30, 15.5], [34, 14.5], [38, 12.6], [41.5, 10.8], [46, 9.9], [49.5, 9], [51.3, 7.6], [51.8, 5], [51.2, 2.4], [45.2, 2.2]], 1.4),
  carArc(41, 3.4, 4.36, ...ARCH, 1.2), line(...car(36.8, 2.2), ...car(14.7, 2.2), 1.4),
  carArc(10.5, 3.4, 4.36, ...ARCH, 1.2), line(...car(6.3, 2.2), ...car(1, 2.2), 1.4),
  ...wheel(10.5), ...wheel(41),
  ...carPath([[12.5, 10.9], [17.5, 14], [24.4, 14.7], [24.4, 10.9], [12.5, 10.9]]),
  ...carPath([[26, 10.9], [26, 14.7], [31, 14.5], [36, 12.7], [39.6, 10.9], [26, 10.9]]),
  line(...car(25.2, 10.9), ...car(25.2, 3), 0.7), line(...car(38.2, 10.7), ...car(37.2, 3), 0.7),
  line(...car(20, 9.6), ...car(22.2, 9.6), 1.5), line(...car(32, 9.6), ...car(34.2, 9.6), 1.5),
  ...carPath([[38.6, 11.1], [40, 11.9], [40.6, 11.1], [38.6, 11.1]]),
  ...carPath([[49.2, 8.5], [51.1, 7.5], [50.8, 6.8], [48.6, 7.6], [49.2, 8.5]], 1.5),
  arc(...PORT, 0.09, 0, TAU, 2),
  // tagged FINE: its lines sit too close together to be thickened like the rest
  { ...image(CHARGER, CHARGER_W, CHARGER_H, 2.9, GROUND, 2.5, 3.95, 34), group: FINE },
];
// drawn on its own, so it can be paid out from the charger to the car after the rest has landed
const HOLSTER_AT = [3.35, -0.2];
const cable = sag(HOLSTER_AT, [2.45, GROUND + 0.1], PORT);
// mirrored (`flip` -1) or not, then moved
const set = (strokes, flip, dx, dy) => strokes.map((s) => ({ ...s, at: (t) => { const [x, y] = s.at(t); return [dx + x * flip, dy + y]; } }));

// A deploy log: a vertical line with a status dot per entry, oldest on top.
// Three kinds of point carry an `alt`, a second place to be:
//  - a ring round each entry breathes out to a wider circle and back while that entry runs;
//  - the rest of the swarm waits out of sight to the right, held in reserve
//    for the second and third entries (group = entry + RESERVE). Hover the
//    entry and they fly in to a drawing at the right-hand edge of the screen,
//    half of it out of frame: `alt` is that drawing, with x measured from the edge;
//  - the charging cable (group = entry + 2 * RESERVE) is part of that drawing
//    but is paid out afterwards: its alt.z says how far along the cable a point is;
//  - once it is plugged in, a ring bursts from the charge port (group = entry + 3 *
//    RESERVE): alt is the port, and alt.z the direction each point leaves in.
const ENTRIES = [0.75, -0.7, -2.15], LIVE = 3;
export const RESERVE = 10;
export const FILL = 4; // a dot's inside is group FILL + its entry: lit only once that entry has passed (scene.js)
const CHARGING_AT = [-1, -0.33, -0.3]; // mirrored, so the charger is inboard and the car runs off the edge
export const HOLSTER = [CHARGING_AT[1] - HOLSTER_AT[0], CHARGING_AT[2] + HOLSTER_AT[1], 0];
function timeline(n) {
  const rnd = mulberry32(6);
  const positions = new Float32Array(n * 3), alt = new Float32Array(n * 3), groups = new Float32Array(n);
  const around = (y, r, a = rnd() * TAU) => [Math.cos(a) * r, y + Math.sin(a) * r, 0];
  let i = 0;
  const add = (count, place) => {
    for (let k = 0; k < count; k++, i++) {
      const [at, group = 0, out = at] = place(k);
      positions.set(at, i * 3);
      alt.set(out, i * 3);
      groups[i] = group;
    }
  };
  const some = (share) => Math.floor(n * share);
  add(some(0.1), () => [[0, ENTRIES[2] + rnd() * (ENTRIES[0] - ENTRIES[2]), 0]]);              // the line
  add(some(0.1), () => {                                                                       // a dot: its inside, and its rim
    const entry = 1 + pickOf(rnd, 3), small = entry === LIVE ? 0.7 : 1;
    return rnd() < 0.7 ? [around(ENTRIES[entry - 1], Math.sqrt(rnd()) * 0.05 * small), entry + FILL] : [around(ENTRIES[entry - 1], 0.09 * small), entry];
  });
  add(some(0.09), () => {                                                                      // a ring each that breathes while the entry runs
    const entry = 1 + pickOf(rnd, 3), a = rnd() * TAU;
    return [around(ENTRIES[entry - 1], 0.065, a), entry, around(ENTRIES[entry - 1], 0.17, a)];
  });
  const offstage = (y) => [22 + rnd() * 8, y + (rnd() - 0.5) * 3, 0];
  // the university's left half shows; the charger and the front half of the car
  const lead = some(0.02), burst = some(0.02);
  const drawings = [[2, set(university, 1, 0, -0.3), some(0.32)], [3, set(charging, ...CHARGING_AT), n - i - some(0.32) - lead - burst]];
  for (const [entry, strokes, count] of drawings) {
    const drawn = sample(strokes, count);
    // each point lands a little off its line, which is what gives the lines their thickness
    const off = (k) => (rnd() - 0.5) * (drawn[k][2] === FINE ? 0.022 : 0.075);
    add(count, (k) => [offstage(drawn[k][1]), entry + RESERVE, [drawn[k][0] + off(k), drawn[k][1] + off(k), 0]]);
  }
  const plugged = set([cable], ...CHARGING_AT)[0];
  const port = plugged.at(1);
  add(burst, (k) => [offstage(port[1]), LIVE + 3 * RESERVE, [port[0], port[1], (k / burst) * TAU]]);
  add(lead, (k) => { const [x, y] = plugged.at(k / lead); return [offstage(y), LIVE + 2 * RESERVE, [x + (rnd() - 0.5) * 0.075, y + (rnd() - 0.5) * 0.075, k / lead]]; });
  return { positions, groups, alt };
}

function scatter(n) {
  return build(n, 7, [[1, (r) => [(r() - 0.5) * 15, (r() - 0.5) * 9, (r() - 0.5) * 8]]]);
}

// Where a shape sits on a wide screen, as [x, y, scale] in world units.
const beside = (halfW) => [halfW * 0.3, 0, 1.12];        // right of the text, overlapping it
// Top left, where a page title goes, snapped to the glyph grid (`glyph` is
// the size of one glyph cell in world units; rows count up from the bottom).
const banner = (halfW, halfH, glyph) => {
  const s = (2 * glyph.w) / CELL_W;
  const left = -halfW + Math.round((0.16 * halfW) / glyph.w) * glyph.w;
  const bottom = -halfH + Math.round((1.4 * halfH - TITLE_H * s) / glyph.h) * glyph.h;
  return [left + (TITLE_W / 2) * s, bottom + (TITLE_H / 2) * s, s];
};
// down the left margin, under the heading; its entries are written to its right
const margin = (halfW) => [-halfW * 0.84 + 0.3, 0.3, 1];

// In page order: one per <section>.
//   spin    rotates fully (reads from any side); otherwise it sways, or with
//           `still` stays flat so text can sit on it
//   gain    brightness: below 1 where points are packed tight, well above to burn a shape solid
//   crisp   hard edges, for a shape that sits exactly on the glyph grid
//   solid   burnt in bright enough to be drawn in one chosen glyph (scene.js SOLID)
//   calm    the points hold dead still, so nothing gives the swarm away
//   attract the points lean towards the pointer, the more steeply the closer it is
//   entries the y of each entry of a log that main.js lays down one entry at a time
//   labels  parts you can point at: a box of `size` around `at` that lights
//           up its `group` on hover, captioned with `text` (or, with `copy`,
//           the contents of that element of the page); a link if `href`, or
//           with `pop` it opens the pop-up of that name

export const SHAPES = [
  { make: title, place: banner, gain: 6, crisp: true, solid: true, still: true, calm: true, rides: true, overText: true, labels: [] },
  // the projects: a machine each, own work on top, client work below
  { make: rack, place: (halfW) => [halfW * TUNE.rackX, 0, TUNE.rackScale], crisp: true, calm: true, get gain() { return TUNE.rackGain; }, labels: [
    [9, 'crm', 'Agentic CRM'], [8, 'donna', 'Donna'], [7, 'monitoring', 'Infrastructure monitoring'], [6, 'p2p', 'P2P torrent client'],
    [5, 'proxy', 'TCP load balancer'], [4, 'translator', 'Game translation layer'],
    [2, 'dengoclub', 'shop.dengoclub.pt'], [1, 'magdaleal', 'magdaleal.pt'], [0, 'criacovilha', 'criacovilha.pt'],
  ].map(([u, pop, text]) => ({ at: [0, unitY(u), D / 2], size: [W, uh * 0.8], group: u + 1, side: 'right', text, pop })) },
  // the text of each entry is the matching <li> of the page's own list (`copy`)
  { make: timeline, place: margin, inPlace: true, still: true, calm: true, attract: true, entries: ENTRIES, overText: true, gain: 0.35, labels: ENTRIES.map((y, k) => ({
    at: [0, y, 0], size: [0.5, 0.5], group: k + 1, side: 'right', entry: true, copy: `#timeline li:nth-child(${k + 1})`,
    ...(k > 0 && { pop: ['iscte', 'siemens'][k - 1] }),
  })) },
  { make: scatter, place: beside, spin: true, labels: [] },
];
