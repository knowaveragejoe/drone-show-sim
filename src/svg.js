// SVG import. Reads the outlines of the shapes in an SVG drawing and makes a candidate cloud
// on them. The drawing stands upright and faces the audience, like the built-in flat shapes.
//
// The reader is plain JavaScript with no DOM, so Node can test it. It reads these elements:
// path, rect, circle, ellipse, line, polyline, and polygon, with the transforms of their
// groups. It skips the contents of elements that the browser does not draw directly, such
// as defs and clipPath, and elements with display none. It does not read text or use.
//
// Each outline also gets a color: its stroke color, or its fill color when it has no stroke.
// The reader takes stroke, fill, and color from attributes, from the style attribute, and
// from the groups around the element. It does not read CSS classes or gradients.
//
// The reader also reads the animations of the drawing. The outlines under an element with an
// animated transform (animateTransform) are a moving part. An animate element of a color
// (stroke, fill, or color) or of an opacity (opacity, stroke-opacity, or fill-opacity) gives
// the outlines under it an animated light. The drawing stands as it is at the start of its
// animations, and `animation.js` runs them in the hold of the formation.

import { createRng } from './rng.js';
import { CLOUD_SIZE } from './shapes.js';

// A curve becomes this many straight segments.
const CURVE_PARTS = 24;
// An arc becomes straight segments that each cover at most this angle, radians.
const ARC_STEP = Math.PI / 48;

// The browser does not draw the contents of these elements where they stand.
const UNDRAWN = new Set([
  'defs',
  'clipPath',
  'mask',
  'symbol',
  'marker',
  'pattern',
  'linearGradient',
  'radialGradient',
  'filter',
  'style',
  'script',
  'title',
  'desc',
  'metadata',
]);

