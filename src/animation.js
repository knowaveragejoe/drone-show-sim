// The animations of an SVG drawing in the hold of a formation: its moving parts and its
// animated lights.
//
// The SVG reader (`svg.js`) makes each animation a loop. In the hold, each animation runs a
// whole number of its cycles, as near to its speed in the drawing (times the animation speed)
// as the hold allows, and at least one. All animations of a formation run on one clock, so
// the drawing keeps its timing. When parts move, the clock has the trapezoid profile of a
// turn: it speeds up from rest and slows down to rest at the end of the hold. The parts then
// end the hold where they started it, so the flights to and from the formation do not change.
// When only lights change, the clock keeps one rate.
//
// Between its keys, a transform follows a smooth curve. Each number of the transform follows
// a monotone cubic curve through the keys (as in PCHIP): it never goes past a key value, and
// its rate of change has no jumps. At a key where a number turns back, it comes to rest. A
// drone of a part then has no jump in its velocity.
//
// A light goes from key to key in a straight line, or keeps each value until the next key, as
// in a browser. The brightest key of each animation is full brightness.

import { progressAt, timeOfProgress } from './motion.js';
import { transformMatrix } from './svg.js';

/**
 * When the animations run in the hold.
 * @typedef {object} AnimationClock
 * @property {import('./motion.js').Timing} timing the progress of the clock, from 0 at the start
 *   of the hold to 1 at its end
 * @property {number[]} cycles the whole number of cycles of each animation of a part in the
 *   hold, at least 1
 * @property {number[]} lightCycles the whole number of cycles of each animation of a light in
 *   the hold, at least 1
 * @property {number} repeat how many times the parts go through the same places in the hold:
 *   the greatest common divisor of their cycles
 */

/**
 * The moving parts of a formation in its hold, for its points or for its drones.
 * @typedef {object} HoldParts
 * @property {import('./svg.js').TransformAnimation[]} animations
 * @property {import('./svg.js').DrawingPart[]} parts transform of each part, from its frame to unit space
 * @property {AnimationClock} clock
 * @property {Int32Array} partOf the part of each point; -1 for a point that does not move
 * @property {Float64Array} local x and y of each point in the frame of its part
 * @property {number} size size of the formation, meters
 */

/**
 * The animated lights of a formation in its hold, for its points or for its drones.
 * @typedef {object} HoldLights
 * @property {import('./svg.js').LightAnimation[]} animations
 * @property {import('./svg.js').DrawingLight[]} lights
 * @property {AnimationClock} clock
 * @property {Int32Array} lightOf the light of each point; -1 for a point whose light does not change
 */

/**
 * Plans the clock of the animations of a drawing in a hold. With moving parts, the clock
 * speeds up over half of the longest cycle of a part, at most half of the hold, and slows
 * down over the same time at the end. With lights only, it keeps one rate.
 * @param {import('./svg.js').TransformAnimation[]} parts the animations of the parts
 * @param {import('./svg.js').LightAnimation[]} lights the animations of the lights
 * @param {number} hold length of the hold, seconds
 * @param {number} speed animation speed: 1 is the speed of the drawing
 * @returns {AnimationClock | null} null when nothing changes
 */
export function planClock(parts, lights, hold, speed) {
  if (parts.length + lights.length === 0 || !(hold > 0) || !(speed > 0)) return null;
  // Time of one cycle of each animation at the asked speed.
  const periods = parts.map((animation) => animation.period / speed);
  const rampTime = periods.length > 0 ? Math.min(hold / 2, Math.max(...periods) / 2) : 0;
  // At full speed the clock covers its whole range in the hold time less one ramp.
  const peakRate = 1 / (hold - rampTime);
  /** @param {number} period */
  const cyclesOf = (period) => Math.max(1, Math.round((hold - rampTime) / period));
  const cycles = periods.map(cyclesOf);
  return {
    timing: { duration: hold, acceleration: rampTime > 0 ? peakRate / rampTime : 0, rampTime, peakRate },
    cycles,
    lightCycles: lights.map((animation) => cyclesOf(animation.period / speed)),
    repeat: cycles.length > 0 ? cycles.reduce(greatestCommonDivisor) : 1,
  };
}

