import * as THREE from 'three';
import { SHAPES, NAME_W, RESERVE, HOLSTER, FILL, SEA_Y, SEA_DEPTH, STARS } from './shapes.js';
import { onTone } from './tone.js';
import { TUNE, NARROW } from './tune.js';

const CELL_H = 9;            // glyph cell height in CSS px; smaller = denser
const GLYPHS = ' .,:;-~+=*!?xo#%&$@';
// the glyph a `solid` shape (the name) is drawn in, instead of the ramp's brightest; it sits after the ramp in the atlas
const SOLID = '@';
const FONT = '"IBM Plex Mono", ui-monospace, monospace';
// three.js reads these as sRGB and the glyph shader writes them out linear,
// so on screen they land darker: the background at about #010101.
const BG = '#0a0a0b';
const GOLD = '#ffd08a'; // (a sodium yellow, once darkened like BG) the bridge's lamps are drawn in this instead of the page's ink

// Draws the glyphs into a strip, darkest to brightest by measured ink, so the
// ramp is right for whatever font actually loaded.
function glyphAtlas(cw, ch) {
  const chars = [...GLYPHS];
  const canvas = document.createElement('canvas');
  canvas.width = cw * (chars.length + 1);
  canvas.height = ch;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const draw = (list) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, cw * chars.length, ch);
    g.fillStyle = '#fff';
    g.font = `500 ${ch / 1.12}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.forEach((c, i) => g.fillText(c, (i + 0.5) * cw, ch / 2));
  };
  draw(chars);
  const ink = chars.map((_, i) => {
    const d = g.getImageData(i * cw, 0, cw, ch).data;
    let sum = 0;
    for (let p = 0; p < d.length; p += 4) sum += d[p];
    return sum;
  });
  draw([...chars.map((c, i) => [c, ink[i]]).sort((a, b) => a[1] - b[1]).map((e) => e[0]), SOLID]);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

const CAMERA_Z = 9.5;

const POINTS_VERT = /* glsl */ `
  attribute vec3 aFrom, aTo, aAltFrom, aAltTo;
  attribute float aSeed, aGroupFrom, aGroupTo, aRail;
  uniform float uMix, uTime, uRotFrom, uRotTo, uScaleFrom, uScaleTo, uSize, uHot, uHotAmount, uHotSide, uPulseFrom, uPulseTo, uCalmFrom, uCalmTo, uEdge, uOpen, uEnter;
  uniform vec3 uOffFrom, uOffTo, uHolster, uRail, uPull;
  uniform vec2 uPx, uMouse, uRipple, uGrow, uFill;
  uniform float uGain, uRailLight, uRailIn, uAttract, uSteel, uGlow, uStarsOnText, uTextNdc;
  uniform vec4 uLamp, uStar;
  uniform vec2 uBridge, uSea;
  varying float vLight, vWarm;

  vec3 rotY(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  }

  // The bridge by night (see \`bridge\` in shapes.js): where a point of it is right
  // now, how brightly lit, and how much of that light is gold. \`mouse\` is the pointer, in the shape's own units.
  vec3 bridge(vec3 p, vec3 alt, float group, vec2 mouse, out float light, out float warm) {
    warm = 0.0;
    light = uSteel;
    if (group < 0.5) return p;
    if (group < 1.5) { // a lamp (uLamp: see tune.js): it wavers at its own rate, never quite evenly, and now and then flares
      float rate = 0.5 + 2.0 * fract(alt.x * 7.3);
      float dip = 0.5 + 0.3 * sin(uTime * rate + alt.x * 40.0) + 0.2 * sin(uTime * rate * 2.7 + alt.x * 91.0);
      float glint = pow(max(sin(uTime * (0.2 + 0.5 * fract(alt.x * 3.1)) + alt.x * 17.0), 0.0), 30.0);
      vec2 d = (p.xy - mouse) / 1.5;
      light = uLamp.x * alt.z * (1.0 - uLamp.y * dip) * (1.0 + uLamp.z * glint + uLamp.w * exp(-dot(d, d)));
      warm = alt.y;
      return p;
    }
    if (group > 3.5) { // a reflection: each glyph column of water has its own broken streak, running down it and dying away (alt.x: how far down it)
      float own = fract(sin(floor(p.x / 0.073) * 12.9898) * 43758.5453);
      float broken = smoothstep(0.0, 0.9, sin(p.y * (10.0 + 8.0 * own) + uTime * uSea.y * (0.5 + own) + own * 40.0));
      light = uGlow * alt.z * exp(-alt.x * 2.5) * (0.15 + broken) * (0.4 + own);
      warm = alt.y;
      return p + vec3(uSea.x * 0.6 * sin(p.y * 12.0 + uTime * uSea.y), 0.0, 0.0); // swaying with the swell
    }
    if (group > 2.5) { // a star (uStar: how many are lit, at rest, shining, seconds between its shinings): still and
      // faint, but once in a long while, each in its own time, it swells, holds a moment and fades, throwing a cross
      float since = fract(uTime / (uStar.w * (0.6 + 0.8 * fract(alt.y * 7.3))) + alt.y) * uStar.w * (0.6 + 0.8 * fract(alt.y * 7.3));
      float shine = smoothstep(0.0, 1.5, since) * (1.0 - smoothstep(2.5, 5.0, since)) * step(0.001, uStar.z);
      light = step(alt.x * ${STARS}.0, uStar.x) * mix(uStar.y * (1.0 - alt.z), uStar.z * mix(1.0, 3.0 * shine, alt.z), shine);
      return p;
    }
    // the sea: the horizon holds still; below it the swell drifts in as broken dashes, fainter the nearer the reader
    float near = (${SEA_Y.toFixed(1)} - p.y) / ${SEA_DEPTH.toFixed(1)};
    float swell = p.x * (1.6 - near) + p.y * 5.0 - uTime * uSea.y;
    light = near > 0.0 ? (2.4 - 1.4 * near) * smoothstep(-0.4, 0.8, sin(swell)) : 0.55;
    return p + step(0.001, near) * uSea.x * vec3(0.0, sin(swell), 0.0);
  }

  void main() {
    // A part that pulses (the current entry of the deploy log) breathes: its
    // points swell out to aAlt and back. uPulse* is its group, 0 for none.
    float wave = 0.5 + 0.5 * sin(uTime * 1.8 + aSeed * 0.8);
    float beatFrom = step(abs(aGroupFrom - uPulseFrom), 0.5) * step(0.5, uPulseFrom) * step(0.001, distance(aFrom, aAltFrom));
    float beatTo = step(abs(aGroupTo - uPulseTo), 0.5) * step(0.5, uPulseTo) * step(0.001, distance(aTo, aAltTo));
    float hotFrom = step(abs(aGroupFrom - uHot), 0.5) * (1.0 - uHotSide);
    float hotTo = step(abs(aGroupTo - uHot), 0.5) * uHotSide;
    // Points held in reserve for the hovered part (see RESERVE in shapes.js)
    // fly in to its drawing, a few at a time; aAlt.x counts from the right-hand edge.
    float unfold = smoothstep(0.0, 1.0, clamp(uOpen * 1.6 - aSeed * 0.6, 0.0, 1.0));
    float mineFrom = step(9.5, aGroupFrom) * step(abs(mod(aGroupFrom, ${RESERVE}.0) - uHot), 0.5) * (1.0 - uHotSide);
    float mineTo = step(9.5, aGroupTo) * step(abs(mod(aGroupTo, ${RESERVE}.0) - uHot), 0.5) * uHotSide;
    float openFrom = mineFrom * unfold, openTo = mineTo * unfold;
    // uOpen runs on past 1 once the drawing has landed. First the cable is
    // paid out: a point shows at its place along the cable (aAlt.z) only when
    // the cable has reached that far, and waits in the holster until then.
    // Then, plugged in, a ring bursts from the charge port and fades: those
    // points sit unlit on the port and leave in the direction aAlt.z.
    float reach = clamp((uOpen - 1.15) / 0.45, 0.0, 1.0);
    float burst = clamp((uOpen - 1.62) / 0.38, 0.0, 1.0);
    float ringLight = step(0.001, burst) * (1.0 - burst) * 2.2;
    float ring = 0.0;
    vec3 altFrom = aAltFrom, altTo = aAltTo;
    if (aGroupFrom > 29.5) { altFrom = vec3(altFrom.xy + vec2(cos(altFrom.z), sin(altFrom.z)) * burst, 0.0); ring = 1.0; }
    else if (aGroupFrom > 19.5) altFrom = vec3(mix(uHolster.xy, altFrom.xy, step(altFrom.z, reach)), 0.0);
    if (aGroupTo > 29.5) { altTo = vec3(altTo.xy + vec2(cos(altTo.z), sin(altTo.z)) * burst, 0.0); ring = 1.0; }
    else if (aGroupTo > 19.5) altTo = vec3(mix(uHolster.xy, altTo.xy, step(altTo.z, reach)), 0.0);
    vec3 edge = vec3(uEdge, 0.0, 0.0);
    vec3 a = rotY(mix(aFrom, altFrom + edge * step(9.5, aGroupFrom), max(beatFrom * wave, openFrom)), uRotFrom);
    vec3 b = rotY(mix(aTo, altTo + edge * step(9.5, aGroupTo), max(beatTo * wave, openTo)), uRotTo);
    float litFrom = 1.0, litTo = 1.0, warmFrom = 0.0, warmTo = 0.0;
    if (uBridge.x > 0.5) a = bridge(aFrom, aAltFrom, aGroupFrom, (uMouse - uOffFrom.xy) / uScaleFrom, litFrom, warmFrom);
    if (uBridge.y > 0.5) b = bridge(aTo, aAltTo, aGroupTo, (uMouse - uOffTo.xy) / uScaleTo, litTo, warmTo);

    // Bees: each takes off at its own moment, so the swarm strings out into
    // a stream between the shape it leaves and the one it builds further down.
    float m = smoothstep(0.0, 1.0, clamp((uMix - aSeed * 0.55) / 0.45, 0.0, 1.0));
    vec3 p = mix(a * uScaleFrom + uOffFrom, b * uScaleTo + uOffTo, m);
    float air = sin(m * 3.14159265); // 0 on a shape, 1 mid-flight
    // funnel toward the flight line, weave along it, and buzz
    vec3 line = mix(uOffFrom, uOffTo, m);
    p.xz = mix(p.xz, line.xz + 0.9 * vec2(sin(aSeed * 41.0), cos(aSeed * 53.0)), air * 0.65);
    p.x += air * 0.7 * sin(p.y * 1.1 + uTime * 1.6 + aSeed * 6.0);
    p += air * 0.22 * vec3(sin(uTime * 9.0 + aSeed * 100.0), cos(uTime * 8.0 + aSeed * 130.0), sin(uTime * 7.0 + aSeed * 170.0));

    // the swarm: every point hovers around its post, a few roam wide,
    // and the part under the pointer gets restless
    float hot = (hotFrom + hotTo) * uHotAmount;
    float roam = (fract(aSeed * 7.31) > 0.975 ? 0.35 : 0.03) + hot * 0.05;
    roam *= 1.0 - mix(uCalmFrom, uCalmTo, m); // a calm shape gives nothing away until its bees take off
    p += roam * vec3(sin(uTime * 1.3 + aSeed * 50.0), cos(uTime * 1.1 + aSeed * 70.0), sin(uTime * 0.9 + aSeed * 90.0));

    // On a shape that is drawn to the pointer (uAttract) the bees lean
    // towards it like filings to a magnet: barely at a distance, and more and
    // more steeply the closer it comes (a steep slope, not a straight one:
    // only the stretch nearest the pointer really moves), never overshooting it.
    // left alone it is never quite still: a slow ripple runs along it, a few pixels wide
    p.x += uAttract * uRipple.x * sin(p.y * 2.2 + uTime * uRipple.y + 1.3 * sin(uTime * 0.23));
    vec2 toMouse = uMouse - p.xy;
    float far = length(toMouse);
    // felt from well off to the side, but only by the stretch level with the pointer (the shape is an upright line)
    vec2 pull = toMouse / uPull.yz; // uPull and uRipple: see tune.js
    p.xy += toMouse / max(far, 0.001) * min(far * 0.9, uPull.x / pow(1.0 + dot(pull, pull), 1.5)) * uAttract;

    // arriving: on the first visit the bees fly in from all around, each at its own moment, weaving as they come
    // (fast at first, then settling: the cube of what is left of its flight)
    float away = pow(1.0 - clamp((uEnter - aSeed * 0.35) / 0.65, 0.0, 1.0), 3.0);
    p += away * 5.0 * vec3(sin(aSeed * 311.0), cos(aSeed * 173.0), sin(aSeed * 97.0));
    p += sin(away * 3.14159265) * 0.12 * vec3(sin(uTime * 5.0 + aSeed * 60.0), cos(uTime * 4.0 + aSeed * 80.0), 0.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize;
    vLight = mix(1.0, 0.22, smoothstep(6.5, 12.5, -mv.z));
    // hovered part brightens, the rest steps back
    vLight *= mix(1.0 - 0.5 * uHotAmount, 2.6, hot);
    vLight *= 1.0 - mix(beatFrom, beatTo, m) * wave * 0.4; // a breath thins as it swells
    // a drawing keeps to the background: fainter than the log it belongs to
    float open = mix(openFrom, openTo, m);
    vLight = mix(vLight, 2.3 * smoothstep(0.05, 0.85, uOpen), open); // and it fades up as it gathers
    vLight *= mix(1.0, ringLight, ring * open);
    // A log that is run through entry by entry (main.js). uGrow is how far
    // down the run has got, in the shape's own y: the line is there from the
    // start, but thin, and comes up to full weight behind the run. A dot is a
    // ring until its entry has passed, then fills: uFill counts the entries
    // filled, and a dot's inside is group ${FILL} + its entry. (.x is the
    // shape left, .y the one arrived at; other shapes get values that light everything.)
    float laidFrom = aGroupFrom > 9.5 ? 1.0 : aGroupFrom > ${FILL}.5 ? clamp(uFill.x - (aGroupFrom - ${FILL}.0 - 1.0), 0.0, 1.0)
      : mix(aGroupFrom > 0.5 ? 0.6 : 0.3, 1.0, smoothstep(uGrow.x - 0.06, uGrow.x + 0.02, aFrom.y));
    float laidTo = aGroupTo > 9.5 ? 1.0 : aGroupTo > ${FILL}.5 ? clamp(uFill.y - (aGroupTo - ${FILL}.0 - 1.0), 0.0, 1.0)
      : mix(aGroupTo > 0.5 ? 0.6 : 0.3, 1.0, smoothstep(uGrow.y - 0.06, uGrow.y + 0.02, aTo.y));
    vLight *= mix(laidFrom, laidTo, m) * mix(litFrom, litTo, m);
    vWarm = mix(warmFrom, warmTo, m);
    // stars behind the text column are turned down: at full light they read as stray full stops in it
    float star = mix(uBridge.x * step(2.5, aGroupFrom) * step(aGroupFrom, 3.5), uBridge.y * step(2.5, aGroupTo) * step(aGroupTo, 3.5), m);
    vLight *= mix(1.0, mix(uStarsOnText, 1.0, smoothstep(uTextNdc, uTextNdc + 0.12, gl_Position.x / gl_Position.w)), star);

    // A few bees leave their shape once the page has been scrolled (uRailIn
    // runs 0 to 1) and become the scrollbar's thumb, strung along it straight
    // in screen space. aRail is a bee's place along the thumb, 0 for everyone
    // else; uRail is the thumb: x, top, bottom.
    if (aRail > 0.0) {
      float k = smoothstep(0.0, 1.0, clamp((uRailIn - aSeed * 0.55) / 0.45, 0.0, 1.0)); // each sets off at its own moment
      float stray = step(0.9, fract(aSeed * 7.31)); // one in ten wanders off the line
      vec2 buzz = vec2(sin(uTime * 2.3 + aSeed * 50.0), cos(uTime * 1.7 + aSeed * 70.0)) * mix(vec2(1.2, 5.0), vec2(7.0, 14.0), stray);
      buzz += sin(k * 3.14159265) * 40.0 * vec2(sin(uTime * 3.0 + aSeed * 90.0), cos(uTime * 2.6 + aSeed * 110.0)); // weaving on the way over
      vec2 post = vec2(uRail.x, mix(uRail.y, uRail.z, aRail));
      gl_Position = vec4(mix(gl_Position.xy / gl_Position.w, post, k) + buzz * uPx * step(0.001, k), 0.0, 1.0);
      gl_PointSize = mix(uSize, 2.0, k);
      // over uGain: the thumb looks the same whatever shape the rest are in
      vLight = mix(vLight, uRailLight / uGain * (0.5 + fract(aSeed * 13.7)) * mix(1.0, 0.5, stray), k);
      vWarm *= 1.0 - k;
    }
  }
`;

const POINTS_FRAG = /* glsl */ `
  uniform float uGain;
  varying float vLight, vWarm;
  // green carries the share of the light that is gold
  void main() { gl_FragColor = vec4(vLight * uGain, vLight * uGain * vWarm, 0.0, 1.0); }
`;

const ASCII_FRAG = /* glsl */ `
  uniform sampler2D tScene, tAtlas;
  uniform vec2 uCell, uRes;
  uniform float uCount, uSlots, uSolid, uTextEdge, uTextFade;
  uniform vec3 uBg, uInk, uGold;
  void main() {
    vec2 cell = floor(gl_FragCoord.xy / uCell);
    vec2 inCell = fract(gl_FragCoord.xy / uCell);
    vec2 lit = texture2D(tScene, (cell + 0.5) * uCell / uRes).rg;
    float lum = min(lit.r, 1.0);
    lum = pow(lum, 0.8);
    float idx = min(floor(lum * uCount), uCount - 1.0);
    if (uSolid > 0.5 && lum > 0.85) idx = uCount; // a shape burnt solid, in the glyph chosen for it
    float glyph = texture2D(tAtlas, vec2((idx + inCell.x) / uSlots, inCell.y)).r;
    // the cloud runs behind the text column, turned down so the text stays readable
    float behindText = mix(1.0 - 0.8 * uTextFade, 1.0, smoothstep(uTextEdge * 0.7, uTextEdge * 1.3, gl_FragCoord.x));
    gl_FragColor = vec4(mix(uBg, mix(uInk, uGold, clamp(lit.g / max(lit.r, 0.001), 0.0, 1.0)), glyph * (0.4 + 0.6 * lum) * behindText), 1.0);
  }
`;

// Keeps, per glyph cell, the brightest it has been lately: whatever moves
// leaves a fading wake, and whatever holds still looks exactly as before.
const TRAIL_FRAG = /* glsl */ `
  uniform sampler2D tNow, tBefore;
  uniform vec2 uSize;
  uniform float uKeep;
  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    // the small subtraction lets 8-bit values actually reach zero
    vec2 wake = max(texture2D(tBefore, uv).rg * uKeep - 0.004, 0.0);
    gl_FragColor = vec4(max(texture2D(tNow, uv).rg, wake), 0.0, 1.0);
  }
