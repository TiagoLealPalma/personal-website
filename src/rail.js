// The scrollbar: a column of glyphs down the right edge, with a mark where each section
// starts and a thumb to drag. Whoever uses it draws the thumb's bees where update() says.
const ROW = 12; // px, matches #rail pre line-height
const thumb = 3; // rows: a marker more than a handle, the same however long the page
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const scrollRange = () => document.documentElement.scrollHeight - innerHeight;

// tops: gives how far down the page each section starts, in px
export function createRail(rail, tops) {
  const text = rail.querySelector('pre'), handle = rail.querySelector('b'), label = rail.querySelector('span');
  let rows = 0, x = 0;

  function drag(e) {
    const y = e.clientY - ROW - (thumb * ROW) / 2;
    scrollTo({ top: clamp01(y / ((rows - thumb) * ROW)) * scrollRange(), behavior: 'instant' });
  }
  rail.addEventListener('pointerdown', (e) => { rail.setPointerCapture(e.pointerId); drag(e); });
  rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) drag(e); });

  return {
    // The dots and section marks only change with the size of the page.
    layout() {
      const range = scrollRange();
      rows = Math.floor(innerHeight / ROW) - 2;
      x = innerWidth - rail.offsetWidth / 2;
      const marks = new Set(tops().map((top) => Math.round((rows - thumb) * clamp01(top / range))));
      text.innerHTML = Array.from({ length: rows }, (_, r) => (marks.has(r) ? '<i>+</i>' : '·')).join('\n');
      handle.style.height = `${thumb * ROW}px`;
    },
    // The thumb slides by the pixel; moving it a whole glyph row at a time looked jumpy.
    // Returns where it is on screen: its middle, top and height.
    update(name) {
      const y = (rows - thumb) * ROW * clamp01(scrollY / scrollRange());
      handle.style.transform = `translateY(${y}px)`;
      // no scrollbar until the page has been scrolled; then it fades in and the swarm sends bees over
      if (scrollY > 0) rail.classList.add('on');
      rail.style.setProperty('--from', `${y}px`);
      rail.style.setProperty('--to', `${y + thumb * ROW}px`);
      label.textContent = name;
      label.style.transform = `translateY(${y + ROW}px)`;
      return { x, top: ROW + y, height: thumb * ROW, on: rail.classList.contains('on') };
    },
  };
}
