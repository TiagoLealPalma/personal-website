// On a phone a recording of a desktop app is too small to read, so a tap opens it full screen,
// turned on its side where the browser allows that. Returns whether that is so here.
export function enlargeable(videos) {
  if (!matchMedia('(pointer: coarse)').matches) return false;
  for (const v of videos) v.addEventListener('click', async () => {
    if (!v.requestFullscreen) return v.webkitEnterFullscreen?.(); // iPhone
    if (document.fullscreenElement) return document.exitFullscreen();
    await v.requestFullscreen();
    await screen.orientation.lock?.('landscape').catch(() => {});
  });
  return true;
}
