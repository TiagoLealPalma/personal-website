// The section menu that drops from the top once the foot of the page has been
// reached. Its underline is a few bees: they rest under the section on screen
// and fly to the word pointed at.
import { TUNE } from './tune.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GLYPHS = '.:-+~=', BEES = 150, MARGIN = 40; // BEES: the most there can be (TUNE.jumpBees); MARGIN: px of canvas around the menu, room for the bees

export function createJump(nav) {
  const links = [...nav.querySelectorAll('a')];
  const canvas = nav.querySelector('canvas'), g = canvas.getContext('2d');
  const bees = Array.from({ length: BEES }, () => ({ s: Math.random(), r: Math.random(), x: 0, y: 0 }));
  let current = 0, pointed = -1, open = false, flying = false, before = 0, leaving;

  function fly(ms) {
    flying = open;
    if (!flying) return;
    const t = still ? 0 : ms / 1000, dt = Math.min(0.05, Math.max(0, (ms - before) / 1000)), dpr = Math.min(devicePixelRatio, 2);
    before = ms;
    const w = nav.offsetWidth + 2 * MARGIN, h = nav.offsetHeight + 2 * MARGIN;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = `${TUNE.jumpSize}px "IBM Plex Mono"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ink = getComputedStyle(nav).color, a = links[pointed < 0 ? current : pointed], pad = getComputedStyle(a);
    // the word itself, inside the link's padding (the padding is there to be easy to point at)
    const left = MARGIN + a.offsetLeft + parseFloat(pad.paddingLeft), right = MARGIN + a.offsetLeft + a.offsetWidth - parseFloat(pad.paddingRight);
    const foot = MARGIN + a.offsetTop + a.offsetHeight - parseFloat(pad.paddingBottom) + 5;
    for (const b of bees.slice(0, TUNE.jumpBees)) {
      const stray = b.r > 0.94;
      const tx = left + b.s * (right - left) + Math.sin(t * 2.3 + b.r * 50) * (stray ? 14 : 2) * TUNE.jumpBuzz;
      const ty = foot + (stray ? 6 : 0) + ((b.r - 0.5) + Math.cos(t * 1.9 + b.s * 70)) * (stray ? 6 * TUNE.jumpBuzz : TUNE.jumpLine / 2);
      const pace = still ? 1 : 1 - Math.exp(-dt * TUNE.jumpSpeed * (0.6 + 0.8 * b.r)); // the same on any screen, 60 Hz or 144
      b.x += (tx - b.x) * pace; b.y += (ty - b.y) * pace;
      // weaving while there is still a way to go
      const weave = still ? 0 : Math.sin(t * 5 + b.s * 90) * Math.min(1, Math.max(0, Math.hypot(tx - b.x, ty - b.y) - 6) / 60) * TUNE.jumpWeave;
      g.fillStyle = b.r > 0.6 ? '#ffb454' : ink;
      g.globalAlpha = stray ? 0.4 : 0.45 + 0.5 * b.s;
      g.fillText(GLYPHS[Math.floor(b.s * 97 + t * 2 * b.r) % GLYPHS.length], b.x, b.y + weave);
    }
    requestAnimationFrame(fly);
  }

  // Pointing at a word holds until another is pointed at, or the pointer has been off the menu for a moment.
  const point = (i) => { clearTimeout(leaving); pointed = i; };
  const release = () => { clearTimeout(leaving); leaving = setTimeout(() => { pointed = -1; }, TUNE.jumpLinger * 1000); };
  links.forEach((a, i) => { for (const on of ['pointerenter', 'focus']) a.addEventListener(on, () => point(i)); });
  nav.addEventListener('pointerenter', () => clearTimeout(leaving));
  for (const off of ['pointerleave', 'focusout']) nav.addEventListener(off, release);

  // section: the one on screen
  return function update(section, isOpen) {
    links.forEach((a, i) => (i === section ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    current = section;
    open = isOpen;
    nav.classList.toggle('on', open);
    if (!open || flying) return;
    for (const b of bees) { b.x = Math.random() * (nav.offsetWidth + 2 * MARGIN); b.y = -Math.random() * 90; } // they come in from above
    flying = true;
    requestAnimationFrame(fly);
  };
}