// A comment, a CDATA block, a declaration, or a tag with its name, attributes, and end.
const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[?!][^>]*>|<(\/?)([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ATTRIBUTE = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const TRANSFORM = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;

// The basic CSS color names. Other names count as no color.
/** @type {Record<string, number>} */
const NAMED_COLORS = {
  black: 0x000000,
  silver: 0xc0c0c0,
  gray: 0x808080,
  grey: 0x808080,
  white: 0xffffff,
  maroon: 0x800000,
  red: 0xff0000,
  purple: 0x800080,
  fuchsia: 0xff00ff,
  magenta: 0xff00ff,
  green: 0x008000,
  lime: 0x00ff00,
  olive: 0x808000,
  yellow: 0xffff00,
  navy: 0x000080,
  blue: 0x0000ff,
  teal: 0x008080,
  aqua: 0x00ffff,
  cyan: 0x00ffff,
  orange: 0xffa500,
};

// The properties that give an outline its color. A child element inherits them.
const PAINT = ['stroke', 'fill', 'color'];

// The properties that an animate element can change in a light: each color property, and
// the opacities. A child inherits each of them but opacity: an opacity multiplies the
// opacities of the groups around it.
const LIGHT_PROPERTIES = new Set([...PAINT, 'opacity', 'stroke-opacity', 'fill-opacity']);

/**
 * A 2D affine transform as SVG writes it: x' = a x + c y + e, y' = b x + d y + f.
 * @typedef {number[]} Matrix [a, b, c, d, e, f]
 */

/**
 * One outline of a drawing.
 * @typedef {object} Outline
 * @property {number[]} points x and y of each point in turn, in drawing units, y down, as the
 *   drawing is at the start of its animations
 * @property {number[] | null} color red, green, blue, each 0 to 1; null when the outline has no color
 * @property {number} part index of the moving part that holds the outline; -1 when the outline does not move
 * @property {number[]} local the points in the frame of the part; `points` when the outline does not move
 * @property {number} light index of the animated light of the outline; -1 when its light does not change
 */

/**
 * An animation of a light, from an animate element: of a color (stroke, fill, or color) or
 * of an opacity (opacity, stroke-opacity, or fill-opacity). One cycle goes through the keys,
 * and the next cycle starts again at the first key, as in a browser.
 * @typedef {object} LightAnimation
 * @property {'color' | 'opacity'} kind
 * @property {number[]} times key times, as a share of the cycle: from 0, increasing, at most 1
 * @property {number[][]} values red, green, and blue at each key, each 0 to 1, for a color; the
 *   opacity, 0 to 1, for an opacity. A color of none is black: no light.
 * @property {boolean} discrete true when each key keeps its value until the next key; false
 *   when the value moves in a straight line from one key to the next
 * @property {number} peak the largest number of any key: the strongest channel of a color, or
 *   the largest opacity. The light is at full brightness there.
 * @property {number} period time of one cycle in the drawing, seconds
 */

/**
 * The animated light of some outlines: the animation of their color, if any, and the
 * animations of the opacities that multiply their brightness.
 * @typedef {object} DrawingLight
 * @property {number} color index of the color animation in `Drawing.lightAnimations`; -1 when
 *   the color does not change
 * @property {number[]} opacities indices of the opacity animations in `Drawing.lightAnimations`
 */

/**
 * The kinds of transform that an animateTransform element can animate, with the count of
 * numbers in each value: translate tx ty, scale sx sy, rotate angle cx cy, and skewX or skewY angle.
 */
const ANIMATED_KINDS = { translate: 2, scale: 2, rotate: 3, skewX: 1, skewY: 1 };

/**
 * An animation of the transform of an element, from an animateTransform element.
 * The reader makes each animation a loop: one cycle ends where the next one starts, so a part
 * can repeat it with no jump.
 * - When the last value gives the same transform as the first one, such as a turn from 0° to
 *   360°, one cycle is the animation as it is.
 * - Otherwise, one cycle goes through the values and back, in two times the duration.
 * @typedef {object} TransformAnimation
 * @property {keyof typeof ANIMATED_KINDS} type
 * @property {number[]} times key times of one cycle, as a share of the cycle: from 0, increasing, below 1
 * @property {number[][]} values the numbers of the transform at each key
 * @property {number[]} delta the change of the numbers from the start of one cycle to the start
 *   of the next one: 360 in the angle of a full turn, else 0
 * @property {number} period time of one cycle in the drawing, seconds
 */

/**
 * A moving part of a drawing: the outlines under one element with an animated transform.
 * Its transform at a time is the product of its factors, from left to right. A factor is a
 * fixed transform, or the index of an animation in `Drawing.animations`.
 * @typedef {object} DrawingPart
 * @property {(Matrix | number)[]} factors
 */

/**
 * The outlines of a drawing, its moving parts, and its animated lights.
 * @typedef {object} Drawing
 * @property {Outline[]} outlines
 * @property {DrawingPart[]} parts
 * @property {TransformAnimation[]} animations the animations that move the parts
 * @property {DrawingLight[]} lights
 * @property {LightAnimation[]} lightAnimations the animations that change the lights
 */

/**
 * An element of the drawing as the reader sees it.
 * @typedef {object} Entry
 * @property {string} name
 * @property {Entry | null} parent
 * @property {Matrix} transform the transform of the element itself
 * @property {Animated[]} animations the animations of its transform, in document order
 * @property {LightAnimated[]} lights the animations of its light properties, in document order
 * @property {boolean} undrawn true when the browser does not draw the element where it stands
 * @property {Record<string, string>} paint the paint properties that the element sets itself
 */

/**
 * One animate element of a light property.
 * @typedef {object} LightAnimated
 * @property {string} property the property that it changes, such as fill
 * @property {LightAnimation | null} animation null for a value that does not change
 * @property {string} value the value at the start of the animation, as the file writes it
 */

/**
 * One animateTransform element.
 * @typedef {object} Animated
 * @property {TransformAnimation | null} animation null for a transform that does not change
 * @property {Matrix} value the transform at the start of the animation
 * @property {boolean} additive true when the animation adds to the transform of the element;
 *   false when it replaces it
 */

/** @type {Matrix} */
const IDENTITY = [1, 0, 0, 1, 0, 0];

/**
 * Reads the outlines of an SVG drawing, with their colors.
 * @param {string} text contents of the SVG file
 * @returns {Outline[]}
 */
export function parseSvg(text) {
  return readSvg(text).outlines;
}

/**
 * Reads the outlines of an SVG drawing, with their colors, and its moving parts.
 * @param {string} text contents of the SVG file
 * @returns {Drawing}
 */
export function readSvg(text) {
  if (!/<([\w.-]+:)?svg[\s/>]/.test(text)) throw new Error('The file is not an SVG drawing.');

  /** @type {Entry} */
  const root = { name: '', parent: null, transform: IDENTITY, animations: [], lights: [], undrawn: false, paint: {} };
  /** Open elements, from the root to the current one. */
  const stack = [root];
  /**
   * Each outline in the units of its own element.
   * @type {{points: number[], entry: Entry}[]}
   */
  const shapes = [];
  /** Elements by id. The first element with an id wins, as in a browser. @type {Map<string, Entry>} */
  const ids = new Map();
  /**
   * Each animation in document order, with the element that it changes, or the id of that element.
   * @type {{target: Entry | string, animated: Animated | LightAnimated}[]}
   */
  const animations = [];

  for (const match of text.matchAll(TAG)) {
    const [whole, closing, fullName, attributeText = ''] = match;
    // A comment, a CDATA block, or a declaration.
    if (fullName === undefined) continue;
    const name = /** @type {string} */ (fullName.split(':').pop());

    if (closing) {
      // Close up to the element with this name. This also repairs a missing end tag.
      const index = stack.findLastIndex((entry) => entry.name === name);
      if (index > 0) stack.length = index;
      continue;
    }

    const selfClosing = whole.endsWith('/>');
    const attributes = readAttributes(selfClosing ? attributeText.slice(0, -1) : attributeText);
    const parent = stack[stack.length - 1];
    if (name === 'animateTransform' || name === 'animate' || name === 'animateColor') {
      // The animation changes the element that its href names, or else the element that holds it.
      const animated = name === 'animateTransform' ? readAnimation(attributes) : readLightAnimation(attributes);
      const href = (attributes.href ?? attributes['xlink:href'])?.trim();
      if (animated && href !== undefined) {
        if (href.startsWith('#')) animations.push({ target: href.slice(1), animated });
      } else if (animated && parent !== root) {
        animations.push({ target: parent, animated });
      }
    }
    const style = readStyle(attributes.style ?? '');
    const hidden = attributes.display === 'none' || style.display === 'none';
    /** @type {Record<string, string>} */
    const paint = {};
    for (const property of LIGHT_PROPERTIES) {
      // The style attribute wins over a presentation attribute.
      const value = style[property] ?? attributes[property]?.trim();
      if (value !== undefined && value !== 'inherit') paint[property] = value;
    }
    /** @type {Entry} */
    const entry = {
      name,
      parent,
      transform: parseTransform(attributes.transform ?? ''),
      animations: [],
      lights: [],
      undrawn: parent.undrawn || hidden || UNDRAWN.has(name),
      paint,
    };
    const id = attributes.id?.trim();
    if (id && !ids.has(id)) ids.set(id, entry);

    if (!entry.undrawn) {
      for (const points of shapeOutlines(name, attributes)) {
        if (points.length >= 4) shapes.push({ points, entry });
      }
    }
    if (!selfClosing) stack.push(entry);
  }
  // An href can name an element that comes later in the file, so the animations go to their
  // elements when the whole file is read. They keep their document order.
  for (const { target, animated } of animations) {
    const entry = typeof target === 'string' ? ids.get(target) : target;
    if (!entry) continue;
    if ('property' in animated) entry.lights.push(animated);
    else entry.animations.push(animated);
  }
  const { outlines, parts, animations: moves } = placeShapes(shapes);
  const { colors, lightOf, lights, lightAnimations } = paintOutlines(shapes.map(({ entry }) => entry));
  return {
    outlines: outlines.map((outline, index) => ({ ...outline, color: colors[index], light: lightOf[index] })),
    parts,
    animations: moves,
    lights,
    lightAnimations,
  };
}

/**
 * Places the outlines of the drawing as it is at the start of its animations, and finds its
 * moving parts. The animations of an element come after its outlines in the file, so the
 * reader places the outlines when it has read the whole file.
 * @param {{points: number[], entry: Entry}[]} shapes
 * @returns {{outlines: {points: number[], part: number, local: number[]}[], parts: DrawingPart[], animations: TransformAnimation[]}}
 */
function placeShapes(shapes) {
  /** @type {TransformAnimation[]} */
  const animations = [];
  /** @type {Map<TransformAnimation, number>} */
  const animationIndex = new Map();
  /** @type {DrawingPart[]} */
  const parts = [];
  /** The part of each element with an animated transform. @type {Map<Entry, {index: number, start: Matrix}>} */
  const partOfEntry = new Map();

  /** @type {Map<Entry, (Matrix | TransformAnimation)[]>} */
  const levels = new Map();
  /**
   * The transform of one element as factors: fixed transforms and animations.
   * @param {Entry} entry
   * @returns {(Matrix | TransformAnimation)[]}
   */
  const levelFactors = (entry) => {
    let factors = levels.get(entry);
    if (factors) return factors;
    factors = [entry.transform];
    for (const { animation, value, additive } of entry.animations) {
      const factor = animation ?? value;
      // An animation that replaces the transform also replaces the animations before it.
      factors = additive ? [...factors, factor] : [factor];
    }
    levels.set(entry, factors);
    return factors;
  };
  /** @param {Entry} entry */
  const moves = (entry) => levelFactors(entry).some((factor) => !Array.isArray(factor));
  /**
   * The transform of an element that does not move.
   * @param {Entry} entry
   * @returns {Matrix}
   */
  const fixedTransform = (entry) =>
    /** @type {Matrix[]} */ (levelFactors(entry)).reduce((product, factor) => multiply(product, factor), IDENTITY);

  /**
   * The part of an element with an animated transform: the factors of its transform from the
   * root down to the element, and the transform at the start of the animations.
   * @param {Entry} entry
   */
  const partOf = (entry) => {
    let part = partOfEntry.get(entry);
    if (part) return part;
    /** @type {Entry[]} */
    const chain = [];
    for (let at = /** @type {Entry | null} */ (entry); at; at = at.parent) chain.unshift(at);
    /** @type {(Matrix | number)[]} */
    const factors = [];
    let start = IDENTITY;
    for (const level of chain) {
      for (const factor of levelFactors(level)) {
        if (Array.isArray(factor)) {
          start = multiply(start, factor);
          const last = factors[factors.length - 1];
          if (Array.isArray(last)) factors[factors.length - 1] = multiply(last, factor);
          else factors.push(factor);
        } else {
          start = multiply(start, transformMatrix(factor.type, factor.values[0]));
          if (!animationIndex.has(factor)) {
            animationIndex.set(factor, animations.length);
            animations.push(factor);
          }
          factors.push(/** @type {number} */ (animationIndex.get(factor)));
        }
      }
    }
    part = { index: parts.length, start };
    parts.push({ factors });
    partOfEntry.set(entry, part);
    return part;
  };

  const outlines = shapes.map(({ points, entry }) => {
    // The fixed transforms between the outline and the nearest element above it that moves.
    let below = IDENTITY;
    let at = /** @type {Entry | null} */ (entry);
    while (at && !moves(at)) {
      below = multiply(fixedTransform(at), below);
      at = at.parent;
    }
    if (!at) {
      const placed = applyMatrix(below, points);
      return { points: placed, part: -1, local: placed };
    }
    const part = partOf(at);
    const local = applyMatrix(below, points);
    return { points: applyMatrix(part.start, local), part: part.index, local };
  });
  return { outlines, parts, animations };
}

/**
 * Reads an animateTransform element. The reader loops every animation, so it does not read
 * begin, repeatCount, or fill. It moves the parts smoothly, so it does not read calcMode or
 * keySplines either.
 * @param {Record<string, string>} attributes
 * @returns {Animated | null} null when the element does not animate the transform attribute in
 *   a way that the reader knows
 */
function readAnimation(attributes) {
  if ((attributes.attributeName ?? '').trim() !== 'transform') return null;
  const type = /** @type {keyof typeof ANIMATED_KINDS} */ ((attributes.type ?? 'translate').trim());
  if (!Object.hasOwn(ANIMATED_KINDS, type)) return null;
  /** @param {string} text */
  const valueOf = (text) => animatedValue(type, text);
  const { from, to, by } = attributes;
  let additive = attributes.additive?.trim() === 'sum';
  /** @type {(number[] | null)[]} */
  let values = [];
  if (attributes.values !== undefined) {
    values = attributes.values
      .split(';')
      .map((value) => value.trim())
      .filter((value) => value !== '')
      .map(valueOf);
  } else if (from !== undefined && to !== undefined) {
    values = [valueOf(from), valueOf(to)];
  } else if (from !== undefined && by !== undefined) {
    const start = valueOf(from);
    const change = valueOf(by);
    values = [start, start && change && start.map((value, i) => value + change[i])];
  } else if (by !== undefined) {
    // An animation with only a change starts at no change and adds to the transform.
    const change = valueOf(by);
    if (change) {
      const start = type === 'rotate' ? [0, change[1], change[2]] : type === 'scale' ? [1, 1] : change.map(() => 0);
      values = [start, type === 'rotate' ? change : start.map((value, i) => value + change[i])];
    }
    additive = attributes.additive?.trim() !== 'replace';
  }
  if (values.length === 0 || values.some((value) => value === null)) return null;
  const keys = /** @type {number[][]} */ (values);
  const first = keys[0];
  const last = keys[keys.length - 1];
  const value = transformMatrix(type, first);
  const period = readClock(attributes.dur ?? '');
  const changes = keys.some((key) => key.some((number, i) => number !== first[i]));
  // An animation with no duration shows its first value and stays there.
  if (!(period > 0 && period < Infinity) || !changes) return { animation: null, value, additive };

  // Key times must start at 0, end at 1, and grow. Without them, the keys are evenly spaced.
  const asked = readKeyTimes(attributes.keyTimes, keys.length, true);
  const keyTimes = asked ?? keys.map((unused, i) => i / (keys.length - 1));

  /** @type {TransformAnimation} */
  let animation;
  if (sameMatrix(value, transformMatrix(type, last))) {
    // The last key is the first key of the next cycle.
    animation = {
      type,
      times: keyTimes.slice(0, -1),
      values: keys.slice(0, -1),
      delta: last.map((number, i) => number - first[i]),
      period,
    };
  } else {
    // Through the keys at two times the speed, and back.
    animation = {
      type,
      times: [...keyTimes.map((time) => time / 2), ...keyTimes.slice(1, -1).reverse().map((time) => 1 - time / 2)],
      values: [...keys, ...keys.slice(1, -1).reverse()],
      delta: first.map(() => 0),
      period: 2 * period,
    };
  }
  return { animation, value, additive };
}

/**
 * Reads one value of an animated transform: its numbers, with the defaults of the transform
 * function for the numbers that it leaves out.
 * @param {keyof typeof ANIMATED_KINDS} type
 * @param {string} text
 * @returns {number[] | null} null when the value has no numbers
 */
function animatedValue(type, text) {
  const numbers = (text.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
  if (numbers.length === 0) return null;
  const [a, b, c] = numbers;
  if (type === 'translate') return [a, b ?? 0];
  if (type === 'scale') return [a, b ?? a];
  if (type === 'rotate') return [a, b ?? 0, c ?? 0];
  return [a];
}

/**
 * Reads a SMIL clock value: a number with a unit (h, min, s, or ms; seconds when it has no
 * unit), or a clock such as 0:02 or 00:00:02.5.
 * @param {string} text
 * @returns {number} seconds; NaN when the text is not a clock value
 */
export function readClock(text) {
  const value = text.trim();
  const counted = /^(\d+(?:\.\d*)?|\.\d+)\s*(h|min|s|ms)?$/.exec(value);
  if (counted) {
    const unit = counted[2] ?? 's';
    const seconds = unit === 'h' ? 3600 : unit === 'min' ? 60 : unit === 'ms' ? 0.001 : 1;
    return Number(counted[1]) * seconds;
  }
  const clock = /^(?:(\d+):)?([0-5]?\d):([0-5]\d(?:\.\d+)?)$/.exec(value);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  return NaN;
}

/**
 * @param {Matrix} m
 * @param {Matrix} n
 * @returns {boolean} true when the two transforms are the same, apart from rounding
 */
function sameMatrix(m, n) {
  return m.every((value, i) => Math.abs(value - n[i]) <= 1e-9 * (1 + Math.abs(value) + Math.abs(n[i])));
}

/**
 * Reads the keyTimes of an animation.
 * @param {string | undefined} text
 * @param {number} count the number of values
 * @param {boolean} toEnd true when the last time must be 1
 * @returns {number[] | null} null when the text does not give one time per value from 0,
 *   growing, up to 1
 */
function readKeyTimes(text, count, toEnd) {
  const times = (text ?? '')
    .split(';')
    .map((time) => time.trim())
    .filter((time) => time !== '')
    .map(Number);
  const last = times[times.length - 1];
  const valid =
    times.length === count &&
    times[0] === 0 &&
    times.every((time, i) => i === 0 || time > times[i - 1]) &&
    (toEnd ? last === 1 : last <= 1);
  return valid ? times : null;
}

/**
 * Reads an animate element of a light property. The reader loops every animation, so it does
 * not read begin, repeatCount, or fill. It reads values, or from and to, with keyTimes and
 * dur. With calcMode discrete, each value holds until the next key; otherwise the values move
 * in straight lines, so the reader does not read keySplines.
 * @param {Record<string, string>} attributes
 * @returns {LightAnimated | null} null when the element does not animate a light property in a
 *   way that the reader knows
 */
function readLightAnimation(attributes) {
  const property = (attributes.attributeName ?? '').trim();
  if (!LIGHT_PROPERTIES.has(property)) return null;
  const kind = PAINT.includes(property) ? 'color' : 'opacity';
  /** @type {string[]} */
  let texts = [];
  if (attributes.values !== undefined) {
    texts = attributes.values
      .split(';')
      .map((value) => value.trim())
      .filter((value) => value !== '');
  } else if (attributes.from !== undefined && attributes.to !== undefined) {
    texts = [attributes.from.trim(), attributes.to.trim()];
  }
  const keys = texts.map(kind === 'color' ? lightColor : opacityValue);
  if (keys.length === 0 || keys.some((key) => key === null)) return null;
  const values = /** @type {number[][]} */ (keys);
  const period = readClock(attributes.dur ?? '');
  const changes = values.some((key) => key.some((number, i) => number !== values[0][i]));
  // An animation with no duration shows its first value and stays there.
  if (!(period > 0 && period < Infinity) || !changes) return { property, animation: null, value: texts[0] };

  const discrete = (attributes.calcMode ?? '').trim() === 'discrete';
  const count = values.length;
  // Without key times, the keys are evenly spaced: n steps of a discrete animation fill the
  // cycle, and the n values of a straight-line animation reach from its start to its end.
  const times =
    readKeyTimes(attributes.keyTimes, count, !discrete) ??
    values.map((unused, i) => (discrete ? i / count : i / (count - 1)));
  const peak = Math.max(...values.flat());
  return { property, animation: { kind, times, values, discrete, peak, period }, value: texts[0] };
}

/**
 * Reads one color of a light animation. A color of none or transparent is black: no light.
 * @param {string} text
 * @returns {number[] | null}
 */
function lightColor(text) {
  const value = text.toLowerCase();
  if (value === 'none' || value === 'transparent') return [0, 0, 0];
  return parseColor(value);
}

/**
 * Reads one opacity of a light animation: a number, or a percentage.
 * @param {string} text
 * @returns {number[] | null} the opacity, 0 to 1; null when the text is not a number
 */
function opacityValue(text) {
  const number = parseFloat(text);
  if (!Number.isFinite(number)) return null;
  const share = text.endsWith('%') ? number / 100 : number;
  return [Math.min(1, Math.max(0, share))];
}

/**
 * Finds the color of each outline and its animated light. A color property comes from the
 * element of the outline, or from the nearest group around it that sets it or animates it, as
 * a child inherits it in a browser. The outline takes its color from its stroke when the stroke
 * has a color or an animation, and else from its fill. Each opacity multiplies the opacities
 * of the groups around it, and the stroke-opacity or the fill-opacity of the paint that gives
 * the color comes last.
 *
 * An animated color starts the outline at its first key, or at its first key with any light.
 * @param {Entry[]} entries the element of each outline
 * @returns {{colors: (number[] | null)[], lightOf: number[], lights: DrawingLight[], lightAnimations: LightAnimation[]}}
 *   the color of each outline at the start of its animations, the index of its animated light
 *   (-1 for none), each animated light, and the animations of the lights
 */
function paintOutlines(entries) {
  /** @type {LightAnimation[]} */
  const lightAnimations = [];
  /** @type {Map<LightAnimation, number>} */
  const animationIndex = new Map();
  /** @param {LightAnimation} animation */
  const indexOf = (animation) => {
    let index = animationIndex.get(animation);
    if (index === undefined) {
      index = lightAnimations.length;
      lightAnimations.push(animation);
      animationIndex.set(animation, index);
    }
    return index;
  };
  /** @type {DrawingLight[]} */
  const lights = [];
  /** Each light by its animations, so that outlines with the same animations share one light. @type {Map<string, number>} */
  const lightIndex = new Map();

  /**
   * The value of a property that an element sets itself: its last animation, or else its value.
   * @param {Entry} entry
   * @param {string} property
   * @returns {{animation: LightAnimation} | {value: string} | null}
   */
  const ownSource = (entry, property) => {
    for (let k = entry.lights.length - 1; k >= 0; k--) {
      const { property: name, animation, value } = entry.lights[k];
      if (name === property) return animation ? { animation } : { value };
    }
    const value = entry.paint[property];
    return value === undefined ? null : { value };
  };
  /**
   * The value of a property that an element inherits.
   * @param {Entry} entry
   * @param {string} property
   */
  const sourceOf = (entry, property) => {
    for (let at = /** @type {Entry | null} */ (entry); at; at = at.parent) {
      const source = ownSource(at, property);
      if (source) return source;
    }
    return null;
  };
  /**
   * The color of a paint: an animation, a color, or null for no color.
   * @param {Entry} entry
   * @param {string} property stroke or fill
   * @returns {{animation: LightAnimation} | {color: number[]} | null}
   */
  const paintSource = (entry, property) => {
    let source = sourceOf(entry, property);
    if (source && 'value' in source && source.value.trim().toLowerCase() === 'currentcolor') {
      source = sourceOf(entry, 'color');
    }
    if (!source || 'animation' in source) return source;
    const color = parseColor(source.value);
    return color && { color };
  };

  /** @type {(number[] | null)[]} */
  const colors = [];
  /** @type {number[]} */
  const lightOf = [];
  for (const entry of entries) {
    const stroke = paintSource(entry, 'stroke');
    const source = stroke ?? paintSource(entry, 'fill');
    let color = null;
    let colorAnimation = -1;
    if (source && 'color' in source) {
      color = source.color;
    } else if (source) {
      colorAnimation = indexOf(source.animation);
      const { values } = source.animation;
      color = values.find((value) => Math.max(...value) > 0) ?? values[0];
    }
    colors.push(color);

    /** @type {number[]} */
    const opacities = [];
    for (let at = /** @type {Entry | null} */ (entry); at; at = at.parent) {
      const own = ownSource(at, 'opacity');
      if (own && 'animation' in own) opacities.push(indexOf(own.animation));
    }
    const paintOpacity = sourceOf(entry, stroke ? 'stroke-opacity' : 'fill-opacity');
    if (paintOpacity && 'animation' in paintOpacity) opacities.push(indexOf(paintOpacity.animation));

    if (colorAnimation < 0 && opacities.length === 0) {
      lightOf.push(-1);
      continue;
    }
    const key = `${colorAnimation}|${opacities.join(',')}`;
    let light = lightIndex.get(key);
    if (light === undefined) {
      light = lights.length;
      lights.push({ color: colorAnimation, opacities });
      lightIndex.set(key, light);
    }
    lightOf.push(light);
  }
  return { colors, lightOf, lights, lightAnimations };
}

/**
 * Reads a CSS color: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb(…)`, `rgba(…)`, or a basic
 * color name. The alpha part is ignored.
 * @param {string} text
 * @returns {number[] | null} red, green, blue, each 0 to 1; null when the text is not such a color
 */
export function parseColor(text) {
  const value = text.trim().toLowerCase();
  if (Object.hasOwn(NAMED_COLORS, value)) {
    const rgb = NAMED_COLORS[value];
    return [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255];
  }
  const hex = /^#([0-9a-f]{3,8})$/.exec(value)?.[1];
  if (hex !== undefined) {
    if (hex.length === 3 || hex.length === 4) {
      return [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16) / 255);
    }
    if (hex.length === 6 || hex.length === 8) {
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    }
    return null;
  }
  const functional = /^rgba?\(([^)]*)\)$/.exec(value)?.[1];
  if (functional !== undefined) {
    // Commas or spaces between the channels, and an optional alpha after a comma or a slash.
    const channels = functional.split(/[\s,/]+/).filter(Boolean).slice(0, 3);
    if (channels.length < 3) return null;
    const rgb = channels.map((channel) => {
      const number = parseFloat(channel);
      const share = channel.endsWith('%') ? number / 100 : number / 255;
      return Math.min(1, Math.max(0, share));
    });
    return rgb.every(Number.isFinite) ? rgb : null;
  }
  return null;
}

/**
 * The candidate cloud of an SVG drawing, with the color of each point.
 * @typedef {object} SvgCloud
 * @property {Float32Array} points xyz per point, `CLOUD_SIZE` points
 * @property {Float32Array | null} colors red, green, blue per point, each 0 to 1; -1 in each
 *   channel for a point on an outline with no color; null when no outline has a color
 * @property {SvgParts | null} parts the moving parts of the drawing; null when it has none
 * @property {SvgLights | null} lights the animated lights of the drawing; null when it has none
 */

/**
 * The animated lights of a drawing, for the points of its candidate cloud.
 * @typedef {object} SvgLights
 * @property {LightAnimation[]} animations
 * @property {DrawingLight[]} lights
 * @property {Int32Array} lightOf the light of each point; -1 for a point whose light does not change
 */

/**
 * The moving parts of a drawing, for the points of its candidate cloud.
 * @typedef {object} SvgParts
 * @property {TransformAnimation[]} animations
 * @property {DrawingPart[]} parts the transform of each part, from the frame of the part to
 *   unit space: x across, and up as the second number
 * @property {Int32Array} partOf the part of each point; -1 for a point that does not move
 * @property {Float64Array} local x and y of each point in the frame of its part; 0 for a point that does not move
 */

/**
 * Makes the candidate cloud of an SVG drawing: random points on its outlines, in unit space.
 * The drawing stands in the XZ plane and faces the audience. Its top is up.
 * Each point gets the color of its outline. The cloud is the drawing at the start of its
 * animations, and each point on a moving part also gets its place in the frame of the part.
 *
 * The points are in order along the outlines, one outline after the other. The outlines are
 * cut into `CLOUD_SIZE` slices of equal length, and each slice gets one point at a random
 * place in it, like the curves of the built-in shapes.
 * @param {string} text contents of the SVG file
 * @param {number} seed
 * @returns {SvgCloud}
 */
export function svgCloud(text, seed) {
  const { outlines, parts, animations, lights, lightAnimations } = readSvg(text);

  // Every segment, with a running total of the lengths, to pick a point with a chance in
  // proportion to the length.
  /** @type {number[]} */
  const segments = [];
  /** The same segments in the frames of their parts. @type {number[]} */
  const localSegments = [];
  /** @type {number[]} */
  const lengthUpTo = [];
  /** Outline of each segment. @type {number[]} */
  const outlineOf = [];
  let total = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [index, { points: outline, local }] of outlines.entries()) {
    for (let i = 0; i < outline.length; i += 2) {
      minX = Math.min(minX, outline[i]);
      maxX = Math.max(maxX, outline[i]);
      minY = Math.min(minY, outline[i + 1]);
      maxY = Math.max(maxY, outline[i + 1]);
      if (i === 0) continue;
      const length = Math.hypot(outline[i] - outline[i - 2], outline[i + 1] - outline[i - 1]);
      if (length === 0) continue;
      segments.push(outline[i - 2], outline[i - 1], outline[i], outline[i + 1]);
      localSegments.push(local[i - 2], local[i - 1], local[i], local[i + 1]);
      outlineOf.push(index);
      total += length;
      lengthUpTo.push(total);
    }
  }
  if (!(total > 0)) throw new Error('The SVG drawing has no outlines that the simulator can read.');

  const extent = Math.max(maxX - minX, maxY - minY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const random = createRng(seed);
  const cloud = new Float32Array(CLOUD_SIZE * 3);
  const colored = outlines.some((outline) => outline.color !== null);
  const colors = colored ? new Float32Array(CLOUD_SIZE * 3) : null;
  const moving = parts.length > 0;
  const partOf = new Int32Array(moving ? CLOUD_SIZE : 0);
  const local = new Float64Array(moving ? CLOUD_SIZE * 2 : 0);
  const lit = lights.length > 0;
  const lightOf = new Int32Array(lit ? CLOUD_SIZE : 0);
  let first = 0;
  for (let i = 0; i < CLOUD_SIZE; i++) {
    // One point in each slice of equal length, so the points are in order along the outlines.
    const along = ((i + random()) / CLOUD_SIZE) * total;
    // The places grow, so the segment that holds the place only moves forward.
    while (first < lengthUpTo.length - 1 && lengthUpTo[first] < along) first++;
    const segmentStart = first === 0 ? 0 : lengthUpTo[first - 1];
    const share = Math.min(1, Math.max(0, (along - segmentStart) / (lengthUpTo[first] - segmentStart)));
    const o = first * 4;
    const x = segments[o] + share * (segments[o + 2] - segments[o]);
    const y = segments[o + 1] + share * (segments[o + 3] - segments[o + 1]);
    cloud[i * 3] = (x - centerX) / extent;
    cloud[i * 3 + 1] = 0;
    // SVG y points down. World z points up.
    cloud[i * 3 + 2] = (centerY - y) / extent;
    const outline = outlines[outlineOf[first]];
    if (colors) colors.set(outline.color ?? NO_COLOR, i * 3);
    if (lit) lightOf[i] = outline.light;
    if (moving) {
      partOf[i] = outline.part;
      if (outline.part >= 0) {
        // A transform keeps the shares along a straight segment, so the same share in the
        // frame of the part gives the same point.
        local[i * 2] = localSegments[o] + share * (localSegments[o + 2] - localSegments[o]);
        local[i * 2 + 1] = localSegments[o + 1] + share * (localSegments[o + 3] - localSegments[o + 1]);
      }
    }
  }
  const drawingLights = lit ? { animations: lightAnimations, lights, lightOf } : null;
  if (!moving) return { points: cloud, colors, parts: null, lights: drawingLights };
  // From drawing units to unit space: about the center, at unit size, with up as the second number.
  /** @type {Matrix} */
  const toUnit = [1 / extent, 0, 0, -1 / extent, -centerX / extent, centerY / extent];
  const unitParts = parts.map(({ factors }) => {
    const [head, ...rest] = factors;
    return { factors: Array.isArray(head) ? [multiply(toUnit, head), ...rest] : [toUnit, ...factors] };
  });
  return { points: cloud, colors, parts: { animations, parts: unitParts, partOf, local }, lights: drawingLights };
}

const NO_COLOR = [-1, -1, -1];

/**
 * Reads the properties of a style attribute, such as `fill: red; stroke: none`.
 * @param {string} text
 * @returns {Record<string, string>} property names in lowercase
 */
function readStyle(text) {
  /** @type {Record<string, string>} */
  const properties = {};
  for (const declaration of text.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 0) continue;
    const name = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).replace(/!important/i, '').trim();
    if (name && value) properties[name] = value;
  }
  return properties;
}