/**
 * @param {number} a whole number
 * @param {number} b whole number
 * @returns {number}
 */
function greatestCommonDivisor(a, b) {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

/**
 * The slopes of each animation, from `slopesOf`.
 * @type {WeakMap<import('./svg.js').TransformAnimation, number[][]>}
 */
const slopeStore = new WeakMap();

/**
 * The slope of each number at each key of an animation, per cycle, from the monotone rule of
 * Fritsch and Butland: 0 where the number turns back or stops, and otherwise a weighted mean
 * of the slopes of the two lines to the neighbor keys. The keys repeat from one cycle to the
 * next, so the key before the first one is the last key of the cycle before.
 * @param {import('./svg.js').TransformAnimation} animation
 * @returns {number[][]} one list per key
 */
function slopesOf(animation) {
  const stored = slopeStore.get(animation);
  if (stored) return stored;
  const { times, values, delta } = animation;
  const keys = times.length;
  /** Time and value of key k, for k from -1 to `keys`. @param {number} k */
  const timeOf = (k) => (k < 0 ? times[keys - 1] - 1 : k >= keys ? times[k - keys] + 1 : times[k]);
  /** @param {number} k @param {number} i */
  const valueOf = (k, i) =>
    k < 0 ? values[keys - 1][i] - delta[i] : k >= keys ? values[k - keys][i] + delta[i] : values[k][i];
  const slopes = times.map((unused, k) => {
    const before = timeOf(k) - timeOf(k - 1);
    const after = timeOf(k + 1) - timeOf(k);
    return values[k].map((value, i) => {
      const left = (value - valueOf(k - 1, i)) / before;
      const right = (valueOf(k + 1, i) - value) / after;
      if (left * right <= 0) return 0;
      const leftWeight = 2 * after + before;
      const rightWeight = after + 2 * before;
      return (leftWeight + rightWeight) / (leftWeight / left + rightWeight / right);
    });
  });
  slopeStore.set(animation, slopes);
  return slopes;
}

/**
 * The numbers of an animated transform at a place in its cycles.
 * @param {import('./svg.js').TransformAnimation} animation
 * @param {number} phase cycles from the start of the animation; any number
 * @returns {number[]}
 */
export function animationValue(animation, phase) {
  const { times, values, delta } = animation;
  const keys = times.length;
  const whole = Math.floor(phase);
  const share = phase - whole;
  // The key at the start of the interval that holds the share.
  let k = keys - 1;
  while (k > 0 && times[k] > share) k--;
  const next = k + 1;
  const start = times[k];
  const length = (next < keys ? times[next] : 1) - start;
  const s = (share - start) / length;
  // Cubic Hermite curve on the interval.
  const s2 = s * s;
  const s3 = s2 * s;
  const fromStart = 2 * s3 - 3 * s2 + 1;
  const startSlope = s3 - 2 * s2 + s;
  const toEnd = 3 * s2 - 2 * s3;
  const endSlope = s3 - s2;
  const slopes = slopesOf(animation);
  return values[k].map((value, i) => {
    const end = next < keys ? values[next][i] : values[0][i] + delta[i];
    const slope = next < keys ? slopes[next][i] : slopes[0][i];
    return (
      fromStart * value +
      startSlope * length * slopes[k][i] +
      toEnd * end +
      endSlope * length * slope +
      whole * delta[i]
    );
  });
}

/**
 * The transform of each part at one value of the clock, from the frame of the part to unit space.
 * @param {HoldParts} parts
 * @param {number} progress value of the clock, 0 to 1
 * @returns {Float64Array} six numbers per part, as an SVG matrix [a, b, c, d, e, f]
 */
export function partTransforms(parts, progress) {
  const { animations, clock } = parts;
  const matrices = animations.map((animation, index) =>
    transformMatrix(animation.type, animationValue(animation, clock.cycles[index] * progress)),
  );
  const out = new Float64Array(parts.parts.length * 6);
  parts.parts.forEach(({ factors }, index) => {
    let a = 1;
    let b = 0;
    let c = 0;
    let d = 1;
    let e = 0;
    let f = 0;
    for (const factor of factors) {
      const [na, nb, nc, nd, ne, nf] = typeof factor === 'number' ? matrices[factor] : factor;
      // The product of the transform so far and the factor.
      const pa = a * na + c * nb;
      const pb = b * na + d * nb;
      const pc = a * nc + c * nd;
      const pd = b * nc + d * nd;
      e += a * ne + c * nf;
      f += b * ne + d * nf;
      a = pa;
      b = pb;
      c = pc;
      d = pd;
    }
    out.set([a, b, c, d, e, f], index * 6);
  });
  return out;
}

/**
 * Writes the positions of points in the axes of their formation at one value of the clock.
 * A point that does not move keeps its place at rest. A drawing stands in the XZ plane.
 * @template {Float32Array | Float64Array} T
 * @param {HoldParts} parts
 * @param {Float32Array} rest xyz per point at the start of the hold, about the formation center
 * @param {number} progress value of the clock, 0 to 1
 * @param {T} out xyz per point
 * @param {number} [first] index of the first point to write
 * @param {number} [end] index after the last point to write
 * @returns {T} `out`
 */
export function placeParts(parts, rest, progress, out, first = 0, end = parts.partOf.length) {
  const transforms = partTransforms(parts, progress);
  const { partOf, local, size } = parts;
  for (let i = first; i < end; i++) {
    const part = partOf[i];
    const o = i * 3;
    if (part < 0) {
      out[o] = rest[o];
      out[o + 1] = rest[o + 1];
      out[o + 2] = rest[o + 2];
      continue;
    }
    const m = part * 6;
    const x = local[i * 2];
    const y = local[i * 2 + 1];
    out[o] = (transforms[m] * x + transforms[m + 2] * y + transforms[m + 4]) * size;
    out[o + 1] = 0;
    out[o + 2] = (transforms[m + 1] * x + transforms[m + 3] * y + transforms[m + 5]) * size;
  }
  return out;
}

/**
 * The value of the clock of the parts at a time in the hold.
 * @param {HoldParts} parts
 * @param {number} time seconds from the start of the hold
 * @returns {number} 0 to 1
 */
export function partProgress(parts, time) {
  return progressAt(parts.clock.timing, time);
}

/**
 * Takes the parts of some points, for example the targets of a formation in the order of the drones.
 * @param {HoldParts} parts
 * @param {ArrayLike<number>} indices index of the point to take, per output position
 * @returns {HoldParts}
 */
export function gatherParts(parts, indices) {
  const partOf = new Int32Array(indices.length);
  const local = new Float64Array(indices.length * 2);
  for (let i = 0; i < indices.length; i++) {
    const index = indices[i];
    partOf[i] = parts.partOf[index];
    local[i * 2] = parts.local[index * 2];
    local[i * 2 + 1] = parts.local[index * 2 + 1];
  }
  return { ...parts, partOf, local };
}

/**
 * Times in the hold at which a check looks at the parts. Each cycle of each animation gets at
 * least `perCycle` looks. The times also include the ends of the ramps of the clock, where
 * the parts are fastest, and times just inside the ramps and on both sides of each key, where
 * the acceleration of a part is largest.
 * @param {AnimationClock} clock
 * @param {import('./svg.js').TransformAnimation[]} animations
 * @param {number} perCycle
 * @param {number} limit largest number of evenly spaced looks
 * @param {number} margin time between a key and the looks on its two sides, seconds
 * @returns {number[]} seconds from the start of the hold, not in order
 */
export function partTimes(clock, animations, perCycle, limit, margin) {
  const { timing, cycles } = clock;
  const hold = timing.duration;
  const intervals = Math.min(limit, Math.max(1, Math.max(...cycles) * perCycle));
  const times = Array.from({ length: intervals + 1 }, (unused, k) => (k / intervals) * hold);
  const ramp = timing.rampTime;
  const inside = Math.max(0, ramp - margin);
  times.push(ramp, hold - ramp, inside, hold - inside);
  // A key of an animation with one key is only the start of a cycle. Its motion has no
  // change of acceleration there.
  const keys = animations.reduce(
    (sum, animation, index) => sum + (animation.times.length > 1 ? cycles[index] * animation.times.length : 0),
    0,
  );
  if (keys > limit) return times;
  animations.forEach((animation, index) => {
    if (animation.times.length <= 1) return;
    for (let cycle = 0; cycle < cycles[index]; cycle++) {
      for (const share of animation.times) {
        const time = timeOfProgress(timing, (cycle + share) / cycles[index]);
        times.push(Math.max(0, time - margin), Math.min(hold, time + margin));
      }
    }
  });
  return times;
}

/**
 * The value of a light animation at a place in its cycles: a color or an opacity.
 * @param {import('./svg.js').LightAnimation} animation
 * @param {number} phase cycles from the start of the animation; any number
 * @returns {number[]}
 */
export function lightValue(animation, phase) {
  const { times, values, discrete } = animation;
  const share = phase - Math.floor(phase);
  // The key at the start of the interval that holds the share.
  let k = times.length - 1;
  while (k > 0 && times[k] > share) k--;
  if (discrete || k === times.length - 1) return values[k];
  const s = (share - times[k]) / (times[k + 1] - times[k]);
  return values[k].map((value, i) => value + s * (values[k + 1][i] - value));
}

/**
 * The color and the brightness of each animated light at one value of the clock. The color
 * is at full strength: its strongest channel is 1. The brightness is the strength of the
 * color against the strongest key of its animation, times each opacity against the largest
 * opacity of its animation. So the brightest key of each animation is full brightness, as
 * with the colors of a drawing that does not change.
 * @param {HoldLights} lights
 * @param {number} progress value of the clock, 0 to 1
 * @param {Float32Array} [out]
 * @returns {Float32Array} red, green, blue, and brightness per light; red is -1 when the color
 *   does not change, or when it is black at this moment
 */
export function lightLevels(lights, progress, out = new Float32Array(lights.lights.length * 4)) {
  const { animations, clock } = lights;
  const values = animations.map((animation, index) => lightValue(animation, clock.lightCycles[index] * progress));
  lights.lights.forEach(({ color, opacities }, index) => {
    let level = 1;
    let red = -1;
    let green = 0;
    let blue = 0;
    if (color >= 0) {
      const [r, g, b] = values[color];
      const strongest = Math.max(r, g, b);
      level = strongest / animations[color].peak;
      if (strongest > 0) {
        red = r / strongest;
        green = g / strongest;
        blue = b / strongest;
      }
    }
    for (const opacity of opacities) level *= values[opacity][0] / animations[opacity].peak;
    const o = index * 4;
    out[o] = red;
    out[o + 1] = green;
    out[o + 2] = blue;
    out[o + 3] = level;
  });
  return out;
}

/**
 * Takes the lights of some points, for example the targets of a formation in the order of the drones.
 * @param {HoldLights} lights
 * @param {ArrayLike<number>} indices index of the point to take, per output position
 * @returns {HoldLights}
 */
export function gatherLights(lights, indices) {
  const lightOf = new Int32Array(indices.length);
  for (let i = 0; i < indices.length; i++) lightOf[i] = lights.lightOf[indices[i]];
  return { ...lights, lightOf };
}
