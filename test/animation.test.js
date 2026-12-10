import assert from 'node:assert/strict';
import { test } from 'node:test';

import { progressAt } from '../src/motion.js';
import {
  animationValue,
  gatherParts,
  partProgress,
  partTimes,
  partTransforms,
  placeParts,
  gatherLights,
  lightLevels,
  lightValue,
  planClock,
} from '../src/animation.js';
import { readSvg } from '../src/svg.js';

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not near ${expected}`);
}

/** The first animation of a drawing with one animated line. */
function animationOf(animateTransform) {
  const text = `<svg><line x1="0" y1="0" x2="10" y2="0">${animateTransform}</line></svg>`;
  return readSvg(text).animations[0];
}

const spin = animationOf('<animateTransform attributeName="transform" type="rotate" from="0 5 0" to="360 5 0" dur="10s"/>');
const swing = animationOf('<animateTransform attributeName="transform" type="translate" values="0 0; 8 0; 2 0; 8 0" dur="3s"/>');

test('planClock fits a whole number of cycles of each animation in the hold', () => {
  const slow = { ...spin, period: 10 };
  const fast = { ...spin, period: 3 };
  const clock = planClock([slow, fast], [], 40, 1);
  assert.ok(clock);
  // The clock speeds up over half of the longest cycle.
  assert.equal(clock.timing.rampTime, 5);
  // The hold less one ramp holds 3.5 slow cycles and about 11.7 fast ones.
  assert.deepEqual(clock.cycles, [4, 12]);
  assert.equal(clock.repeat, 4);
  // The clock goes from 0 to 1 in the hold, from rest to rest.
  assert.equal(progressAt(clock.timing, 0), 0);
  near(progressAt(clock.timing, 40), 1);
  near(progressAt(clock.timing, 20), 0.5);

  // Twice the animation speed gives about twice the cycles, with half the ramp: 37.5 seconds hold
  // 7.5 slow cycles and 25 fast ones. A short hold still holds one cycle.
  assert.deepEqual(planClock([slow, fast], [], 40, 2)?.cycles, [8, 25]);
  assert.deepEqual(planClock([slow], [], 4, 1)?.cycles, [1]);
  assert.equal(planClock([slow], [], 4, 1)?.timing.rampTime, 2);
  // No speed, no hold, or no animation: the parts do not move.
  assert.equal(planClock([slow], [], 40, 0), null);
  assert.equal(planClock([slow], [], 0, 1), null);
  assert.equal(planClock([], [], 40, 1), null);
});

test('animationValue goes through the keys and repeats each cycle', () => {
  // A full turn goes on turning: each cycle adds 360 degrees.
  near(animationValue(spin, 0)[0], 0);
  near(animationValue(spin, 0.25)[0], 90);
  near(animationValue(spin, 2.5)[0], 900);
  assert.deepEqual(animationValue(spin, 0.25).slice(1), [5, 0]);
  // A cycle of the swing goes forth and back over its keys, in two times the duration.
  const keys = [0, 8, 2, 8, 2, 8];
  keys.forEach((value, k) => near(animationValue(swing, k / 6)[0], value));
  near(animationValue(swing, 1)[0], 0);
  near(animationValue(swing, 7 / 6)[0], 8);
});

test('animationValue never goes past a key, and comes to rest where it turns back', () => {
  const step = 1e-4;
  for (let phase = 0; phase < 1; phase += 0.001) {
    const value = animationValue(swing, phase)[0];
    assert.ok(value >= -1e-9 && value <= 8 + 1e-9, `${value} at ${phase}`);
  }
  // The keys at 8 are turns, so the rate of change is 0 there. Elsewhere it changes with no jump.
  for (const key of [1 / 6, 3 / 6, 5 / 6]) {
    const rate = (animationValue(swing, key + 1e-6)[0] - animationValue(swing, key - 1e-6)[0]) / 2e-6;
    near(rate, 0, 1e-3);
  }
  for (let phase = 0.01; phase < 1; phase += 0.0123) {
    const left = (animationValue(swing, phase)[0] - animationValue(swing, phase - step)[0]) / step;
    const right = (animationValue(swing, phase + step)[0] - animationValue(swing, phase)[0]) / step;
    assert.ok(Math.abs(left - right) < 0.5, `rate jumps from ${left} to ${right} at ${phase}`);
  }
});

/** The moving parts of a drawing of a still bar and a turning blade, for points on both. */
function bladeParts(speed = 1) {
  const drawing = readSvg(
    '<svg><line x1="-50" y1="40" x2="50" y2="40"/>' +
      '<line x1="-20" y1="0" x2="20" y2="0">' +
      '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s"/></line></svg>',
  );
  const clock = planClock(drawing.animations, [], 30, speed);
  assert.ok(clock);
  // Unit space: 1 unit is 100 drawing units, and up is the second number.
  const toUnit = [0.01, 0, 0, -0.01, 0, 0];
  return {
    animations: drawing.animations,
    parts: drawing.parts.map(({ factors }) => ({ factors: [toUnit, ...factors] })),
    clock,
    // A point on the bar, and the tip of the blade.
    partOf: Int32Array.from([-1, 0]),
    local: Float64Array.from([0, 0, 20, 0]),
    size: 50,
  };
}

test('placeParts moves the points of a part, and keeps the other points at rest', () => {
  const parts = bladeParts();
  const rest = Float32Array.from([1, 2, 3, 10, 0, 0]);
  // The blade tip is 0.2 units from the center: 10 meters at size 50.
  const out = new Float64Array(6);
  placeParts(parts, rest, 0, out);
  assert.deepEqual(Array.from(out.subarray(0, 3)), [1, 2, 3]);
  near(out[3], 10);
  near(out[5], 0);
  // The cycles of the hold: 30 seconds less a ramp of 5 seconds holds 2.5 turns, so 3 turns.
  assert.deepEqual(parts.clock.cycles, [3]);
  // A quarter turn clockwise in the drawing, where y points down, takes the tip down.
  placeParts(parts, rest, 1 / 12, out);
  near(out[3], 0);
  near(out[5], -10);
  // The tip stays on its circle, and the hold ends where it started.
  for (let progress = 0; progress <= 1; progress += 0.01) {
    placeParts(parts, rest, progress, out);
    near(Math.hypot(out[3], out[5]), 10);
  }
  placeParts(parts, rest, 1, out);
  near(out[3], 10);
  near(out[5], 0);
  // Only the points from `first` to `end` change.
  const one = new Float64Array(6).fill(7);
  placeParts(parts, rest, 0, one, 1, 2);
  assert.deepEqual(Array.from(one.subarray(0, 3)), [7, 7, 7]);
  // The transform of the part at the start of the clock.
  const [a, b, c, d, e, f] = partTransforms(parts, 0);
  assert.deepEqual([a, b, c, d, e, f].map((value) => Math.round(value * 1e9) / 1e9), [0.01, 0, 0, -0.01, 0, 0]);
});

test('the clock of the parts starts and ends the hold at rest', () => {
  const parts = bladeParts();
  near(partProgress(parts, 0), 0);
  near(partProgress(parts, 30), 1);
  const rate = (time) => (partProgress(parts, time + 1e-3) - partProgress(parts, time - 1e-3)) / 2e-3;
  near(rate(1e-3), 0, 1e-3);
  near(rate(30 - 1e-3), 0, 1e-3);
  assert.ok(rate(15) > 0);
});

test('gatherParts takes the parts of the points in a new order', () => {
  const parts = bladeParts();
  const gathered = gatherParts(parts, [1, 1, 0]);
  assert.deepEqual(Array.from(gathered.partOf), [0, 0, -1]);
  assert.deepEqual(Array.from(gathered.local), [20, 0, 20, 0, 0, 0]);
  assert.equal(gathered.clock, parts.clock);
});

test('partTimes looks at each cycle, at the ends of the ramps, and around each key', () => {
  const parts = bladeParts();
  const times = partTimes(parts.clock, parts.animations, 36, 4096, 0.002);
  // Three turns, 36 looks each, plus the ends of the ramps and just inside them.
  assert.equal(times.length, 3 * 36 + 1 + 4);
  assert.ok(times.includes(5) && times.includes(25));
  // An animation with more than one key adds looks on both sides of each key.
  const clock = planClock([swing], [], 30, 1);
  assert.ok(clock);
  const keyed = partTimes(clock, [swing], 36, 4096, 0.002);
  assert.equal(keyed.length, clock.cycles[0] * 36 + 1 + 4 + clock.cycles[0] * swing.times.length * 2);
  // A limit keeps the count of looks down.
  assert.equal(partTimes(clock, [swing], 36, 10, 0.002).length, 10 + 1 + 4);
});

// Animated lights.

/** The light animations of a drawing with one line that holds the animate elements. */
function lightsOf(animate, line = '<line x1="0" y1="0" x2="10" y2="0" stroke="red">') {
  return readSvg(`<svg>${line}${animate}</line></svg>`);
}

test('planClock keeps one rate when only lights change, and fits whole cycles of each light', () => {
  const blink = { period: 3 };
  const fade = { period: 7 };
  const clock = planClock([], [blink, fade], 40, 1);
  assert.ok(clock);
  assert.equal(clock.timing.rampTime, 0);
  assert.deepEqual(clock.cycles, []);
  // 40 seconds hold 13.3 blinks and 5.7 fades.
  assert.deepEqual(clock.lightCycles, [13, 6]);
  near(progressAt(clock.timing, 10), 0.25);
  near(progressAt(clock.timing, 30), 0.75);
  // With moving parts, the lights run on the clock of the parts, with its ramps.
  const withParts = planClock([{ ...spin, period: 10 }], [blink], 40, 1);
  assert.equal(withParts?.timing.rampTime, 5);
  assert.deepEqual(withParts?.lightCycles, [12]);
  // A light still holds one cycle in a short hold.
  assert.deepEqual(planClock([], [fade], 2, 1)?.lightCycles, [1]);
});

test('lightValue moves in straight lines, or holds each value, and starts again each cycle', () => {
  const { lightAnimations } = lightsOf(
    '<animate attributeName="stroke" values="red; blue; lime" keyTimes="0; 0.25; 1" dur="4s"/>' +
      '<animate attributeName="opacity" values="1; 0.2; 0.6" calcMode="discrete" dur="3s"/>',
  );
  const [color, opacity] = lightAnimations;
  assert.deepEqual(color.times, [0, 0.25, 1]);
  assert.deepEqual(lightValue(color, 0), [1, 0, 0]);
  assert.deepEqual(lightValue(color, 0.125), [0.5, 0, 0.5]);
  assert.deepEqual(lightValue(color, 0.25), [0, 0, 1]);
  assert.deepEqual(lightValue(color, 0.625), [0, 0.5, 0.5]);
  // The next cycle starts again with red, as in a browser.
  assert.deepEqual(lightValue(color, 1), [1, 0, 0]);
  assert.deepEqual(lightValue(color, 3.125), [0.5, 0, 0.5]);
  // Three values of a discrete animation share the cycle.
  assert.equal(opacity.discrete, true);
  assert.deepEqual(opacity.times, [0, 1 / 3, 2 / 3]);
  assert.deepEqual(lightValue(opacity, 0.3), [1]);
  assert.deepEqual(lightValue(opacity, 0.5), [0.2]);
  assert.deepEqual(lightValue(opacity, 0.9), [0.6]);
});

test('lightLevels gives each light its color at full strength, and its brightness against its brightest key', () => {
  const drawing = lightsOf(
    '<animate attributeName="stroke" values="#ff0000; #400000; #000000; #000080" dur="4s"/>' +
      '<animate attributeName="stroke-opacity" values="0.5; 0.25" dur="4s"/>',
  );
  assert.equal(drawing.lights.length, 1);
  const lights = {
    animations: drawing.lightAnimations,
    lights: drawing.lights,
    clock: /** @type {any} */ ({ lightCycles: [1, 1] }),
    lightOf: Int32Array.of(0),
  };
  const at = (progress) => Array.from(lightLevels(lights, progress));
  // Red at the start: full strength, and the opacity is at its largest.
  assert.deepEqual(at(0), [1, 0, 0, 1]);
  // Dark red is red at a quarter of the brightness, and the opacity has gone down a third of the way.
  const [red, green, blue, level] = at(1 / 3);
  assert.deepEqual([red, green, blue], [1, 0, 0]);
  near(level, (0x40 / 0xff) * (0.5 - 0.25 / 3) / 0.5, 1e-6);
  // Black keeps the color that the drone has, with no light.
  const black = at(2 / 3);
  assert.equal(black[0], -1);
  near(black[3], 0, 1e-9);
  // Navy blue is blue at half brightness.
  const navy = at(0.99999);
  near(navy[2], 1, 1e-6);
  near(navy[3], (0x80 / 0xff) * (0.25 + 0.25 * 0.00001 * 3) / 0.5, 1e-3);
  // A light with only an opacity keeps the color of the drone.
  const fading = lightsOf('<animate attributeName="opacity" from="1" to="0" dur="2s"/>');
  const only = lightLevels(
    { animations: fading.lightAnimations, lights: fading.lights, clock: /** @type {any} */ ({ lightCycles: [1] }), lightOf: Int32Array.of(0) },
    0.5,
  );
  assert.equal(only[0], -1);
  near(only[3], 0.5, 1e-6);
});

test('gatherLights takes the lights of the points in a new order', () => {
  const lights = { animations: [], lights: [], clock: /** @type {any} */ ({}), lightOf: Int32Array.of(-1, 0, 1) };
  assert.deepEqual(Array.from(gatherLights(lights, [2, 2, 0, 1]).lightOf), [1, 1, -1, 0]);
});
