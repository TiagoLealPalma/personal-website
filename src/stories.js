// How a project works, acted out: what a pop-up shows when there is no recording.
// Same 160 x 90 space as figures.js. `strokes` are the parts that stay put, and live(t),
// t in seconds, is what moves: `blocks` [x, y, w, h] that bees fill (always the same number of
// them, so each keeps its bees), `say` the line under the drawing, `words` for its [data-word] spans.
// `rest` is the moment shown to someone who asked for less motion.

import { line, box } from './strokes.js';

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const span = (t, from, to) => { const k = clamp01((t - from) / (to - from)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// a small block centred on the point k of the way along a route
const packet = (route, k) => {
  const at = clamp01(k) * (route.length - 1), i = Math.min(route.length - 2, Math.floor(at));
  const [x, y] = mix(route[i], route[i + 1], at - i);
  return [x - 2.5, y - 2.5, 5, 5];
};
const there = (k) => 1 - Math.abs(1 - 2 * clamp01(k)); // out and back

// Nine blocks and three peers. As in the client, nothing is planned: whichever peer is free takes the next block.
const PEER_Y = [14, 45, 76], TRIP = [0.9, 1.5, 2.4], SEARCH = 2.6;
const claims = (() => {
  const free = TRIP.map(() => SEARCH);
  return Array.from({ length: 9 }, () => {
    const peer = free.indexOf(Math.min(...free)), start = free[peer];
    return { peer, start, end: (free[peer] += TRIP[peer]) };
  });
})();
const slot = (k) => [12 + (k % 3) * 12, 29 + Math.floor(k / 3) * 14, 8, 8];
const p2p = {
  strokes: [
    ...box(6, 22, 50, 72, 1.3), ...claims.flatMap((_, k) => { const [x, y, w, h] = slot(k); return box(x, y, x + w, y + h, 0.5); }),
    ...PEER_Y.flatMap((y) => [...box(118, y - 10, 154, y + 10, 1.3), line(50, 45, 118, y, 0.6)]),
  ],
  rest: 9,
  live(now) {
    const t = now % 10.5;
    return {
      blocks: [
        ...claims.map(({ peer, start, end }, k) => mix([116, PEER_Y[peer] - 2, 2, 4], slot(k), span(t, start, end))),
        ...PEER_Y.map((y) => packet([[50, 45], [118, y]], there(t / SEARCH))),
      ],
      say: t < SEARCH ? 'A search goes down every open connection, and the peers that have the file answer.'
        : t < claims.at(-1).end + 0.3 ? 'Each peer takes the next block nobody has claimed. A fast one simply comes back more often.'
          : 'Every block is in. They are written out in order.',
    };
  },
};

// Connections in turn over three backends. The second fails, is retried after 1, 2 and 4 seconds, and returns.
const FAILS = 4, EVERY = 0.8, STAY = 2.4, DOWN = FAILS * EVERY + STAY / 2, RETRIES = [1, 3, 7].map((s) => DOWN + s), BACK = RETRIES[2] + 0.4;
const turns = (() => {
  let next = 0;
  return Array.from({ length: 20 }, (_, k) => {
    const out = k > FAILS && k * EVERY + 0.6 < BACK;
    if (out && next === 1) next = 2;
    const backend = next;
    next = (next + 1) % 3;
    return backend;
  });
})();
const proxy = {
  strokes: [
    ...box(4, 35, 34, 55, 1.3), ...box(54, 31, 82, 59, 1.4), line(34, 45, 54, 45, 0.6),
    ...PEER_Y.flatMap((y) => [...box(110, y - 10, 148, y + 10, 1.3), line(82, 45, 110, y, 0.6)]),
  ],
  rest: 8,
  live(now) {
    const t = now % (turns.length * EVERY), k = Math.floor(t / EVERY), down = t > DOWN && t < BACK;
    return {
      blocks: [
        // three connections are open at any moment; each keeps its place among the blocks
        ...[0, 1, 2].map((lane) => {
          const mine = k - ((((k - lane) % 3) + 3) % 3);
          if (mine < 0) return packet([[34, 45], [54, 45]], 0);
          return packet([[34, 45], [54, 45], [82, 45], [110, PEER_Y[turns[mine]]]], there((t - mine * EVERY) / STAY));
        }),
        packet([[82, 45], [110, 45]], there(((RETRIES.findLast((r) => t >= r) ?? -9) - t) / -0.8)),
        ...PEER_Y.map((y, i) => (i === 1 && down ? [152, y - 0.5, 4, 1] : [152, y - 9, 4, 18])), // how it is doing
      ],
      say: t < DOWN ? 'Each new connection goes to the next backend in turn.'
        : down ? 'Backend 2 does not answer, so it is skipped, and tried again after 1, 2, then 4 seconds.'
          : 'It answered. Back in the rotation.',
    };
  },
};

// One sheet, a column per language. A label finds its row by the text it is showing, and takes the new column's.
const SHEET = [['Play', 'Jogar', 'Jouer'], ['Load', 'Carregar', 'Charger'], ['Quit', 'Sair', 'Quitter']];
const LANGS = ['English', 'Portuguese', 'French'], ROW_Y = [38, 52, 66], COL = 27;
const translator = {
  strokes: [
    ...box(4, 14, 4 + COL * 3, 76, 1.3), line(4, 29, 4 + COL * 3, 29), line(4 + COL, 14, 4 + COL, 76, 0.6), line(4 + COL * 2, 14, 4 + COL * 2, 76, 0.6),
    ...box(106, 14, 156, 76, 1.4),
  ],
  rest: 3.9,
  live(now) {
    const turn = Math.floor(now / 4), t = now % 4, was = turn % 3, is = (turn + 1) % 3;
    const cell = (c) => 4 + (c + 0.5) * COL;
    return {
      blocks: [
        ...ROW_Y.map((y, i) => {
          const [x] = packet([[131, y], [cell(was), y], [cell(is), y], [131, y]], span(t, 0.7 + i * 0.25, 2.6 + i * 0.25));
          return [x - 5, y + 5, 15, 2.2]; // it underlines the words, never covers them
        }),
        [mix([4 + was * COL], [4 + is * COL], span(t, 0, 0.5))[0] + 2, 26, COL - 4, 2.6], // the language picked
      ],
      words: SHEET.map((row, i) => row[t > 2.5 + i * 0.25 ? is : was]),
      say: t < 0.7 ? `The player picks ${LANGS[is]}.` : 'Each label finds its row by the text it is showing, and takes the phrase from the new column.',
    };
  },
};

// A listing copied from the agency's site into her own, in both languages.
const FIELD_Y = [50, 60, 70];
const magdaleal = {
  strokes: [
    ...box(4, 12, 64, 80, 1.3), ...box(10, 18, 40, 40), ...FIELD_Y.map((y) => line(10, y + 2, 58 - (y - 50), y + 2)),
    ...box(92, 12, 156, 80, 1.3), ...box(98, 18, 128, 36), ...FIELD_Y.flatMap((y) => [...box(98, y, 122, y + 5, 0.6), ...box(126, y, 150, y + 5, 0.6)]),
  ],
  rest: 7.5,
  live(now) {
    const t = now % 9;
    return {
      blocks: [
        packet([[92, 16], [64, 16]], span(t, 0.4, 1.8)),
        mix([12, 20, 26, 18], [100, 20, 26, 14], span(t, 2.2, 3.6)),
        ...FIELD_Y.flatMap((y, i) => [98, 126].map((x, j) => mix([10, y, 48 - i * 10, 4], [x + 1, y + 1, 22, 3], span(t, 2.7 + i * 0.4 + j * 1.2, 4 + i * 0.4 + j * 1.2)))),
      ],
      say: t < 2.2 ? 'She pastes the link to a listing on her agency\u2019s site.'
        : t < 6.2 ? 'The data that page publishes fills in the form, photos included.'
          : 'Both languages done, and nothing typed twice.',
    };
  },
};

// Posts go through the site into its one file; a deploy swaps the site and never touches the file.
const POSTS = [0.4, 1.6, 2.8, 8, 9.2], NEW = 6.9;
const criacovilha = {
  strokes: [
    ...box(4, 14, 32, 34, 1.3), line(32, 28, 52, 28, 0.6), ...box(52, 6, 108, 42, 1.4), line(80, 42, 80, 56, 0.6),
    ...box(52, 56, 108, 84, 1.3), ...box(128, 14, 156, 34, 1.3), line(128, 28, 108, 28, 0.6),
  ],
  rest: 11.5,
  live(now) {
    const t = now % 12.5, swapped = span(t, 5.6, NEW);
    return {
      blocks: [
        ...POSTS.map((start, i) => {
          const k = (t - start) / 1.5, [x, y] = packet([[32, 28], [80, 28], [80, 56]], k);
          return mix([x, y, 5, 5], [56 + (i % 3) * 17, 61 + Math.floor(i / 3) * 11, 14, 7], span(k, 1, 1.4));
        }),
        t < 5.5 ? mix([56, 34, 48, 5], [80, 36, 0, 0], span(t, 4.9, 5.5)) : mix([126, 26, 4, 4], [56, 34, 48, 5], swapped),
      ],
      words: [t < NEW ? 'version 1' : 'version 2'],
      say: t < 4.9 ? 'Editors publish, and every post goes into one SQLite file.'
        : t < 7.6 ? 'A deploy replaces the site and leaves that file alone.'
          : 'What the editors wrote is still there, and they carry on.',
    };
  },
};

export const stories = { p2p, proxy, translator, magdaleal, criacovilha };
