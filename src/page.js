import { drawArt } from './page-art.js';
import { createRail } from './rail.js';
import { beeTone } from './tone.js';
import { PROJECTS } from './projects.js';
import { enlargeable } from './enlarge.js';

const slug = document.querySelector('canvas.art').dataset.art;
const here = PROJECTS.findIndex(([name]) => name === slug);

// the way around, as a path: each step up is a link, and the last one unfolds into its neighbours
const path = document.createElement('nav');
path.id = 'path';
path.setAttribute('aria-label', 'Projects');
path.innerHTML = `<a href="../index.html">~/tiago</a>/<a href="../index.html#projects">projects</a>/<span class="last"><button type="button"><b aria-label="${slug}"></b><i></i></button>
  <span class="others">${PROJECTS.filter(([name]) => name !== slug).map(([name]) => `<a href="./${name}.html">${name}</a>`).join('')}</span></span>`;
document.querySelector('.post > .crumb').replaceWith(path);
// it is typed out on arrival
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const typed = path.querySelector('b');
(function type(n) {
  typed.textContent = slug.slice(0, n);
  if (n < slug.length) setTimeout(type, 55, n + 1);
})(still ? slug.length : 0);

// the page ends with the next three projects, as cards, before the way back
document.querySelector('.post footer .crumb').insertAdjacentHTML('beforebegin', `<nav class="more" aria-labelledby="more">
  <h2 id="more">Other projects</h2>
  <ul>${[1, 2, 3].map((n) => PROJECTS[(here + n) % PROJECTS.length]).map(([name, title, about]) => `
    <li><a href="./${name}.html"><canvas data-art="${name}" aria-hidden="true"></canvas><strong>${title}</strong><span>${about}</span></a></li>`).join('')}
  </ul>
</nav>`);
const small = matchMedia('(max-width: 800px)').matches;
drawArt(document.querySelector('canvas.art'), small ? 6 : 9);
for (const card of document.querySelectorAll('.more canvas')) drawArt(card, 6);

const video = document.querySelector('.post video');
if (video && enlargeable([video])) video.insertAdjacentHTML('afterend', '<p class="note">Tap the video to see it full screen.</p>');

// The home page's scrollbar. There its thumb is made of the big swarm's bees; here it has a few of its own.
document.body.insertAdjacentHTML('beforeend', '<div id="rail" class="bees" aria-hidden="true"><canvas></canvas><pre></pre><b></b><span></span></div>');
const rail = document.getElementById('rail'), canvas = rail.querySelector('canvas'), g = canvas.getContext('2d');
const parts = [...document.querySelectorAll('.post > section, .post > footer')];
const topOf = (el) => el.getBoundingClientRect().top + scrollY;
const bar = createRail(rail, () => [0, ...parts.map(topOf)]);
const CW = 5, CH = 9, RAMP = '.:-=+*x#%$';
const bees = Array.from({ length: 45 }, () => ({ along: Math.random(), side: Math.random() + Math.random() - 1, own: Math.random(), y: -40 }));
let at;
function update() {
  const now = parts.findLast((el) => topOf(el) < scrollY + innerHeight / 2);
  at = bar.update(now?.querySelector('h2')?.textContent ?? '');
}
function layout() {
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = rail.offsetWidth * dpr;
  canvas.height = innerHeight * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  bar.layout();
  update();
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (!at.on) return;
  const t = still ? 0 : ms / 1000, w = rail.offsetWidth, crowd = new Map();
  for (const b of bees) {
    b.y += (at.top + b.along * at.height - b.y) * (still ? 1 : 0.08 + 0.2 * b.own); // the slow ones string out behind
    const x = w / 2 + b.side * 6 + Math.sin(t * 2.3 + b.own * 50) * 1.5, y = b.y + Math.cos(t * 1.7 + b.own * 70) * 3;
    const key = Math.floor(x / CW) + Math.floor(y / CH) * 4096;
    if (y >= 0) crowd.set(key, (crowd.get(key) ?? 0) + 1);
  }
  g.clearRect(0, 0, w, innerHeight);
  g.font = `500 ${CH / 1.12}px "IBM Plex Mono", monospace`;
  g.textBaseline = 'top';
  g.fillStyle = beeTone();
  for (const [key, n] of crowd) g.fillText(RAMP[Math.min(RAMP.length, n * 2) - 1], (key % 4096) * CW, Math.floor(key / 4096) * CH);
}
addEventListener('scroll', update, { passive: true });
new ResizeObserver(layout).observe(document.body); // the page grows as its video and fonts arrive
addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
