// The tuning panel: development only (main.js loads it under import.meta.env.DEV).
// lil-gui ships inside three, so this adds no dependency.
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { TUNE, applyCss } from './tune.js';

// folder: { key: [min, max, step] }
const PANEL = {
  magnet: { magnetForce: [0, 0.4, 0.005], magnetReach: [0.2, 8, 0.05], magnetSpan: [0.1, 3, 0.05] },
  pipeline: { stageRun: [0.2, 4, 0.05], stageTravel: [0.2, 3, 0.05] },
  ripple: { rippleSize: [0, 0.2, 0.005], rippleSpeed: [0, 4, 0.05] },
  server: { rackGain: [0.5, 8, 0.1], rackX: [-0.5, 0.8, 0.01], rackScale: [0.5, 1.6, 0.01], sway: [0, 1, 0.01] },
  swarm: { trail: [0, 0.99, 0.01] },
  layout: { hintGap: [0, 40, 0.5], timelineTop: [0, 30, 0.5], timelineFoot: [30, 80, 0.5], linksGap: [0, 4, 0.05] },
};

const gui = new GUI({ title: 'tune' });
gui.domElement.style.right = '3rem'; // clear of the scrollbar
for (const [folder, keys] of Object.entries(PANEL)) {
  const f = gui.addFolder(folder);
  for (const [key, range] of Object.entries(keys)) f.add(TUNE, key, ...range);
}
// the stylesheet and the scene's layout both follow
gui.onChange(() => { applyCss(); dispatchEvent(new Event('resize')); });
gui.add({ 'copy values': () => navigator.clipboard.writeText(JSON.stringify(TUNE, null, 2)) }, 'copy values');
gui.add({ reset: () => gui.reset() }, 'reset');
gui.close();
