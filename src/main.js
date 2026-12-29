import { createScene } from './scene.js';
import { TUNE, NARROW, applyCss } from './tune.js';
import { SHAPES } from './shapes.js';
import { createFrameSwarm } from './frame-swarm.js';
import { createRail, clamp01, scrollRange } from './rail.js';
import { createJump } from './jump.js';
import { enlargeable } from './enlarge.js';
import { FIGURES, drawFigure, FIGURE_W, FIGURE_H } from './figures.js';

applyCss();

const sections = [...document.querySelectorAll('main > section')];
console.assert(sections.length === SHAPES.length, 'one shape per section');

// sections whose text does not scroll but fades in and out where it stands: [index, text column]
const inPlace = sections.flatMap((s, i) => (s.classList.contains('in-place') ? [[i, s.querySelector('.col')]] : []));
const rail = document.getElementById('rail');
const bar = createRail(rail, () => sections.map((s) => s.offsetTop));
const updateJump = createJump(document.getElementById('jump')); // one link per section, in order
let jumpOpen = false;

const menu = [...document.querySelectorAll('#projects .index button')];
let picked = -1; // the project the scroll is on, while the list is held

const narrow = matchMedia(NARROW);

let scene = null;

// Where the text stands that the shapes are fitted to on a small screen, in CSS px from the top of the
// screen while its section is held there.
function measure() {
  const [top, projects, timeline] = sections.map((s) => s.querySelector('.col'));
  const list = menu[0].getBoundingClientRect(), from = (col, el, edge) => el.getBoundingClientRect()[edge] - col.getBoundingClientRect().top;
  const intro = timeline.querySelector('h2 + p'); // (not shown where there is no room for it)
  const entry = projects.offsetHeight < 460 ? 34 : projects.offsetHeight < 640 ? 50 : 62; // half the height of an entry of the log
  return {
    height: projects.offsetHeight,
    name: { left: top.offsetLeft, bottom: top.offsetTop - 32 },
    list: { top: list.top - projects.getBoundingClientRect().top, row: list.height, right: Math.max(...menu.map((b) => b.firstElementChild.getBoundingClientRect().right)) },
    log: { left: timeline.offsetLeft + 9, top: from(timeline, intro.offsetHeight ? intro : intro.previousElementSibling, 'bottom') + 16 + entry, bottom: from(timeline, timeline.querySelector('.stack'), 'top') - 8 - entry },
  };
}

// Which section is centred, as a fraction: 2.5 = halfway from the 3rd to the
// 4th. A section taller than the screen holds its whole number while you
// scroll through it.
function position() {
  const half = innerHeight / 2, mid = scrollY + half;
  for (let i = sections.length - 1; i >= 0; i--) {
    const top = sections[i].offsetTop;
    const holdFrom = top + half, holdTo = Math.max(holdFrom, top + sections[i].offsetHeight - half);
    if (mid >= holdTo) {
      const next = sections[i + 1];
      return next ? i + Math.min(1, (mid - holdTo) / (next.offsetTop + half - holdTo)) : i;
    }
    if (mid >= holdFrom) return i;
  }
  return 0;
}

