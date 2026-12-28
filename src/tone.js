// The page's one colour. Everything else (text, dim text, rules, glyphs) is
// mixed from it in style.css, so changing --tone re-colours the whole site.
export const tone = () => getComputedStyle(document.documentElement).getPropertyValue('--tone').trim();
export const onTone = (fn) => fn(tone());
// The home page's shader paints the swarm with the tone's linear-light values, which come out deeper and
// warmer than the CSS colour; anything that draws bees on a 2D canvas takes this to match it.
export const beeTone = () => `rgb(${tone().match(/[\da-f]{2}/gi).map((h) => {
  const c = parseInt(h, 16) / 255;
  return Math.round(255 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
}).join(' ')})`;
