// The page's one colour. Everything else (text, dim text, rules, glyphs) is
// mixed from it in style.css, so changing --tone re-colours the whole site.
export const tone = () => getComputedStyle(document.documentElement).getPropertyValue('--tone').trim();
export const onTone = (fn) => fn(tone());