// The timeline runs like a CI pipeline, driven by the scroll while its section
// is held on screen: each entry is queued, runs, and
// passes, and the line is laid down to the next. The last is still running, on the real clock.
const log = SHAPES.find((s) => s.entries), logAt = SHAPES.indexOf(log);
const STARTED = new Date(2026, 3, 1); // at Siemens since 1 April 2026
// from then to now, by the calendar; counting days works because it was the 1st of a month
function since(now = new Date()) {
  const m = (now.getFullYear() - STARTED.getFullYear()) * 12 + now.getMonth() - STARTED.getMonth();
  return m >= 12 ? `${Math.floor(m / 12)}y ${m % 12}m` : `${m}m ${now.getDate() - 1}d`;
}
// both count up with the scroll; the one still running gets to the real time early (stageCount) and stays on it
const CLOCKS = [() => '', (f) => ` · ${Math.round(f * 4)}y`, (f) => ` · ${since(new Date(+STARTED + Math.min(1, f / TUNE.stageCount) * (Date.now() - STARTED)))}`];
function stage(k, state, text) {
  const pin = document.querySelectorAll('#pins .entry')[k], chip = pin.querySelector('em');
  pin.dataset.state = state;
  chip.textContent = text;
  chip.classList.toggle('current', state === 'running' || state === 'live');
}
// through: how far the scroll is through the held section, 0 to 1; beyond 1 the run is over
function runPipeline(through) {
  if (!scene) return;
  const E = log.entries, last = E.length - 1;
  if (through <= 0) {
    scene.setRun(E[0] + 1, 0, 0);
    return E.forEach((_, k) => stage(k, 'queued', 'queued'));
  }
  // stageRun and stageTravel share the scroll out: an entry's run against the line's reach to the next
  const run = TUNE.stageRun * 1000, travel = TUNE.stageTravel * 1000, per = run + travel;
  const t = through * (last * per + run);
  const k = Math.min(last, Math.floor(t / per));       // the entry running now
  const f = Math.min(1, (t - k * per) / run);          // how far through its run
  const over = t >= last * per + run;
  E.forEach((_, i) => {
    if (i < k || (i === k && f === 1 && i < last)) stage(i, 'done', `done${CLOCKS[i](1)}`);
    else if (i === k) stage(i, over ? 'live' : 'running', `running${CLOCKS[i](f)}`);
    else stage(i, 'queued', 'queued');
  });
  // the line reaches from the entry that has run towards the next; 0.12 clears a dot
  const g = Math.min(1, Math.max(0, (t - k * per - run) / travel));
  const grown = over ? -1e3 : k < last ? E[k] + (E[k + 1] - E[k]) * g - 0.12 : E[last] - 0.3;
  // the entry running breathes; one that has passed fills in
  const passed = k + (k < last ? Math.min(1, Math.max(0, (t - k * per - run) / 300)) : 0);
  scene.setRun(grown, f < 1 || k === last ? k + 1 : 0, passed);
}

function layout() {
  bar.layout();
  update();
}

function update() {
  const pos = position();
  scene?.setPosition(pos, (sections[1].offsetTop - sections[0].offsetTop) / document.getElementById('ascii').clientHeight);
  const at = bar.update(sections[Math.round(pos)].dataset.label);
  scene?.setThumb(at.x, at.top, at.height, at.on);
  // scrolling through the held list points at each project in turn, as the pointer would
  const held = sections[1].offsetHeight - innerHeight, through = (scrollY - sections[1].offsetTop) / held;
  // on a small screen one is always picked while the list is there: what it is about is written under the list
  const listed = narrow.matches ? Math.abs(pos - 1) < 0.3 : through > 0 && through < 1;
  const on = held > 0 && listed ? Math.floor(Math.min(0.999, clamp01(through)) * menu.length) : -1;
  if (on !== picked) {
    picked = on;
    menu.forEach((b, i) => b.classList.toggle('on', i === on));
    scene?.point(menu[on]?.dataset.open ?? null);
  }
  // where the section is not held (narrow screens, reduced motion) the run is simply over
  const room = sections[logAt].offsetHeight - innerHeight;
  runPipeline(room > 0 ? (scrollY - sections[logAt].offsetTop) / room : Infinity);
  // the way back: once the foot of the page is reached a menu drops in, and stays
  if (scrollY >= scrollRange() - 4) jumpOpen = true;
  updateJump(Math.round(pos), jumpOpen);
  for (const [i, col] of inPlace) {
    const seen = clamp01(1.5 - Math.abs(pos - i) * 3.5);
    col.style.opacity = seen;
    col.style.visibility = seen ? 'visible' : 'hidden';
  }
}

