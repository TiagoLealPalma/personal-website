// Vim keys for getting around: j k, gg G, Ctrl-d Ctrl-u. A plain script at the root, because the 404 page,
// which is served for an address at any depth and is not built, uses it as well.
{
  let g = -Infinity; // when the last lone g was pressed
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.altKey || e.isComposing) return;
    // whatever scrolls: an open pop-up, the 404 page's terminal, or the page
    const el = document.querySelector('dialog[open], main[role=log]') ?? document.scrollingElement;
    const by = (px) => { e.preventDefault(); el.scrollBy({ top: px, behavior: 'instant' }); };
    if (e.ctrlKey) {
      if (e.shiftKey) return;
      if (e.key.toLowerCase() === 'd') by(el.clientHeight / 2);
      else if (e.key.toLowerCase() === 'u') by(-el.clientHeight / 2);
      return;
    }
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const again = e.timeStamp - g < 1000;
    g = -Infinity;
    if (e.key === 'j') by(60);
    else if (e.key === 'k') by(-60);
    else if (e.key === 'G') by(el.scrollHeight);
    else if (e.key === 'g' && again) by(-el.scrollHeight);
    else if (e.key === 'g' && !e.repeat) g = e.timeStamp;
  });
}