/**
 * @param {string} text the attributes part of a tag
 * @returns {Record<string, string>}
 */
function readAttributes(text) {
  /** @type {Record<string, string>} */
  const attributes = {};
  for (const [, name, double, single] of text.matchAll(ATTRIBUTE)) {
    attributes[name] = double ?? single;
  }
  return attributes;
}

/**
 * The outlines of one element, in its own units.
 * @param {string} name element name
 * @param {Record<string, string>} attributes
 * @returns {number[][]}
 */
function shapeOutlines(name, attributes) {
  /** @param {string} key */
  const value = (key) => {
    const number = parseFloat(attributes[key] ?? '');
    return Number.isFinite(number) ? number : 0;
  };
  switch (name) {
    case 'path':
      return parsePathData(attributes.d ?? '');
    case 'rect': {
      const x = value('x');
      const y = value('y');
      const width = value('width');
      const height = value('height');
      if (width <= 0 || height <= 0) return [];
      // A rect with one corner radius uses it for both directions.
      let rx = attributes.rx === undefined ? value('ry') : value('rx');
      let ry = attributes.ry === undefined ? rx : value('ry');
      rx = Math.min(Math.max(rx, 0), width / 2);
      ry = Math.min(Math.max(ry, 0), height / 2);
      if (rx === 0 || ry === 0) {
        return [[x, y, x + width, y, x + width, y + height, x, y + height, x, y]];
      }
      return parsePathData(
        `M${x + rx},${y} H${x + width - rx} A${rx},${ry} 0 0 1 ${x + width},${y + ry}` +
          ` V${y + height - ry} A${rx},${ry} 0 0 1 ${x + width - rx},${y + height}` +
          ` H${x + rx} A${rx},${ry} 0 0 1 ${x},${y + height - ry}` +
          ` V${y + ry} A${rx},${ry} 0 0 1 ${x + rx},${y} Z`,
      );
    }
    case 'circle':
    case 'ellipse': {
      const cx = value('cx');
      const cy = value('cy');
      const rx = name === 'circle' ? value('r') : value('rx');
      const ry = name === 'circle' ? value('r') : value('ry');
      if (rx <= 0 || ry <= 0) return [];
      return parsePathData(
        `M${cx - rx},${cy} A${rx},${ry} 0 1 0 ${cx + rx},${cy} A${rx},${ry} 0 1 0 ${cx - rx},${cy} Z`,
      );
    }
    case 'line':
      return [[value('x1'), value('y1'), value('x2'), value('y2')]];
    case 'polyline':
    case 'polygon': {
      const numbers = (attributes.points ?? '').match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
      const points = numbers.slice(0, numbers.length - (numbers.length % 2)).map(Number);
      if (name === 'polygon' && points.length >= 4) points.push(points[0], points[1]);
      return [points];
    }
    default:
      return [];
  }
}