`;

// textColumn: an element as wide as the page's text column, which the cloud dims behind
// measure: where things are on the page, for the shapes to be fitted to on a small screen (main.js)
export function createScene(canvas, labelLayer, textColumn, onPick, measure) {
  const narrow = matchMedia(NARROW);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = narrow.matches ? 32000 : 64000;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.autoClear = false;

  const ch = Math.round(CELL_H * dpr), cw = Math.round((CELL_H / 1.12) * 0.6 * dpr);

  /* the cloud */
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.z = CAMERA_Z;
  const tanHalf = Math.tan((camera.fov / 2) * (Math.PI / 180));
  const built = SHAPES.map((s) => s.make(count));
  const posAttrs = built.map((b) => new THREE.BufferAttribute(b.positions, 3));
  const groupAttrs = built.map((b) => new THREE.BufferAttribute(b.groups, 1));
  // where a shape's points pulse out to; for most shapes, nowhere
  const altAttrs = built.map((b, i) => (b.alt ? new THREE.BufferAttribute(b.alt, 3) : posAttrs[i]));
  const seeds = new Float32Array(count);
  // one bee in 200 is the scrollbar's: its place along the thumb, 0 for the rest
  const rail = new Float32Array(count);
  let railCount = 0;
  for (let i = 0; i < count; i++) {
    seeds[i] = Math.random();
    if (Math.random() < 0.005) { rail[i] = Math.random() || 1; railCount++; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', posAttrs[0]);
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute('aRail', new THREE.BufferAttribute(rail, 1));
  const cloudMat = new THREE.ShaderMaterial({
    vertexShader: POINTS_VERT,
    fragmentShader: POINTS_FRAG,
    uniforms: {
      uMix: { value: 0 }, uTime: { value: 0 }, uEnter: { value: 1 }, uSize: { value: 2 }, uGain: { value: 0 },
      uRotFrom: { value: 0 }, uRotTo: { value: 0 }, uScaleFrom: { value: 1 }, uScaleTo: { value: 1 },
      uOffFrom: { value: new THREE.Vector3() }, uOffTo: { value: new THREE.Vector3() },
      uHot: { value: 0 }, uHotAmount: { value: 0 }, uHotSide: { value: 0 }, uPulseFrom: { value: 0 }, uPulseTo: { value: 0 }, uEdge: { value: 0 },
      uOpen: { value: 0 }, uHolster: { value: new THREE.Vector3(...HOLSTER) },
      uCalmFrom: { value: 0 }, uCalmTo: { value: 0 },
      uRail: { value: new THREE.Vector3(2, 0, 0) }, uPx: { value: new THREE.Vector2() }, uRailLight: { value: 0 }, uRailIn: { value: 0 },
      uMouse: { value: new THREE.Vector2() }, uAttract: { value: 0 }, uGrow: { value: new THREE.Vector2(-1e3, -1e3) }, uFill: { value: new THREE.Vector2(99, 99) }, uPull: { value: new THREE.Vector3() }, uRipple: { value: new THREE.Vector2() },
      uBridge: { value: new THREE.Vector2() }, uSea: { value: new THREE.Vector2() }, uLamp: { value: new THREE.Vector4() }, uSteel: { value: 1 }, uGlow: { value: 1 }, uStar: { value: new THREE.Vector4() }, uStarsOnText: { value: 1 }, uTextNdc: { value: -1 },
    },
    blending: THREE.AdditiveBlending, depthTest: false, transparent: true,
  });
  const cloud = new THREE.Points(geo, cloudMat);
  cloud.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(cloud);

  /* the glyph pass */
  const target = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  let wake = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false }));
  const flat = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const trailMat = new THREE.ShaderMaterial({
    vertexShader: flat,
    fragmentShader: TRAIL_FRAG,
    uniforms: {
      tNow: { value: target.texture }, tBefore: { value: null },
      uSize: { value: new THREE.Vector2() }, uKeep: { value: still ? 0 : 0.94 },
    },
    depthTest: false,
  });
  const trailQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), trailMat);
  trailQuad.frustumCulled = false;
  const trailScene = new THREE.Scene();
  trailScene.add(trailQuad);
  const asciiMat = new THREE.ShaderMaterial({
    vertexShader: flat,
    fragmentShader: ASCII_FRAG,
    uniforms: {
      tScene: { value: target.texture }, tAtlas: { value: glyphAtlas(cw, ch) },
      uCell: { value: new THREE.Vector2(cw, ch) }, uRes: { value: new THREE.Vector2() },
      uCount: { value: [...GLYPHS].length }, uSlots: { value: [...GLYPHS].length + 1 }, uSolid: { value: 0 }, uTextEdge: { value: 1 }, uTextFade: { value: 1 },
      uBg: { value: new THREE.Color(BG) }, uInk: { value: new THREE.Color() }, uGold: { value: new THREE.Color(GOLD) },
    },
    depthTest: false,
  });
  onTone((hex) => asciiMat.uniforms.uInk.value.set(hex));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), asciiMat);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.Camera();

  let textEdgeCss = 0; // where the text column ends
  let places = []; // per shape: [x, y, scale]
  let page = 0;    // one screen of scroll, in world units
  // The size of the canvas, which on a phone is that of the screen with the browser's bars away: it holds
  // still while they come and go, which `innerHeight` does not.
  let width = 0, height = 0, stacked = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== width || h !== height) renderer.setSize(w, h, false); // (this clears it, so only when it must)
    [width, height] = [w, h];
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    asciiMat.uniforms.uRes.value.set(canvas.width, canvas.height);
    // two samples per glyph cell each way, averaged by the linear filter
    const tw = Math.round((canvas.width / cw) * 2), th = Math.round((canvas.height / ch) * 2);
    for (const t of [target, ...wake]) t.setSize(tw, th);
    trailMat.uniforms.uSize.value.set(tw, th);
    const wide = !narrow.matches;
    const halfH = tanHalf * camera.position.z, halfW = halfH * camera.aspect;
    page = halfH * 2;
    const px = page / h; // a CSS px in world units
    const glyph = { w: (cw / dpr) * px, h: (ch / dpr) * px };
    const stack = !wide && (NAME_W * cw) / dpr > w - 48;
    if (stack !== stacked) { // the name on two lines, or back on one
      stacked = stack;
      posAttrs[0].copyArray(SHAPES[0].make(count, stacked).positions).needsUpdate = true;
    }
    if (wide) places = SHAPES.map((s) => s.place(halfW, halfH, glyph));
    else {
      const fit = { on: (x, y) => [x * px - halfW, halfH - y * px], px, glyph, halfW, halfH, width: w, stacked, far: CAMERA_Z, page: measure() };
      places = SHAPES.map((s) => s.small(fit));
    }
    textEdgeCss = wide ? textColumn.getBoundingClientRect().right : 0;
    asciiMat.uniforms.uTextEdge.value = Math.max(1, textEdgeCss * (canvas.width / w));
    cloudMat.uniforms.uTextNdc.value = wide ? (textEdgeCss / w) * 2 - 1 : -2;
  }
  resize();
  addEventListener('resize', resize);

  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / width) * 2 - 1;
    mouse.y = (e.clientY / height) * 2 - 1;
    mouse.seen = true;
  });

  /* the parts you can point at */
  let over = null, picked = null; // the part under the pointer, and the one the page points at (`point`)
  let scrolled = -Infinity;       // when the page last moved
  addEventListener('scroll', (e) => { scrolled = e.timeStamp; }, { passive: true });
  let hot = null;                 // the one that is lit: the first of them that is on screen
  const pins = SHAPES.flatMap((shape, index) => shape.labels.map((label) => {
    const el = document.createElement(label.href ? 'a' : label.pop ? 'button' : 'span');
    if (label.pop) el.addEventListener('click', () => onPick(label.pop, el.getBoundingClientRect()));
    if (label.href) el.href = label.href;
    el.className = [label.side, label.quiet && 'quiet', label.entry && 'entry'].filter(Boolean).join(' ');
    const caption = document.createElement('b');
    if (label.copy) caption.innerHTML = document.querySelector(label.copy).innerHTML;
    else caption.textContent = label.text;
    el.append(caption);
    labelLayer.append(el);
    const pin = { el, shape, index, pop: label.pop, group: label.group, size: label.size, at: new THREE.Vector3(...label.at) };
    // an entry of the log calls its drawing in only when a mouse is moved onto it: not when the scroll
    // brings it under a mouse at rest, nor for a finger that lands on it to scroll
    if (label.entry) el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && (e.movementX || e.movementY) && e.timeStamp - scrolled > 200) over = pin; });
    else el.addEventListener('pointerenter', () => { over = pin; });
    el.addEventListener('pointerleave', () => { if (over === pin) over = null; });
    return pin;
  }));
  const pinned = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  let wanted = 0, current = 0, segment = -1;
  let stride = 1; // distance between two sections, in screens
  let lastMs = 0;
  // the run through the shape with `entries`: how far down it has got (far below it: all the way),
  // which entry is running (it breathes; 0 for none), and how many have passed (their dots are filled)
  let grown = -1e3, running = 0, passed = 99;
  let railOn = false; // the scrollbar's bees have been called over
  const angle = (shape, t) => (shape.spin ? t * 0.14 : shape.still ? 0 : Math.sin(t * 0.4) * TUNE.sway * (narrow.matches ? 0.4 : 1));
  const lerp = THREE.MathUtils.lerp;
  const gainOf = (shape) => (narrow.matches && shape.gainSmall) || (shape.gain ?? 1);

  let arrived = null; // when the first frame was drawn
  function frame(ms) {
    arrived ??= ms;
    const t = still ? 0 : ms / 1000;
    current += (wanted - current) * 0.3;
    const seg = Math.min(Math.floor(current), SHAPES.length - 2);
    if (seg !== segment) {
      segment = seg;
      geo.setAttribute('aFrom', posAttrs[seg]);
      geo.setAttribute('aTo', posAttrs[seg + 1]);
      geo.setAttribute('aGroupFrom', groupAttrs[seg]);
      geo.setAttribute('aGroupTo', groupAttrs[seg + 1]);
      geo.setAttribute('aAltFrom', altAttrs[seg]);
      geo.setAttribute('aAltTo', altAttrs[seg + 1]);
    }
    const from = SHAPES[seg], to = SHAPES[seg + 1];
    const u = cloudMat.uniforms;
    // hold each shape while its section is centred, morph in between
    const mix = THREE.MathUtils.smoothstep(current - seg, 0.04, 0.85);
    // A shape drifts up with its section and the next one arrives from below,
    // so between two of them the swarm has real distance to cover.
    // A shape that `rides` is part of the page (the title) and scrolls away with it;
    // one that is `inPlace` does not move at all, and its section's text fades in around it.
    const at = (index) => [places[index][0], places[index][1] + (current - index) * page * stride * (SHAPES[index].rides ? 1 : SHAPES[index].inPlace ? 0 : 0.6)];
    u.uMix.value = mix;
    u.uTime.value = t;
    u.uEnter.value = still ? 1 : Math.min(1, (ms - arrived) / (TUNE.enter * 1000));
    u.uGain.value = (4200 / count) * lerp(gainOf(from), gainOf(to), mix);
    // `crisp` shapes draw each point half a glyph wide, so nothing bleeds into the next cell
    u.uSize.value = lerp(from.crisp ? 1 : 2, to.crisp ? 1 : 2, mix);
    u.uOffFrom.value.set(...at(seg), 0);
    u.uOffTo.value.set(...at(seg + 1), 0);
    u.uPulseFrom.value = from.entries ? running : 0;
    u.uPulseTo.value = to.entries ? running : 0;
    u.uCalmFrom.value = from.calm ? 1 : 0;
    u.uCalmTo.value = to.calm ? 1 : 0;
    u.uPull.value.set(TUNE.magnetForce, TUNE.magnetReach, TUNE.magnetSpan);
    u.uRipple.value.set(TUNE.rippleSize, TUNE.rippleSpeed);
    trailMat.uniforms.uKeep.value = still ? 0 : TUNE.trail;
    u.uGrow.value.set(from.entries ? grown : -1e3, to.entries ? grown : -1e3);
    u.uFill.value.set(from.entries ? passed : 99, to.entries ? passed : 99);
    u.uAttract.value = lerp(from.attract ? 1 : 0, to.attract ? 1 : 0, mix);
    // the pointer in world units, trailed a little so the bees are seen to follow it
    u.uMouse.value.x += ((mouse.x * page * camera.aspect) / 2 - u.uMouse.value.x) * 0.25;
    u.uMouse.value.y += ((-mouse.y * page) / 2 - u.uMouse.value.y) * 0.25;
    u.uBridge.value.set(from.bridge ? 1 : 0, to.bridge ? 1 : 0);
    u.uSea.value.set(TUNE.seaSize, TUNE.seaSpeed);
    // the lamps answer the pointer only once there is one, and not where motion is unwelcome
    u.uLamp.value.set(TUNE.lampGain, TUNE.twinkle, TUNE.glint, mouse.seen && !still ? TUNE.pointerGlint : 0);
    u.uSteel.value = TUNE.steel;
    u.uGlow.value = TUNE.glowGain;
    // a star's own cycle is long enough that, of all those lit, one shines every `starEvery` seconds; never where motion is unwelcome
    u.uStar.value.set(TUNE.stars, TUNE.starGain, still ? 0 : TUNE.starGlint, TUNE.starEvery * Math.max(1, TUNE.stars));
    u.uStarsOnText.value = TUNE.starsOnText;
    u.uRotFrom.value = angle(from, t);
    u.uRotTo.value = angle(to, t);
    u.uScaleFrom.value = places[seg][2];
    u.uScaleTo.value = places[seg + 1][2];
    hot = over ?? (picked?.seen ? picked : null);
    if (hot) {
      u.uHot.value = hot.group;
      u.uHotSide.value = hot.index === seg ? 0 : 1; // which of the two shapes in play is the hovered one
      // the screen's right-hand edge, in the hovered shape's own coordinates
      u.uEdge.value = ((page * camera.aspect) / 2 - at(hot.index)[0]) / places[hot.index][2];
    }
    u.uHotAmount.value += ((hot ? 1 : 0) - u.uHotAmount.value) * 0.15;
    // a drawing takes its time coming in (0 to 1), then its cable and the burst play out (1 to 2); leaving is quicker
    // (by the clock, so it takes as long on any screen)
    const dt = Math.min(0.05, (ms - lastMs) / 1000);
    lastMs = ms;
    u.uRailIn.value = Math.min(1, u.uRailIn.value + (railOn ? dt * 0.55 : 0));
    u.uOpen.value = THREE.MathUtils.clamp(u.uOpen.value + dt * (hot ? 0.6 : -3), 0, 2);
    asciiMat.uniforms.uSolid.value = (mix < 0.5 ? from : to).solid ? 1 : 0;
    asciiMat.uniforms.uTextFade.value = lerp(from.overText ? 0 : 1, to.overText ? 0 : 1, mix);
    // a `still` shape is locked flat: no tilt, no following the pointer
    const free = narrow.matches ? 0 : lerp(from.still ? 0 : 1, to.still ? 0 : 1, mix); // nor does one fitted to the page
    cloud.rotation.y += (mouse.x * 0.25 * free - cloud.rotation.y) * 0.05;
    cloud.rotation.x += ((0.12 + mouse.y * 0.12) * free - cloud.rotation.x) * 0.05;

    cloud.updateMatrixWorld();
    for (const pin of pins) {
      const show = Math.max(0, 1 - Math.abs(current - pin.index) * 3.5);
      const [x, y] = at(pin.index), scale = places[pin.index][2];
      pinned.copy(pin.at).applyAxisAngle(yAxis, angle(pin.shape, t)).multiplyScalar(scale);
      pinned.x += x;
      pinned.y += y;
      pinned.applyMatrix4(cloud.matrixWorld);
      const depth = camera.position.z - pinned.z;
      pinned.project(camera);
      const px = (pinned.x + 1) / 2 * width, py = (1 - pinned.y) / 2 * height;
      // nothing clickable ever sits on top of the text column
      const visible = show > 0.02 && (narrow.matches || pin.shape.overText || px > textEdgeCss + 40);
      pin.el.style.visibility = visible ? 'visible' : 'hidden';
      pin.seen = visible;
      if (!visible) { if (over === pin) over = null; continue; }
      const perUnit = (height / 2 / (tanHalf * depth)) * scale;
      const w = pin.size[0] * perUnit, h = pin.size[1] * perUnit;
      pin.el.style.opacity = show * THREE.MathUtils.clamp(1.9 - depth * 0.12, 0.3, 1);
      pin.el.style.width = `${w}px`;
      pin.el.style.height = `${h}px`;
      pin.el.style.transform = `translate(${px - w / 2}px, ${py - h / 2}px)`;
    }

    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    trailMat.uniforms.tBefore.value = wake[0].texture;
    renderer.setRenderTarget(wake[1]);
    renderer.render(trailScene, quadCam);
    asciiMat.uniforms.tScene.value = wake[1].texture;
    wake = [wake[1], wake[0]];
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // position: 0 = first section centred, 1 = second, fractions in between
  return {
    setPosition(p, screensApart) { wanted = p; stride = screensApart; },
    // light up the part that opens the pop-up `name`, as if it were hovered; null to let go
    // where the scrollbar's thumb is, in CSS px: its centre line, top and height;
    // `on` sends its bees over, and they stay
    setThumb(x, top, long, on) {
      railOn ||= on;
      const cell = cw / dpr; // snapped to a glyph column: one lit column, not two half-lit ones
      const cx = (Math.floor(x / cell) + 0.5) * cell;
      const u = cloudMat.uniforms;
      u.uRail.value.set((cx / width) * 2 - 1, 1 - (top / height) * 2, 1 - ((top + long) / height) * 2);
      u.uPx.value.set(2 / width, 2 / height);
      u.uRailLight.value = (0.67 * long) / CELL_H / Math.max(1, railCount); // about half-bright glyphs, however long the thumb
    },
    setRun(y, entry, done) { grown = y; running = entry; passed = done; },
    point(name) { picked = name ? pins.find((pin) => pin.pop === name) ?? null : null; },
  };
}
