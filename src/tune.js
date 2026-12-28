// Every number worth adjusting by eye lives here, so none of them has to be
// described in words. In development a panel (tune-panel.js) edits them
// live; its "copy values" button puts the current set on the clipboard, to
// paste back here as the new defaults.
export const TUNE = {
  // the timeline's pull on the pointer: how far its bees lean at most, from how
  // far off to the side they feel it, and how long a stretch of line gives way (world units)
  magnetForce: 0.045, magnetReach: 4, magnetSpan: 0.45,
  // the ripple that runs along the timeline when left alone
  rippleSize: 0.03, rippleSpeed: 0.7,
  // the server: brightness, where it stands (as a share of half the screen), size, how far it sways (radians)
  rackGain: 3, rackX: 0.3, rackScale: 1, sway: 0.32,
  // the timeline's first run, in seconds: how long each entry runs, and the line takes to reach the next
  stageRun: 1.1, stageTravel: 0.7,
  // how long a moving bee's wake lingers: 0 none, towards 1 for ever
  trail: 0.94,
  // layout, in vh: the gap above "scroll", the top of the timeline's text, the gap above its last line
  hintGap: 14, timelineTop: 12, timelineFoot: 63,
  // and in rem: the gap between the landing screen's lead and its links
  linksGap: 1.1,
};

// the ones the stylesheet reads, as custom properties
const CSS = { hintGap: '--hint-gap', timelineTop: '--timeline-top', timelineFoot: '--timeline-foot', linksGap: '--links-gap' };
export function applyCss() {
  for (const [key, name] of Object.entries(CSS)) document.documentElement.style.setProperty(name, `${TUNE[key]}${key === 'linksGap' ? 'rem' : 'vh'}`);
}
