// The tuning panel: development only (main.js loads it under import.meta.env.DEV).
// lil-gui ships inside three, so this adds no dependency.
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { TUNE, applyCss } from './tune.js';

// folder: { key: [min, max, step] }
const PANEL = {
  menu: {
    jumpSpeed: [0.5, 12, 0.1], jumpLinger: [0, 3, 0.1], jumpLine: [0, 12, 0.5], jumpBees: [5, 150, 1], jumpSize: [5, 16, 0.5],
    jumpBuzz: [0, 4, 0.1], jumpWeave: [0, 40, 1], jumpDrop: [0, 2, 0.05], jumpTall: [1, 8, 0.1],
  },
  magnet: { magnetForce: [0, 0.4, 0.005], magnetReach: [0.2, 8, 0.05], magnetSpan: [0.1, 3, 0.05] },
  pipeline: { timelineHold: [50, 800, 10], stageRun: [0.2, 4, 0.05], stageTravel: [0.2, 3, 0.05], stageCount: [0.1, 1, 0.05] },
  phone: { menuStepSmall: [5, 60, 1], timelineHoldSmall: [50, 800, 10], rackLeft: [0.3, 0.9, 0.01], rackDim: [0.05, 1, 0.01], bridgeSmall: [0.1, 0.6, 0.01], shoreSmall: [0.5, 0.95, 0.01] },
  ripple: { rippleSize: [0, 0.2, 0.005], rippleSpeed: [0, 4, 0.05] },
  server: { rackGain: [0.5, 8, 0.1], rackX: [-0.5, 0.8, 0.01], rackScale: [0.5, 1.6, 0.01], sway: [0, 1, 0.01] },
  bridge: { bridgeGain: [0.01, 1, 0.01], bridgeX: [-0.9, 0.9, 0.01], horizon: [0, 0.5, 0.01], bridgeScale: [0.1, 0.6, 0.01], steel: [0, 4, 0.05] },
  lights: { lampGain: [0, 40, 0.5], twinkle: [0, 1, 0.05], glint: [0, 8, 0.1], pointerGlint: [0, 4, 0.05], glowGain: [0, 30, 0.5] },
  sea: { seaSize: [0, 0.6, 0.01], seaSpeed: [0, 5, 0.05], starsOnText: [0, 1, 0.05] },
  stars: { stars: [0, 240, 1], starGain: [0, 20, 0.1], starGlint: [0, 60, 0.5], starEvery: [0.5, 30, 0.5] },
  swarm: { enter: [0, 6, 0.1], trail: [0, 0.99, 0.01] },
  layout: { hintGap: [0, 40, 0.5], timelineTop: [0, 30, 0.5], timelineFoot: [30, 80, 0.5], linksGap: [0, 4, 0.05], menuStep: [0, 80, 1], contactTop: [0, 50, 0.5] },
};

const gui = new GUI({ title: 'tune' });
gui.domElement.style.right = '3rem'; // clear of the scrollbar
for (const [folder, keys] of Object.entries(PANEL)) {
  const f = gui.addFolder(folder);
  for (const [key, range] of Object.entries(keys)) f.add(TUNE, key, ...range);
  if (folder !== 'menu') f.close();
}
// the stylesheet and the scene's layout both follow
gui.onChange(() => { applyCss(); dispatchEvent(new Event('resize')); });
gui.add({ 'copy values': () => navigator.clipboard.writeText(JSON.stringify(TUNE, null, 2)) }, 'copy values');
gui.add({ reset: () => gui.reset() }, 'reset');
