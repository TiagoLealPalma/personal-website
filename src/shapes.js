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

// parts: [weight, sampler(rnd) -> [x, y, z, group?, alt?]]. Points sharing a group
// id light up together when that part of the shape is hovered; `alt` is a
// second triple a point carries, for the shader to move it by.
function build(n, seed, parts) {
  const rnd = mulberry32(seed);
  const total = parts.reduce((s, p) => s + p[0], 0);
  const out = new Float32Array(n * 3), groups = new Float32Array(n), alt = new Float32Array(n * 3);
  let moves = false;
  for (let i = 0; i < n; i++) {
    let pick = rnd() * total;
    let part = parts[parts.length - 1];
    for (const p of parts) {
      if (pick < p[0]) { part = p; break; }
      pick -= p[0];
    }
    const [x, y, z, g = 0, to] = part[1](rnd);
    out.set([x, y, z], i * 3);
    alt.set(to ?? [x, y, z], i * 3);
    moves ||= !!to;
    groups[i] = g;
  }
  return moves ? { positions: out, groups, alt } : { positions: out, groups };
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
// or on two lines, where one does not fit: the second word under the first
const STACK_W = 29 * CELL_W, STACK_H = 16 * CELL_H;
const stackedCells = titleCells.map(([x, y]) => [x, y, x + TITLE_W / 2 > 30 * CELL_W ? 1 : 0]).map(([x, y, second]) => [
  x + TITLE_W / 2 - STACK_W / 2 - second * 32 * CELL_W, y - TITLE_H / 2 + STACK_H / 2 - second * 9 * CELL_H]);
function title(n, stacked) {
  const cells = stacked ? stackedCells : titleCells;
  return build(n, 1, [[1, (r) => {
    const [x, y] = cells[pickOf(r, cells.length)];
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

// The Ponte 25 de Abril at night, as from the Lisbon docks: the near tower large on the
// right, the deck running away to the left to the far tower, the south bank and Cristo
// Rei on its hill. It is built in three dimensions, in metres, and seen through `see`, so
// its proportions are the bridge's own. The steel is barely drawn; what carries it is its
// lights, and scene.js keeps these moving:
//  - LAMP: a light is a clutch of points, half of them on its core and the rest thrown
//    round it as a halo, so it bleeds into the glyphs next to it. They share an alt:
//    [seed, warmth, power], and twinkle together on the seed;
//  - GLOW: a light's reflection, a streak down the water from under it: alt is [how far down the streak, warmth, power];
//  - SEA: the far shore's waterline, and under it rows of swell that widen and thin out towards the reader;
//  - STAR: a few, each a clutch of points on one glyph with four more round it, which show
//    only when it shines: alt is [its turn to be switched on, seed, 0 its core / 1 the cross round it].
export const SEA_Y = -2, SEA_DEPTH = 3.4;
const SKY = 13, CLEAR = 1.8; // the stars start CLEAR above the far shore and go up to SKY
export const STARS = 240;    // how many there are to switch on, across a sky wider than the screen
const LAMP = 1, SEA = 2, STAR = 3, GLOW = 4;
// The bridge: x along it from the near tower, y up from the water, z across it. The main span and
// a side span, the deck and the depth of its truss, a tower's height, and half the deck's width.
const MAIN = 1013, SIDE = 483, DECK = 70, TRUSS = 10, TALL = 190, HALF = 11;
// The eye: where it stands, how far it is turned off the bridge's axis (radians), its focal length
// in the shape's own units, and how far off the far shore is, which lands on SEA_Y.
const EYE = [-700, 105, 350], TURN = 0.23, FOCAL = 24.4, SHORE = 2400;
const depthOf = (x, z) => (x - EYE[0]) * Math.cos(TURN) - (z - EYE[2]) * Math.sin(TURN);
const see = (x, y, z) => [ // mirrored, so that the bridge runs away to the left, clear of the text
  (-FOCAL * ((x - EYE[0]) * Math.sin(TURN) + (z - EYE[2]) * Math.cos(TURN))) / depthOf(x, z),
  SEA_Y + FOCAL * ((y - EYE[1]) / depthOf(x, z) + EYE[1] / SHORE),
];
const NEAR = depthOf(0, 0); // how far off the near tower is: sizes are told against it
const beam = (a, b, weight) => line(...see(...a), ...see(...b), weight);
// f(from, to) for each of n steps from a to b
const run = (a, b, n, f) => Array.from({ length: n }, (_, i) => f(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n));
const FROM = -330, TO = 1900; // the stretch of deck that is drawn: from off the right of the screen to where it lands
const cableY = (x) => (x < 0 ? DECK + (TALL - DECK) * (1 + x / SIDE) ** 1.25
  : x > MAIN ? DECK + (TALL - DECK) * (1 - (x - MAIN) / SIDE) ** 1.25
    : DECK + 12 + (TALL - DECK - 12) * ((2 * x) / MAIN - 1) ** 2);
const gap = (y) => 12 - (3 * y) / TALL; // half the gap between a tower's legs, which lean in
const tower = (x) => [
  ...[-1, 1].map((k) => beam([x, 0, k * gap(0)], [x, TALL, k * gap(TALL)], 5)),
  ...[58, 82, 109, 136, 163, TALL].map((y) => beam([x, y, -gap(y)], [x, y, gap(y)], 2.5)),
  // crossed braces, panel by panel, with the gap the deck goes through left open
  ...[[12, 58], [82, 109], [109, 136], [136, 163], [163, TALL]].flatMap(([a, b]) => [-1, 1].map((k) => beam([x, a, -k * gap(a)], [x, b, k * gap(b)], 2.5))),
  ...[0, 12].map((y) => beam([x, y, -20], [x, y, 20], 2)), ...[-20, 20].map((z) => beam([x, 0, z], [x, 12, z])), // its pier
];
const STEEL = [
  ...tower(0), ...tower(MAIN),
  ...[-1, 1].flatMap((k) => [
    beam([FROM, DECK, k * HALF], [TO, DECK, k * HALF], 1.5), beam([FROM, DECK - TRUSS, k * HALF], [MAIN + SIDE, DECK - TRUSS, k * HALF]),
    ...[[FROM, 0], [0, MAIN], [MAIN, MAIN + SIDE]].flatMap(([a, b]) => run(a, b, 24, (x1, x2) => beam([x1, cableY(x1), k * HALF], [x2, cableY(x2), k * HALF], 1.5))),
    ...run(0, MAIN, 30, (_, x) => beam([x, DECK, k * HALF], [x, cableY(x), k * HALF], 0.5)).slice(0, -1),          // suspenders
    ...[-SIDE / 2, MAIN + SIDE / 2, MAIN + SIDE].map((x) => beam([x, 0, k * HALF], [x, DECK - TRUSS, k * HALF])), // piers
  ]),
  ...run(FROM, MAIN + SIDE, 91, (x1, x2) => [0, 1].map((k) => beam([x1, DECK - TRUSS * k, HALF], [x2, DECK - TRUSS * (1 - k), HALF], 0.4))).flat(), // the truss, on the side that faces us
];
// Cristo Rei, beyond the bridge's far end: where it stands on screen, and a metre of it there (some two
// and a half times what the eye would see, so that the glyphs can tell its pillars and its arms apart).
// A tall plinth of pillars that lean in and meet in an arch, a platform, and the figure on it, arms out level.
const CRISTO = see(2100, 110, 180), M = 0.022;
const figure = (pts, weight = 4) => path(pts.map(([x, y]) => [CRISTO[0] + x * M, CRISTO[1] + y * M]), weight);
// the far bank's skyline, in the shape's own units: low hills, then the high ground the bridge lands on
// (the deck meets it at about -2.3) which carries on past Cristo Rei's own hill; and a ridge behind it
const smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const low = (x) => SEA_Y + 0.34 + 0.1 * Math.sin(x * 0.7) + 0.06 * Math.sin(x * 1.9 + 1) + 0.03 * Math.sin(x * 4.3) + 0.37 * smooth((-1.5 - x) / 0.8) * smooth((x + 10) / 3);
const bank = (x) => low(x) + (CRISTO[1] - low(CRISTO[0])) * Math.exp(-(((x - CRISTO[0]) / 1.4) ** 2));
const ridge = (x) => SEA_Y + 0.55 + 0.12 * Math.sin(x * 0.33 + 2) + 0.05 * Math.sin(x * 0.9); // kept under the page's last line of text
const LEFT = -34, WIDTH = 52; // what the shore, the sea and the sky span: wider than any screen
const LAND = [
  ...run(LEFT, LEFT + WIDTH, 400, (x1, x2) => line(x1, bank(x1), x2, bank(x2))),
  ...run(LEFT, LEFT + WIDTH, 200, (x1, x2) => line(x1, ridge(x1), x2, ridge(x2), 0.35)).filter((_, k) => ridge(LEFT + (k * WIDTH) / 200) > bank(LEFT + (k * WIDTH) / 200) + 0.07),
  // the anchorage the cables come down to, a block against the hillside
  ...run(MAIN + SIDE, MAIN + SIDE + 60, 4, (x) => [-1, 1].map((k) => beam([x, 0, k * HALF], [x, DECK, k * HALF], 2))).flat(),
  ...[-1, 1].flatMap((k) => [
    ...figure([[k * 11, 0], [k * 7, 79]]), ...figure([[k * 8.7, 0], [k * 5.2, 72]]), ...figure([[k * 6.5, 0], [k * 3.5, 64], [0, 72]]), // a pillar, and its half of the arch
    ...figure([[k * 3.5, 82], [k * 2.6, 101]]),                                                                                         // the robe
  ]),
  ...figure([[-9, 79], [9, 79], [9, 82], [-9, 82], [-9, 79]]), ...figure([[0, 72], [0, 79]]),                                           // the platform
  ...figure([[0, 82], [0, 103]]), ...figure([[-13, 100], [13, 100]], 6), arc(CRISTO[0], CRISTO[1] + 106 * M, 2.4 * M, 0, TAU, 5),       // the figure, its arms, its head
];
// A light: [x, y, warmth (0 the page's ink, 1 gold), power, how far its halo reaches, the y of the
// water under it, how long its reflection is, seed]. One on the bridge shrinks and dims with distance:
// `fall` is how steeply, and steeper for those in a row, which close up as they recede.
const lampRnd = mulberry32(11);
const lamp = (x, y, z, power, reach = 0.07, fall = 2.2) => {
  const k = NEAR / depthOf(x, z);
  return [...see(x, y, z), 1, power * k ** fall, reach * k, see(x, 0, z)[1], 2.6 * k];
};
const seeded = (l) => [...l, lampRnd()];
const LAMPS = [-1, 1].flatMap((k) => [
  ...run(FROM, MAIN + SIDE, 79, (x) => lamp(x, cableY(x) + 2, k * HALF, 1.4)),                         // the necklace along each cable
  ...run(FROM, TO, 74, (x) => lamp(x, DECK + 3, k * HALF, 0.5, 0.05)),                                  // the deck
  ...[0, MAIN].flatMap((x) => [lamp(x, TALL + 6, k * gap(TALL), 3, 0.25, 1.2),                          // a tower's top, and the floodlights up its legs
    ...run(20, TALL, 12, (y) => lamp(x, y, k * gap(y), 0.2, 0.04, 1.2))]),
  lamp(MAIN + SIDE, DECK + 6, k * HALF, 2, 0.05, 1.2),                                                  // the anchorage
]).map(seeded);
// The town on the far bank, in clusters: [where, how wide, how bright, how many], one where the bridge
// lands, one up Cristo Rei's hill, the rest wherever. Thick by the water, thin up the slope, and dimmer there.
const TOWN = [
  ...[[-2.7, 0.9, 1, 34], [CRISTO[0], 1.9, 0.8, 44], ...Array.from({ length: 16 }, () => [LEFT + lampRnd() * WIDTH, 0.4 + 1.4 * lampRnd(), 0.3 + 0.9 * lampRnd(), 10 + Math.floor(lampRnd() * 25)]),
    [LEFT + WIDTH / 2, WIDTH / 2, 0.45, 90]].flatMap(([at, wide, bright, many]) => {
    const warm = 0.3 + 0.7 * lampRnd();
    return Array.from({ length: many }, () => {
      const x = at + (lampRnd() + lampRnd() - 1) * wide, up = lampRnd() ** 1.4;
      return [x, SEA_Y + 0.04 + up * 0.9 * (bank(x) - SEA_Y), Math.min(1, warm + 0.3 * lampRnd()), 0.7 * bright * (1 - 0.6 * up) * (0.3 + 0.7 * lampRnd()), 0.035, SEA_Y, 0.15 + 0.3 * bright];
    });
  }),
  // Cristo Rei, lit pale from its foot: faint up the pillars, brightest on the figure, and a haze round that
  ...[-1, 1].flatMap((k) => run(8, 78, 8, (y) => [CRISTO[0] + k * (8.8 - (3.2 * y) / 78) * M, CRISTO[1] + y * M, 0, 0.05 + (0.2 * y) / 78, 0.04, 0, 0])),
  ...[[0, 86], [0, 93], [0, 106], [-11, 100], [-6, 100], [0, 100], [6, 100], [11, 100]].map(([x, y]) => [CRISTO[0] + x * M, CRISTO[1] + y * M, 0, 0.3, 0.03, 0, 0]),
  ...Array.from({ length: 6 }, () => [CRISTO[0], CRISTO[1] + 96 * M, 0, 0.8, 0.3, 0, 0]),
].map(seeded);
// The stars: spread evenly but on no grid (a low-discrepancy sequence), in the order they are switched on,
// and none behind the bridge. [x, y, turn (0 to 1), seed]
const SKIES = [];
for (let k = 1; SKIES.length < STARS; k++) {
  const x = LEFT + WIDTH * ((k * 0.7548776662) % 1), y = SEA_Y + CLEAR + (SKY - CLEAR) * ((k * 0.569840291) % 1) ** 0.8;
  if (x < -7 || y > SEA_Y + 4.3) SKIES.push([x, y, SKIES.length / STARS, (k * 0.381966) % 1]);
}
// one of a star's points: four across its glyph, then one in each glyph next to it, and round again
const starPoint = (k) => {
  const [x, y, turn, seed] = SKIES[k % STARS], part = Math.floor(k / STARS) % 8;
  const [dx, dy] = part < 4 ? [(part % 2) - 0.5, Math.floor(part / 2) - 0.5] : [[-2, 0], [2, 0], [0, -2], [0, 2]][part - 4];
  return [x + dx * 0.037, y + dy * 0.07, STAR, [turn, seed, part < 4 ? 0 : 1]];
};
function bridge(n) {
  const off = (r) => r() + r() - 1, across = (r) => LEFT + r() * WIDTH;
  const lit = (lamps) => (r) => {
    const [x, y, warmth, power, reach, , , seed] = lamps[pickOf(r, lamps.length)], halo = r() < 0.5 ? 0.15 : 1;
    return [x + off(r) * reach * halo, y + off(r) * reach * 1.6 * halo, 0, LAMP, [seed, warmth, power]];
  };
  const gleam = (lamps) => (r) => {
    const [x, , warmth, power, , water, streak] = lamps[pickOf(r, lamps.length)], down = r() ** 1.5;
    return [x + off(r) * 0.03, water - 0.03 - down * streak, 0, GLOW, [down, warmth, power]];
  };
  const positions = new Float32Array(n * 3), groups = new Float32Array(n), alt = new Float32Array(n * 3);
  let i = 0;
  const put = (points) => points.forEach(([x, y, group, to = [x, y, 0]]) => { positions.set([x, y, 0], i * 3); alt.set(to, i * 3); groups[i++] = group; });
  // the steel and the land are laid down evenly along their lines, which keeps them thin; the lights are scattered
  put(sample(STEEL, Math.floor(n * 0.28)));
  put(sample(LAND, Math.floor(n * 0.05)));
  put(Array.from({ length: Math.floor(n * 0.045) }, (_, k) => starPoint(k)));
  const rest = build(n - i, 8, [
    [LAMPS.length, lit(LAMPS)], [TOWN.length, lit(TOWN)], // a light gets the same share of points wherever it is
    [150, gleam(LAMPS)], [140, gleam(TOWN.filter((l) => l[6] > 0))],
    [170, (r) => [across(r), SEA_Y, 0, SEA]],                                                                            // the far shore
    [640, (r) => [across(r), SEA_Y - SEA_DEPTH * ((1 + pickOf(r, 7)) / 7) ** 1.5, 0, SEA]],
  ]);
  positions.set(rest.positions, i * 3);
  alt.set(rest.alt, i * 3);
  groups.set(rest.groups, i);
  return { positions, groups, alt };
}

// Where a shape sits on a wide screen, as [x, y, scale] in world units.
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

// Where they sit on a small screen (NARROW), as fitted to the page: `on` turns a place on screen in CSS px into
// world units, `px` is one CSS px in them, and `page` holds what main.js measured (see `measure` there).
const small = {
  // over the landing text, from the same left edge, snapped to the glyph grid
  title: ({ on, glyph, halfW, halfH, stacked, page }) => {
    const s = (2 * glyph.w) / CELL_W, [w, h] = stacked ? [STACK_W, STACK_H] : [TITLE_W, TITLE_H];
    const [x, y] = on(page.name.left, page.name.bottom), snap = (v, from, step) => from + Math.round((v - from) / step) * step;
    return [snap(x, -halfW, glyph.w) + (w / 2) * s, snap(y, -halfH, glyph.h) + (h / 2) * s, s];
  },
  // each machine level with its line of the list, the cabinet running off the edge of the screen
  rack: ({ on, px, width, page, far }) => {
    const { top, row } = page.list;
    let s = 0.7, near = 1;
    for (let k = 0; k < 4; k++) { near = far / (far - (D / 2) * s); s = (row * px) / uh / near; } // its front is nearer than its middle, and looks larger for it
    const [x, y] = on(Math.max(width * TUNE.rackLeft, page.list.right + 12), top + row * 5);
    return [x / near + X * s, y / near, s];
  },
  // the dots spread down the space between the heading and the last line
  timeline: ({ on, px, page }) => {
    const { left, top, bottom } = page.log, s = Math.min(1.25, ((bottom - top) * px) / (ENTRIES[0] - ENTRIES[2])); // larger, and the dots reach the text
    const [x, y] = on(left, top);
    return [x, y - ENTRIES[0] * s, s];
  },
  // the whole of it, from Cristo Rei to the near tower, across the foot of the screen
  bridge: ({ on, width, halfW, page }) => {
    const s = Math.max(TUNE.bridgeSmall, Math.min(TUNE.bridgeScale, halfW / 9)), [, y] = on(0, page.height * TUNE.shoreSmall);
    return [-0.8 * s, y - SEA_Y * s, s];
  },
};

// In page order: one per <section>.
//   place   where it sits on a wide screen, and `small` where on a narrow one
//   spin    rotates fully (reads from any side); otherwise it sways, or with
//           `still` stays flat so text can sit on it
//   gain    brightness: below 1 where points are packed tight, well above to burn a shape solid
//   gainSmall  the same on a small screen, if it differs
//   crisp   hard edges, for a shape that sits exactly on the glyph grid
//   solid   burnt in bright enough to be drawn in one chosen glyph (scene.js SOLID)
//   calm    the points hold dead still, so nothing gives the swarm away
//   attract the points lean towards the pointer, the more steeply the closer it is
//   bridge  the bridge by night: its groups are lit and moved in the shader (see `bridge`)
//   entries the y of each entry of a log that main.js lays down one entry at a time
//   labels  parts you can point at: a box of `size` around `at` that lights
//           up its `group` on hover, captioned with `text` (or, with `copy`,
//           the contents of that element of the page); a link if `href`, or
//           with `pop` it opens the pop-up of that name

export const NAME_W = 61 * 2; // the name on one line, in glyphs
export const SHAPES = [
  { make: title, place: banner, small: small.title, gain: 6, crisp: true, solid: true, still: true, calm: true, rides: true, overText: true, labels: [] },
  // the projects: a machine each, own work on top, client work below
  { make: rack, small: small.rack, place: (halfW) => [halfW * TUNE.rackX, 0, TUNE.rackScale], crisp: true, calm: true, get gain() { return TUNE.rackGain; }, get gainSmall() { return TUNE.rackGain * TUNE.rackDim; }, labels: [
    [9, 'crm', 'Agentic CRM'], [8, 'donna', 'Donna'], [7, 'monitoring', 'Infrastructure monitoring'], [6, 'p2p', 'P2P torrent client'],
    [5, 'proxy', 'TCP load balancer'], [4, 'translator', 'Game translation layer'],
    [2, 'dengoclub', 'shop.dengoclub.pt'], [1, 'magdaleal', 'magdaleal.pt'], [0, 'criacovilha', 'criacovilha.pt'],
  ].map(([u, pop, text]) => ({ at: [0, unitY(u), D / 2], size: [W, uh * 0.8], group: u + 1, side: 'right', text, pop })) },
  // the text of each entry is the matching <li> of the page's own list (`copy`)
  { make: timeline, place: margin, small: small.timeline, inPlace: true, still: true, calm: true, attract: true, entries: ENTRIES, overText: true, gain: 0.35, labels: ENTRIES.map((y, k) => ({
    at: [0, y, 0], size: [0.5, 0.5], group: k + 1, side: 'right', entry: true, copy: `#timeline li:nth-child(${k + 1})`,
    ...(k > 0 && { pop: ['iscte', 'siemens'][k - 1] }),
  })) },
  // to the right of the text, the far shore `TUNE.horizon` of the way up the screen
  { make: bridge, small: small.bridge, place: (halfW, halfH) => {
    const s = Math.min(TUNE.bridgeScale, halfW / 6.5);
    return [TUNE.bridgeX * (halfW - 6.5 * s), halfH * (2 * TUNE.horizon - 1) - SEA_Y * s, s];
  }, still: true, crisp: true, bridge: true, overText: true, get gain() { return TUNE.bridgeGain; }, labels: [] },
];