// Pop-ups: one <dialog>, one <article data-pop> per thing you can open.
// An article with a .figure gets a drawing built there by the pop-up's swarm.
const pop = document.getElementById('pop');
const frameSwarm = createFrameSwarm(document.getElementById('frame'));
// A .figure names its drawing (data-figure); this maps that drawing onto the box on screen.
function drawingFor() {
  const el = pop.querySelector('article:not([hidden]) .figure');
  if (!el) return null;
  const box = el.getBoundingClientRect(), figure = FIGURES[el.dataset.figure];
  const seen = pop.getBoundingClientRect(), clip = [seen.top, narrow.matches ? pop.querySelector('.close').getBoundingClientRect().top : seen.bottom];
  const onScreen = ([x, y]) => [box.x + (x / FIGURE_W) * box.width, box.y + (y / FIGURE_H) * box.height];
  // the still parts of a story are drawn thinly, so what moves stands out
  if (figure.live) return { points: drawFigure(figure, 1300).map(onScreen), live: () => act(el, figure, box), clip };
  return { points: drawFigure(figure, 3000).map(onScreen), clip };
}
// One moment of a story (stories.js): its words go into the page, and its blocks to the swarm.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let opened = 0;
function act(el, figure, box) {
  const { blocks, words = [], say } = figure.live(calm.matches ? figure.rest : Math.max(0, (performance.now() - opened) / 1000 - 1.4)); // 1.4 s for the swarm to arrive
  const put = (at, text) => { if (at.textContent !== text) at.textContent = text; };
  put(el.nextElementSibling, say);
  el.querySelectorAll('[data-word]').forEach((at, i) => put(at, words[i]));
  const kx = box.width / FIGURE_W, ky = box.height / FIGURE_H;
  return blocks.map(([x, y, w, h]) => [box.x + x * kx, box.y + y * ky, w * kx, h * ky]);
}
function openPop(name, from) {
  for (const a of pop.querySelectorAll('[data-pop]')) a.hidden = a.dataset.pop !== name;
  pop.classList.remove('leaving');
  opened = performance.now();
  pop.showModal();
  pop.scrollTop = 0;
  pop.querySelector('article:not([hidden]) video')?.play();
  document.documentElement.classList.add('popped');
  frameSwarm.open(pop.getBoundingClientRect(), [from.x + from.width / 2, from.y + from.height / 2], drawingFor());
}
// Closing waits for the swarm: it lives inside the dialog, so the dialog
// has to stay up while the bees scatter.
function closePop() {
  if (pop.classList.contains('leaving')) return;
  pop.classList.add('leaving');
  document.documentElement.classList.remove('popped');
  frameSwarm.close();
  for (const v of pop.querySelectorAll('video')) v.pause();
  setTimeout(() => pop.close(), 900);
}
// anything with data-open opens that pop-up, and while pointed at lights up its part of the cloud
for (const b of document.querySelectorAll('[data-open]')) {
  b.addEventListener('click', () => openPop(b.dataset.open, b.getBoundingClientRect()));
  for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => scene?.point(b.dataset.open));
  for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => scene?.point(null));
}
pop.addEventListener('click', (e) => { if (e.target === pop || e.target.closest('a, button')) closePop(); });
pop.addEventListener('cancel', (e) => { e.preventDefault(); closePop(); }); // Esc
pop.addEventListener('wheel', (e) => e.preventDefault(), { passive: false }); // the page behind stays put
const follow = () => { if (pop.open) frameSwarm.move(pop.getBoundingClientRect(), drawingFor()); };
addEventListener('resize', follow);
pop.addEventListener('scroll', follow, { passive: true }); // a drawing moves with the text it is set in
enlargeable(pop.querySelectorAll('video'));

addEventListener('scroll', update, { passive: true });
addEventListener('resize', layout);
layout();

// The glyph atlas is drawn with the page font, so wait for it.
document.fonts.load('500 16px "IBM Plex Mono"').finally(() => {
  const canvas = document.getElementById('ascii');
  try {
    scene = createScene(canvas, document.getElementById('pins'), document.querySelector('#projects .col'), openPop, measure);
    rail.classList.add('bees');
  } catch {
    canvas.remove(); // no WebGL: the page is still all there, just without the cloud
    document.documentElement.classList.add('flat');
  }
  update();
});