/**
 * Reads SVG path data. Curves and arcs become short straight segments.
 * Like a browser, the reader stops at the first error and keeps what it read before it.
 * @param {string} d the path data
 * @returns {number[][]} one list per subpath: x and y of each point in turn
 */
export function parsePathData(d) {
  /** @type {number[][]} */
  const outlines = [];
  /** @type {number[] | null} */
  let outline = null;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // The last control point of the curve just before, for the smooth curve commands S and T.
  // S reflects it only after a cubic curve, and T only after a quadratic curve.
  let controlX = 0;
  let controlY = 0;
  /** @type {'' | 'cubic' | 'quadratic'} */
  let lastCurve = '';
  let command = '';
  let i = 0;

  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i])) i++;
  };
  const number = () => {
    skip();
    NUMBER.lastIndex = i;
    const match = NUMBER.exec(d);
    if (!match) throw new Error('number expected');
    i = NUMBER.lastIndex;
    return Number(match[0]);
  };
  // An arc flag is one digit. Path data can write two flags with no space between them.
  const flag = () => {
    skip();
    const digit = d[i];
    if (digit !== '0' && digit !== '1') throw new Error('flag expected');
    i++;
    return digit === '1';
  };
  /** @param {number} px @param {number} py */
  const lineTo = (px, py) => {
    if (!outline) {
      outline = [x, y];
      outlines.push(outline);
    }
    outline.push(px, py);
  };

  try {
    for (skip(); i < d.length; skip()) {
      if (/[a-zA-Z]/.test(d[i])) {
        command = d[i++];
      } else if (command === '' || command === 'Z' || command === 'z') {
        throw new Error('command expected');
      } else if (command === 'M') {
        // Numbers after a moveto are lineto commands.
        command = 'L';
      } else if (command === 'm') {
        command = 'l';
      }

      const relative = command === command.toLowerCase();
      const baseX = relative ? x : 0;
      const baseY = relative ? y : 0;
      const kind = command.toUpperCase();
      /** @type {'' | 'cubic' | 'quadratic'} */
      let curve = '';

      if (kind === 'M') {
        x = baseX + number();
        y = baseY + number();
        startX = x;
        startY = y;
        outline = null;
      } else if (kind === 'Z') {
        if (outline) lineTo(startX, startY);
        x = startX;
        y = startY;
        outline = null;
      } else if (kind === 'L') {
        const nx = baseX + number();
        const ny = baseY + number();
        lineTo(nx, ny);
        x = nx;
        y = ny;
      } else if (kind === 'H') {
        const nx = baseX + number();
        lineTo(nx, y);
        x = nx;
      } else if (kind === 'V') {
        const ny = baseY + number();
        lineTo(x, ny);
        y = ny;
      } else if (kind === 'C' || kind === 'S') {
        let x1 = lastCurve === 'cubic' ? 2 * x - controlX : x;
        let y1 = lastCurve === 'cubic' ? 2 * y - controlY : y;
        if (kind === 'C') {
          x1 = baseX + number();
          y1 = baseY + number();
        }
        const x2 = baseX + number();
        const y2 = baseY + number();
        const ex = baseX + number();
        const ey = baseY + number();
        for (let part = 1; part <= CURVE_PARTS; part++) {
          const t = part / CURVE_PARTS;
          const s = 1 - t;
          lineTo(
            s * s * s * x + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * ex,
            s * s * s * y + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * ey,
          );
        }
        controlX = x2;
        controlY = y2;
        x = ex;
        y = ey;
        curve = 'cubic';
      } else if (kind === 'Q' || kind === 'T') {
        let x1 = lastCurve === 'quadratic' ? 2 * x - controlX : x;
        let y1 = lastCurve === 'quadratic' ? 2 * y - controlY : y;
        if (kind === 'Q') {
          x1 = baseX + number();
          y1 = baseY + number();
        }
        const ex = baseX + number();
        const ey = baseY + number();
        for (let part = 1; part <= CURVE_PARTS; part++) {
          const t = part / CURVE_PARTS;
          const s = 1 - t;
          lineTo(s * s * x + 2 * s * t * x1 + t * t * ex, s * s * y + 2 * s * t * y1 + t * t * ey);
        }
        controlX = x1;
        controlY = y1;
        x = ex;
        y = ey;
        curve = 'quadratic';
      } else if (kind === 'A') {
        const rx = number();
        const ry = number();
        const rotation = number();
        const largeArc = flag();
        const sweep = flag();
        const ex = baseX + number();
        const ey = baseY + number();
        arcPoints(x, y, rx, ry, rotation, largeArc, sweep, ex, ey, lineTo);
        x = ex;
        y = ey;
      } else {
        throw new Error('unknown command');
      }

      lastCurve = curve;
    }
  } catch {
    // Keep what the reader read before the error.
  }
  return outlines;
}

