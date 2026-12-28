import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';
import { createScene } from './scene.js';
import { TUNE, applyCss } from './tune.js';
import { SHAPES } from './shapes.js';
import { createFrameSwarm } from './frame-swarm.js';
import { FIGURES, drawFigure, FIGURE_W, FIGURE_H } from './figures.js';

applyCss();

const sections = [...document.querySelectorAll('main > section')];
console.assert(sections.length === SHAPES.length, 'one shape per section');

// sections whose text does not scroll but fades in and out where it stands: [index, text column]
const inPlace = sections.flatMap((s, i) => (s.classList.contains('in-place') ? [[i, s.querySelector('.col')]] : []));
const rail = document.getElementById('rail');
const railText = rail.querySelector('pre');
const railThumb = rail.querySelector('b');
const railLabel = rail.querySelector('span');
const ROW = 12; // px, matches #rail pre line-height

const menu = [...document.querySelectorAll('#projects .index button')];
let picked = -1; // the project the scroll is on, while the list is held

let scene = null;
let rows = 0, thumb = 0, railX = 0;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const scrollRange = () => document.documentElement.scrollHeight - innerHeight;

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

// The timeline runs once, like a CI pipeline, the first time it is reached:
// each entry is queued, runs with its clock counting up, and passes, and the
// line is laid down to the next. The last is still running, on the real clock.
const log = SHAPES.find((s) => s.entries), logAt = SHAPES.indexOf(log);
const STARTED = new Date(2026, 3, 1); // at Siemens since 1 April 2026
const span = (days) => { const m = Math.floor(days / 30.44); return m >= 12 ? `${Math.floor(m / 12)}y ${m % 12}m` : `${m}m ${Math.floor(days - m * 30.44)}d`; };
const CLOCKS = [() => '', (f) => ` · ${Math.round(f * 4)}y`, (f) => ` · ${span(f * Math.max(0, (Date.now() - STARTED) / 864e5))}`];
let ran = false;
function stage(k, state, text) {
  const pin = document.querySelectorAll('#pins .entry')[k], chip = pin.querySelector('em');
  pin.dataset.state = state;
  chip.textContent = text;
  chip.classList.toggle('current', state === 'running' || state === 'live');
}
function queuePipeline() {
  scene.setRun(log.entries[0] + 1, 0, 0);
  log.entries.forEach((_, k) => stage(k, 'queued', 'queued'));
}
function runPipeline() {
  if (ran || !scene) return;
  ran = true;
  const E = log.entries, last = E.length - 1, t0 = performance.now();
  const step = (now) => {
    const run = TUNE.stageRun * 1000, travel = TUNE.stageTravel * 1000, per = run + travel;
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? Infinity : now - t0;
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
    // the entry running breathes; one that has passed fills in, over a third of a second
    const passed = k + (k < last ? Math.min(1, Math.max(0, (t - k * per - run) / 300)) : 0);
    scene.setRun(grown, f < 1 || k === last ? k + 1 : 0, passed);
    if (!over) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// The rail's dots and section marks only change with the window size.
function layout() {
  const range = scrollRange();
  rows = Math.floor(innerHeight / ROW) - 2;
  // half the length a native thumb would have: it is a marker more than a handle
  thumb = Math.max(3, Math.round((rows * innerHeight) / (range + innerHeight) / 2));
  railX = innerWidth - rail.offsetWidth / 2;
  const marks = new Set(sections.map((s) => Math.round((rows - thumb) * clamp01(s.offsetTop / range))));
  railText.innerHTML = Array.from({ length: rows }, (_, r) => (marks.has(r) ? '<i>+</i>' : '·')).join('\n');
  railThumb.style.height = `${thumb * ROW}px`;
  update();
}

// The thumb slides by the pixel; moving it a whole glyph row at a time looked jumpy.
function update() {
  const pos = position();
  scene?.setPosition(pos, (sections[1].offsetTop - sections[0].offsetTop) / innerHeight);
  const y = (rows - thumb) * ROW * clamp01(scrollY / scrollRange());
  railThumb.style.transform = `translateY(${y}px)`;
  // no scrollbar until the page has been scrolled; then it fades in and the swarm sends bees over
  if (scrollY > 0) rail.classList.add('on');
  scene?.setThumb(railX, ROW + y, thumb * ROW, rail.classList.contains('on'));
  rail.style.setProperty('--from', `${y}px`);
  rail.style.setProperty('--to', `${y + thumb * ROW}px`);
  // scrolling through the held list points at each project in turn, as the pointer would
  const held = sections[1].offsetHeight - innerHeight, through = (scrollY - sections[1].offsetTop) / held;
  const on = held > 0 && through > 0 && through < 1 ? Math.min(menu.length - 1, Math.floor(through * menu.length)) : -1;
  if (on !== picked) {
    picked = on;
    menu.forEach((b, i) => b.classList.toggle('on', i === on));
    scene?.point(menu[on]?.dataset.open ?? null);
  }
  if (Math.abs(pos - logAt) < 0.3) runPipeline();
  railLabel.textContent = sections[Math.round(pos)].dataset.label;
  railLabel.style.transform = `translateY(${y + ROW}px)`;
  for (const [i, col] of inPlace) {
    const seen = clamp01(1.5 - Math.abs(pos - i) * 3.5);
    col.style.opacity = seen;
    col.style.visibility = seen ? 'visible' : 'hidden';
  }
}

function drag(e) {
  const y = e.clientY - ROW - (thumb * ROW) / 2;
  scrollTo({ top: clamp01(y / ((rows - thumb) * ROW)) * scrollRange(), behavior: 'instant' });
}
rail.addEventListener('pointerdown', (e) => { rail.setPointerCapture(e.pointerId); drag(e); });
rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) drag(e); });

// Pop-ups: one <dialog>, one <article data-pop> per thing you can open.
// An article with a .figure gets a drawing built there by the pop-up's swarm.
const pop = document.getElementById('pop');
const frameSwarm = createFrameSwarm(document.getElementById('frame'));
// A .figure names its drawing (data-figure); this maps that drawing onto the box on screen.
function drawingFor() {
  const el = pop.querySelector('article:not([hidden]) .figure');
  if (!el) return null;
  const box = el.getBoundingClientRect(), figure = FIGURES[el.dataset.figure];
  const onScreen = ([x, y]) => [box.x + (x / FIGURE_W) * box.width, box.y + (y / FIGURE_H) * box.height];
  return { points: drawFigure(figure, 3000).map(onScreen), paths: figure.paths.map((route) => route.map(onScreen)) };
}
function openPop(name, from) {
  for (const a of pop.querySelectorAll('[data-pop]')) a.hidden = a.dataset.pop !== name;
  pop.classList.remove('leaving');
  pop.showModal();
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
addEventListener('resize', () => { if (pop.open) frameSwarm.move(pop.getBoundingClientRect(), drawingFor()); });

addEventListener('scroll', update, { passive: true });
addEventListener('resize', layout);
layout();

// The glyph atlas is drawn with the page font, so wait for it.
document.fonts.load('500 16px "IBM Plex Mono"').finally(() => {
  const canvas = document.getElementById('ascii');
  try {
    scene = createScene(canvas, document.getElementById('pins'), document.querySelector('#projects .col'), openPop);
    rail.classList.add('bees');
    queuePipeline();
  } catch {
    canvas.remove(); // no WebGL: the page is still all there, just without the cloud
  }
  update();
});
