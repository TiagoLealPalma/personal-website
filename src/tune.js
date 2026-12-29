// Every number worth adjusting by eye lives here, so none of them has to be
// described in words. In development a panel (tune-panel.js) edits them
// live; its "copy values" button puts the current set on the clipboard, to
// paste back here as the new defaults.
export const TUNE = {
  // the timeline's pull on the pointer: how far its bees lean at most, from how
  // far off to the side they feel it, and how long a stretch of line gives way (world units)
  magnetForce: 0.045, magnetReach: 4, magnetSpan: 0.45,
  // the ripple that runs along the timeline when left alone
  rippleSize: 0.012, rippleSpeed: 0.4,
  // the server: brightness, where it stands (as a share of half the screen), size, how far it sways (radians)
  rackGain: 3, rackX: 0.3, rackScale: 1, sway: 0.32,
  // the timeline's run, driven by the scroll: how much scrolling it takes while the section is held (vh),
  // and the shares of it an entry's run and the line's reach to the next take (only their ratio counts)
  timelineHold: 400, stageRun: 1.1, stageTravel: 0.7,
  stageCount: 0.6,     // share of the last run its clock takes to reach today
  // the bridge on the last screen: brightness, how far right it stands (0 centred, 1 hard against the edge),
  // how far up the screen the far shore lies (0 the bottom, 1 the top), size
  bridgeGain: 0.78, bridgeX: 0.4, horizon: 0.24, bridgeScale: 0.5,
  // its steel and the far bank, which are only there to hang the lights on: how bright
  steel: 3.3,
  // its lights: how bright one is, how much of that its twinkling takes away at most, how many times
  // brighter the odd glint is, and how much brighter the lights near the pointer are
  lampGain: 14, twinkle: 0.5, glint: 2, pointerGlint: 0.6,
  // their reflections on the water: how bright
  glowGain: 30,
  // its sea: how high the swell runs, and how fast it drifts
  seaSize: 0.06, seaSpeed: 0.6,
  // its stars: how many are lit across the whole sky (a screen shows about half; at most 240), how bright one is at rest,
  // and how bright when it shines; how many seconds pass between one shining and the next; and how much
  // of their light they keep behind the text column
  stars: 130, starGain: 3.5, starGlint: 14, starEvery: 3, starsOnText: 0.5,
  // how long the swarm takes to fly in when the page opens, in seconds; the landing text fades in behind it
  enter: 1.5,
  // the menu that drops in at the foot of the page: how fast its bees fly to a word (higher is quicker), how thick
  // the line they make is (px), and how long they stay on a word after the pointer has left the menu, in seconds
  jumpSpeed: 10, jumpLine: 1.5, jumpLinger: 0.5,
  // how many bees (at most 150), how big one is (px), how restless they are at rest (0 still), how far they weave on the way (px)
  jumpBees: 84, jumpSize: 10, jumpBuzz: 3, jumpWeave: 5,
  // how long the menu takes to drop in (seconds), and how far below the words the pointer is still felt (rem)
  jumpDrop: 0.85, jumpTall: 3.5,
  // phones and other small screens (NARROW): how much scrolling a project and the whole timeline take there (vh), how far across the
  // screen the server starts (a share of its width) and how bright it is (a share of rackGain), how large the bridge is, and how far down its far shore lies (a share of the height)
  menuStepSmall: 16, timelineHoldSmall: 260, rackLeft: 0.65, rackDim: 0.3, bridgeSmall: 0.3, shoreSmall: 0.8,
  // how long a moving bee's wake lingers: 0 none, towards 1 for ever
  trail: 0.94,
  // layout, in vh: the gap above "scroll", the top of the timeline's text, the gap above its last line
  hintGap: 14, timelineTop: 12, timelineFoot: 63,
  // how much scrolling each project takes while the list is held on screen, in vh
  menuStep: 25,
  // how far down the screen the last section's text starts, in vh
  contactTop: 20,
  // and in rem: the gap between the landing screen's lead and its links
  linksGap: 1.1,
};

// the ones the stylesheet reads, as custom properties
const CSS = { hintGap: '--hint-gap', timelineTop: '--timeline-top', timelineFoot: '--timeline-foot', linksGap: '--links-gap', menuStep: '--menu-step', contactTop: '--contact-top', timelineHold: '--timeline-hold', menuStepSmall: '--menu-step-small', timelineHoldSmall: '--timeline-hold-small', enter: '--enter', jumpDrop: '--jump-drop', jumpTall: '--jump-tall' };
export function applyCss() {
  for (const [key, name] of Object.entries(CSS)) document.documentElement.style.setProperty(name, `${TUNE[key]}${{ linksGap: 'rem', jumpTall: 'rem', enter: 's', jumpDrop: 's' }[key] ?? 'vh'}`);
}

// Screens laid out for the hand: narrow ones, and ones too short for the wide layout (a phone on its side).
// style.css has the same query.
export const NARROW = '(max-width: 900px), (max-height: 559.98px)';