/**
 * Adds the points of an elliptical arc, from the SVG endpoint form.
 * The math follows the SVG specification, appendix "Elliptical arc implementation notes".
 * @param {number} x1 start
 * @param {number} y1
 * @param {number} rx radii
 * @param {number} ry
 * @param {number} rotation x axis rotation of the ellipse, degrees
 * @param {boolean} largeArc
 * @param {boolean} sweep
 * @param {number} x2 end
 * @param {number} y2
 * @param {(x: number, y: number) => void} lineTo
 */
function arcPoints(x1, y1, rx, ry, rotation, largeArc, sweep, x2, y2, lineTo) {
  if (x1 === x2 && y1 === y2) return;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (rx === 0 || ry === 0) {
    lineTo(x2, y2);
    return;
  }
  const phi = (rotation * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;

  // Radii that are too small to reach the end grow until they reach it.
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }

  const numerator = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const denominator = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let factor = Math.sqrt(Math.max(0, numerator / denominator));
  if (largeArc === sweep) factor = -factor;
  const cxp = (factor * rx * y1p) / ry;
  const cyp = (-factor * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;

  /** Signed angle from vector u to vector v. */
  const angle = (/** @type {number} */ ux, /** @type {number} */ uy, /** @type {number} */ vx, /** @type {number} */ vy) =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const startAngle = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  else if (sweep && delta < 0) delta += 2 * Math.PI;

  const parts = Math.max(2, Math.ceil(Math.abs(delta) / ARC_STEP));
  for (let part = 1; part < parts; part++) {
    const t = startAngle + (delta * part) / parts;
    const px = rx * Math.cos(t);
    const py = ry * Math.sin(t);
    lineTo(cos * px - sin * py + cx, sin * px + cos * py + cy);
  }
  lineTo(x2, y2);
}

/**
 * Reads an SVG transform list. The transforms apply to a point from right to left.
 * @param {string} text
 * @returns {Matrix}
 */
export function parseTransform(text) {
  let result = IDENTITY;
  for (const [, kind, argumentText] of text.matchAll(TRANSFORM)) {
    const values = (argumentText.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
    result = multiply(result, transformMatrix(kind, values));
  }
  return result;
}

/**
 * The matrix of one SVG transform function.
 * @param {string} kind matrix, translate, scale, rotate, skewX, or skewY
 * @param {number[]} values the numbers of the function; angles in degrees
 * @returns {Matrix} no change for a kind that the reader does not know
 */
export function transformMatrix(kind, values) {
  const [a = 0, b = 0, c = 0] = values;
  if (kind === 'matrix' && values.length === 6) return values;
  if (kind === 'translate') return [1, 0, 0, 1, a, b];
  if (kind === 'scale') return [a, 0, 0, values.length > 1 ? b : a, 0, 0];
  if (kind === 'rotate') {
    const turn = (a * Math.PI) / 180;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    // rotate(angle, cx, cy) turns about the point (cx, cy).
    return [cos, sin, -sin, cos, b - cos * b + sin * c, c - sin * b - cos * c];
  }
  if (kind === 'skewX') return [1, 0, Math.tan((a * Math.PI) / 180), 1, 0, 0];
  if (kind === 'skewY') return [1, Math.tan((a * Math.PI) / 180), 0, 1, 0, 0];
  return IDENTITY;
}

/**
 * @param {Matrix} m first transform
 * @param {Matrix} n second transform
 * @returns {Matrix} the transform that applies `n` and then `m`
 */
export function multiply(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/**
 * @param {Matrix} m
 * @param {number[]} points x and y of each point in turn
 * @returns {number[]}
 */
function applyMatrix(m, points) {
  if (m === IDENTITY) return points;
  const out = new Array(points.length);
  for (let i = 0; i < points.length; i += 2) {
    out[i] = m[0] * points[i] + m[2] * points[i + 1] + m[4];
    out[i + 1] = m[1] * points[i] + m[3] * points[i + 1] + m[5];
  }
  return out;
}
