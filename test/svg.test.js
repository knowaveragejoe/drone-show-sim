import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CLOUD_SIZE } from '../src/shapes.js';
import { parseColor, parsePathData, parseSvg, parseTransform, readClock, readSvg, svgCloud, transformMatrix } from '../src/svg.js';

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not near ${expected}`);
}

/** Points of one outline as [x, y] pairs. */
function pairs(outline) {
  const out = [];
  for (let i = 0; i < outline.length; i += 2) out.push([outline[i], outline[i + 1]]);
  return out;
}

/** The points of each outline of a drawing, without the colors. */
const outlinesOf = (text) => parseSvg(text).map((outline) => outline.points);

/** The color of each outline of a drawing. */
const colorsOf = (text) => parseSvg(text).map((outline) => outline.color);

/** Wraps SVG elements in a root element. */
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

// Path data.

test('parsePathData reads straight lines, absolute and relative', () => {
  assert.deepEqual(parsePathData('M10 20 L30 20 H40 V50 Z'), [[10, 20, 30, 20, 40, 20, 40, 50, 10, 20]]);
  assert.deepEqual(parsePathData('m10 20 l20 0 h10 v30 z'), [[10, 20, 30, 20, 40, 20, 40, 50, 10, 20]]);
});

test('parsePathData reads numbers after a moveto as lines', () => {
  assert.deepEqual(parsePathData('M0 0 10 0 10 10'), [[0, 0, 10, 0, 10, 10]]);
  assert.deepEqual(parsePathData('m0 0 10 0 0 10'), [[0, 0, 10, 0, 10, 10]]);
});

test('parsePathData reads compact numbers', () => {
  // "1.5.5" is 1.5 and .5. "-1-2" is -1 and -2. Commas also separate.
  assert.deepEqual(parsePathData('M1.5.5L-1-2,3e1,1E-1'), [[1.5, 0.5, -1, -2, 30, 0.1]]);
});

test('parsePathData starts a new outline at each moveto, and after a close', () => {
  const outlines = parsePathData('M0 0 L1 0 M5 5 L6 5 Z L7 7');
  assert.equal(outlines.length, 3);
  assert.deepEqual(outlines[0], [0, 0, 1, 0]);
  assert.deepEqual(outlines[1], [5, 5, 6, 5, 5, 5]);
  // After Z the current point is the start of the closed outline.
  assert.deepEqual(outlines[2], [5, 5, 7, 7]);
});

test('parsePathData follows cubic and quadratic curves', () => {
  // A cubic curve from (0,0) to (3,0) with controls (1,3) and (2,3). At t = 0.5 it is at (1.5, 2.25).
  const [cubic] = parsePathData('M0 0 C1 3 2 3 3 0');
  const points = pairs(cubic);
  assert.deepEqual(points.at(-1), [3, 0]);
  near(points[12][0], 1.5);
  near(points[12][1], 2.25);
  // A quadratic curve from (0,0) to (2,0) with control (1,2). At t = 0.5 it is at (1, 1).
  const [quadratic] = parsePathData('M0 0 Q1 2 2 0');
  near(pairs(quadratic)[12][0], 1);
  near(pairs(quadratic)[12][1], 1);
});

test('parsePathData reflects control points only after a curve of the same kind', () => {
  // S after C reflects the second control point: the second curve is a mirror of the first.
  const [smooth] = parsePathData('M0 0 C0 2 2 2 2 0 S4 -2 4 0');
  const points = pairs(smooth);
  near(points[12][1], 1.5);
  near(points[36][1], -1.5);
  // T after C does not reflect the cubic control point: the first control is the current point.
  const [mixed] = parsePathData('M0 0 C0 2 2 2 2 0 T4 0');
  for (const [, y] of pairs(mixed).slice(25)) near(y, 0);
});

test('parsePathData follows arcs on both sides and with both sweeps', () => {
  // Half circles of radius 1 from (0,0) to (2,0). The middle point is at (1, ±1).
  const middle = (d) => {
    const points = pairs(parsePathData(d)[0]);
    return points[Math.floor(points.length / 2)];
  };
  const below = middle('M0 0 A1 1 0 0 0 2 0');
  const above = middle('M0 0 A1 1 0 0 1 2 0');
  near(below[0], 1, 0.1);
  near(below[1], 1, 0.01);
  near(above[1], -1, 0.01);
  // Every point of the arc is on the circle.
  for (const [x, y] of pairs(parsePathData('M0 0 A1 1 0 0 1 2 0')[0])) near(Math.hypot(x - 1, y), 1, 1e-9);
  // The large arc goes the long way around a circle of radius 2.
  const [large] = parsePathData('M0 0 A2 2 0 1 1 2 0');
  const lowest = Math.max(...pairs(large).map(([, y]) => y));
  const highest = Math.min(...pairs(large).map(([, y]) => y));
  assert.ok(highest - lowest < -3, 'the long way covers most of the circle');
});

test('parsePathData reads arc flags that have no space between them', () => {
  const spaced = parsePathData('M0 0 A1 1 0 0 1 2 0');
  assert.deepEqual(parsePathData('M0 0A1 1 0 012 0'), spaced);
});

test('parsePathData makes arc radii large enough to reach the end', () => {
  // A radius of 0.5 cannot reach from (0,0) to (4,0). It grows to 2.
  const points = pairs(parsePathData('M0 0 A0.5 0.5 0 0 1 4 0')[0]);
  for (const [x, y] of points) near(Math.hypot(x - 2, y), 2, 1e-9);
  // A zero radius is a straight line.
  assert.deepEqual(parsePathData('M0 0 A0 5 0 0 1 4 0'), [[0, 0, 4, 0]]);
});

test('parsePathData keeps what it read before an error', () => {
  assert.deepEqual(parsePathData('M0 0 L10 0 L5 oops 10 10'), [[0, 0, 10, 0]]);
  assert.deepEqual(parsePathData('L5 5'), [[0, 0, 5, 5]]);
  assert.deepEqual(parsePathData('10 10'), []);
  assert.deepEqual(parsePathData(''), []);
});

// Transforms.

test('parseTransform reads each kind of transform', () => {
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  assert.deepEqual(apply(parseTransform('translate(5, -2)'), 1, 1), [6, -1]);
  assert.deepEqual(apply(parseTransform('translate(5)'), 1, 1), [6, 1]);
  assert.deepEqual(apply(parseTransform('scale(2 3)'), 1, 1), [2, 3]);
  assert.deepEqual(apply(parseTransform('scale(2)'), 1, 1), [2, 2]);
  assert.deepEqual(apply(parseTransform('matrix(1 2 3 4 5 6)'), 1, 1), [9, 12]);
  const [rx, ry] = apply(parseTransform('rotate(90)'), 1, 0);
  near(rx, 0);
  near(ry, 1);
  // Turn about the point (1, 1): (2, 1) goes to (1, 2).
  const [cx, cy] = apply(parseTransform('rotate(90 1 1)'), 2, 1);
  near(cx, 1);
  near(cy, 2);
  const [sx, sy] = apply(parseTransform('skewX(45)'), 0, 1);
  near(sx, 1);
  near(sy, 1);
});

test('parseTransform applies a list from right to left', () => {
  // Scale first, then move.
  const m = parseTransform('translate(10 0) scale(2)');
  assert.deepEqual([m[0] * 1 + m[4], m[3] * 1 + m[5]], [12, 2]);
  assert.deepEqual(parseTransform(''), [1, 0, 0, 1, 0, 0]);
});

// Elements.

test('parseSvg reads each basic shape', () => {
  const [rect] = outlinesOf(svg('<rect x="1" y="2" width="10" height="5"/>'));
  assert.deepEqual(rect, [1, 2, 11, 2, 11, 7, 1, 7, 1, 2]);

  const [circle] = outlinesOf(svg('<circle cx="50" cy="50" r="20"/>'));
  for (const [x, y] of pairs(circle)) near(Math.hypot(x - 50, y - 50), 20, 1e-9);
  assert.deepEqual(pairs(circle).at(-1), pairs(circle)[0]);

  const [ellipse] = outlinesOf(svg('<ellipse cx="0" cy="0" rx="4" ry="2"/>'));
  for (const [x, y] of pairs(ellipse)) near((x / 4) ** 2 + (y / 2) ** 2, 1, 1e-9);

  assert.deepEqual(outlinesOf(svg('<line x1="0" y1="0" x2="3" y2="4"/>')), [[0, 0, 3, 4]]);
  assert.deepEqual(outlinesOf(svg('<polyline points="0,0 1,0 1,1"/>')), [[0, 0, 1, 0, 1, 1]]);
  assert.deepEqual(outlinesOf(svg('<polygon points="0 0 1 0 1 1"/>')), [[0, 0, 1, 0, 1, 1, 0, 0]]);
});

test('parseSvg rounds the corners of a rect with a corner radius', () => {
  const [rounded] = outlinesOf(svg('<rect x="0" y="0" width="10" height="10" rx="2"/>'));
  const points = pairs(rounded);
  // No point is in a corner: the distance to the nearest corner is at least 2 - 2 / √2.
  for (const [x, y] of points) {
    const corner = Math.min(Math.hypot(x, y), Math.hypot(x - 10, y), Math.hypot(x, y - 10), Math.hypot(x - 10, y - 10));
    assert.ok(corner >= 2 - Math.SQRT2 - 1e-9, `(${x}, ${y})`);
  }
});

test('parseSvg applies the transforms of the element and of its groups', () => {
  const text = svg(
    '<g transform="translate(100 0)"><g transform="scale(2)">' +
      '<line x1="1" y1="1" x2="2" y2="1" transform="translate(0 5)"/></g></g>' +
      '<line x1="0" y1="0" x2="1" y2="0"/>',
  );
  // Inside out: move down 5, then scale by 2, then move right 100.
  assert.deepEqual(outlinesOf(text), [[102, 12, 104, 12], [0, 0, 1, 0]]);
});

test('parseSvg skips elements that the browser does not draw where they stand', () => {
  const text = svg(
    '<defs><circle cx="0" cy="0" r="5"/></defs>' +
      '<clipPath id="c"><rect width="9" height="9"/></clipPath>' +
      '<g display="none"><line x1="0" y1="0" x2="1" y2="1"/></g>' +
      '<line x1="0" y1="0" x2="2" y2="2" style="stroke: red; display: none"/>' +
      '<!-- <line x1="0" y1="0" x2="3" y2="3"/> -->' +
      '<line x1="5" y1="5" x2="6" y2="6"/>',
  );
  assert.deepEqual(outlinesOf(text), [[5, 5, 6, 6]]);
});

test('parseSvg reads a file with a declaration, namespaces, and other elements', () => {
  const text =
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE svg>\n' +
    '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="10px">' +
    '<svg:title>Logo</svg:title><svg:text x="0" y="0">Hi</svg:text>' +
    "<svg:path d='M0 0 L4 0'></svg:path></svg:svg>";
  assert.deepEqual(outlinesOf(text), [[0, 0, 4, 0]]);
});

test('parseSvg rejects a file that is not an SVG drawing', () => {
  assert.throws(() => parseSvg('v 0 0 0\nf 1 2 3\n'), /not an SVG drawing/);
});

// Candidate cloud.

test('svgCloud puts the drawing in unit space, upright and facing the audience', () => {
  // A 20 wide and 10 high rectangle, far from the origin.
  const cloud = svgCloud(svg('<rect x="100" y="50" width="20" height="10"/>'), 1).points;
  assert.equal(cloud.length, CLOUD_SIZE * 3);
  let lowX = Infinity;
  let highX = -Infinity;
  let lowZ = Infinity;
  let highZ = -Infinity;
  for (let i = 0; i < CLOUD_SIZE; i++) {
    lowX = Math.min(lowX, cloud[i * 3]);
    highX = Math.max(highX, cloud[i * 3]);
    assert.equal(cloud[i * 3 + 1], 0);
    lowZ = Math.min(lowZ, cloud[i * 3 + 2]);
    highZ = Math.max(highZ, cloud[i * 3 + 2]);
  }
  near(lowX, -0.5, 0.01);
  near(highX, 0.5, 0.01);
  near(lowZ, -0.25, 0.01);
  near(highZ, 0.25, 0.01);
});

test('svgCloud keeps the top of the drawing up', () => {
  // A short line at the top of the drawing (small y), and a long line at the bottom.
  const cloud = svgCloud(svg('<line x1="0" y1="0" x2="1" y2="0"/><line x1="0" y1="10" x2="10" y2="10"/>'), 1).points;
  let top = 0;
  for (let i = 0; i < CLOUD_SIZE; i++) if (cloud[i * 3 + 2] > 0) top++;
  // The top line has 1/11 of the length, so it gets about 1/11 of the points.
  near(top / CLOUD_SIZE, 1 / 11, 0.01);
});

test('svgCloud puts the points in order along the outlines', () => {
  // A square, then a separate line under it.
  const { points } = svgCloud(svg('<rect x="0" y="0" width="10" height="10"/><line x1="0" y1="20" x2="10" y2="20"/>'), 1);
  let jumps = 0;
  for (let i = 1; i < CLOUD_SIZE; i++) {
    const o = i * 3;
    const step = Math.hypot(points[o] - points[o - 3], points[o + 2] - points[o - 1]);
    // The outlines are 50 long in a drawing 20 high, so a slice is 50 / 20 / 20,000 in unit space.
    if (step > (2 * 50) / 20 / CLOUD_SIZE + 1e-6) jumps++;
  }
  // One jump: from the square to the line.
  assert.equal(jumps, 1);
});

test('svgCloud rejects a drawing with no outlines', () => {
  assert.throws(() => svgCloud(svg('<text x="0" y="0">Hello</text>'), 1), /no outlines/);
  assert.throws(() => svgCloud(svg('<circle cx="5" cy="5" r="0"/>'), 1), /no outlines/);
});

test('svgCloud gives the same cloud for the same seed', () => {
  const text = svg('<circle cx="5" cy="5" r="4"/><path d="M0 0 Q5 9 10 0"/>');
  assert.deepEqual(svgCloud(text, 2), svgCloud(text, 2));
  assert.notDeepEqual(svgCloud(text, 2), svgCloud(text, 3));
});

// Colors.

test('parseColor reads hex colors, rgb functions, and basic names', () => {
  assert.deepEqual(parseColor('#ff0000'), [1, 0, 0]);
  assert.deepEqual(parseColor('#F00'), [1, 0, 0]);
  assert.deepEqual(parseColor(' #00ff0080 '), [0, 1, 0]);
  assert.deepEqual(parseColor('#00f8'), [0, 0, 1]);
  assert.deepEqual(parseColor('rgb(255, 0, 255)'), [1, 0, 1]);
  assert.deepEqual(parseColor('rgba(0,255,0,0.5)'), [0, 1, 0]);
  assert.deepEqual(parseColor('rgb(100% 0% 50% / 0.3)'), [1, 0, 0.5]);
  assert.deepEqual(parseColor('Red'), [1, 0, 0]);
  assert.deepEqual(parseColor('white'), [1, 1, 1]);
  for (const text of ['none', 'transparent', 'url(#gradient)', 'rebeccapurple', '#12345', 'rgb(1, 2)', '']) {
    assert.equal(parseColor(text), null, text);
  }
});

test('an outline takes its stroke color, or its fill color when it has no stroke', () => {
  const text = svg(
    '<line x1="0" y1="0" x2="1" y2="0" stroke="#ff0000" fill="#0000ff"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" fill="#0000ff"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" stroke="none" fill="#00ff00"/>' +
      '<line x1="0" y1="0" x2="1" y2="0"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" stroke="none" fill="url(#g)"/>',
  );
  assert.deepEqual(colorsOf(text), [[1, 0, 0], [0, 0, 1], [0, 1, 0], null, null]);
});

test('the style attribute wins, and groups pass their colors on', () => {
  const text = svg(
    '<g stroke="#ff0000"><g style="stroke: #00ff00">' +
      '<line x1="0" y1="0" x2="1" y2="0"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" stroke="#0000ff"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" stroke="#0000ff" style="stroke:#ffffff !important"/>' +
      '<line x1="0" y1="0" x2="1" y2="0" stroke="inherit"/>' +
      '</g><line x1="0" y1="0" x2="1" y2="0"/></g>' +
      '<line x1="0" y1="0" x2="1" y2="0"/>',
  );
  assert.deepEqual(colorsOf(text), [[0, 1, 0], [0, 0, 1], [1, 1, 1], [0, 1, 0], [1, 0, 0], null]);
});

test('currentColor takes the color property, also from a group', () => {
  const text = svg(
    '<g color="#ff0000"><path d="M0 0 L1 0" stroke="currentColor"/>' +
      '<path d="M0 0 L1 0" style="color: #00ff00; fill: currentcolor"/></g>' +
      '<path d="M0 0 L1 0" stroke="currentColor"/>',
  );
  assert.deepEqual(colorsOf(text), [[1, 0, 0], [0, 1, 0], null]);
});

test('svgCloud gives each point the color of its outline', () => {
  // A red line at the top, and a long line with no color at the bottom.
  const { points, colors } = svgCloud(
    svg('<line x1="0" y1="0" x2="10" y2="0" stroke="red"/><line x1="0" y1="10" x2="10" y2="10"/>'),
    1,
  );
  assert.equal(colors.length, CLOUD_SIZE * 3);
  for (let i = 0; i < CLOUD_SIZE; i++) {
    const expected = points[i * 3 + 2] > 0 ? [1, 0, 0] : [-1, -1, -1];
    assert.deepEqual(Array.from(colors.subarray(i * 3, i * 3 + 3)), expected);
  }
  // A drawing with no colors at all has no color list.
  assert.equal(svgCloud(svg('<line x1="0" y1="0" x2="10" y2="0"/>'), 1).colors, null);
});

// Moving parts.

/** Applies an SVG matrix to a point. */
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** The transform of a part with its animations at their first values. */
function startTransform(drawing, part) {
  return drawing.parts[part].factors.reduce((product, factor) => {
    const m = typeof factor === 'number' ? transformMatrix(drawing.animations[factor].type, drawing.animations[factor].values[0]) : factor;
    return [
      product[0] * m[0] + product[2] * m[1],
      product[1] * m[0] + product[3] * m[1],
      product[0] * m[2] + product[2] * m[3],
      product[1] * m[2] + product[3] * m[3],
      product[0] * m[4] + product[2] * m[5] + product[4],
      product[1] * m[4] + product[3] * m[5] + product[5],
    ];
  }, [1, 0, 0, 1, 0, 0]);
}

test('readSvg makes the outlines under an animated transform a moving part', () => {
  const drawing = readSvg(
    svg(
      '<line x1="0" y1="0" x2="10" y2="0"/>' +
        '<g transform="translate(50 50)"><g>' +
        '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4s" repeatCount="indefinite"/>' +
        '<line x1="-20" y1="0" x2="20" y2="0" transform="scale(2)"/><circle cx="0" cy="0" r="5"/></g></g>',
    ),
  );
  assert.deepEqual(drawing.outlines.map((outline) => outline.part), [-1, 0, 0]);
  assert.equal(drawing.parts.length, 1);
  assert.deepEqual(drawing.animations, [{ type: 'rotate', times: [0], values: [[0, 0, 0]], delta: [360, 0, 0], period: 4 }]);
  // The fixed transform below the moving group is in the frame of the part. The one above it
  // is in the transform of the part.
  const line = drawing.outlines[1];
  assert.deepEqual(line.local, [-40, 0, 40, 0]);
  assert.deepEqual(line.points, [10, 50, 90, 50]);
  const start = startTransform(drawing, 0);
  assert.deepEqual(apply(start, -40, 0), [10, 50]);
  // The line that does not move keeps its points as its frame.
  assert.equal(drawing.outlines[0].local, drawing.outlines[0].points);
});

test('readSvg makes an animation that does not come back a cycle forth and back', () => {
  const [animation] = readSvg(
    svg(
      '<line x1="0" y1="0" x2="10" y2="0">' +
        '<animateTransform attributeName="transform" type="translate" values="0 0; 10 0; 30 5" keyTimes="0; 0.25; 1" dur="2s"/>' +
        '</line>',
    ),
  ).animations;
  // Forth at two times the speed, then back over the same keys.
  assert.deepEqual(animation.times, [0, 0.125, 0.5, 0.875]);
  assert.deepEqual(animation.values, [[0, 0], [10, 0], [30, 5], [10, 0]]);
  assert.deepEqual(animation.delta, [0, 0]);
  assert.equal(animation.period, 4);

  // Key times that do not fit the values are not used: the keys are evenly spaced.
  const [even] = readSvg(
    svg('<line x1="0" y1="0" x2="10" y2="0"><animateTransform attributeName="transform" type="scale" values="1;2;1" keyTimes="0;1" dur="1s"/></line>'),
  ).animations;
  assert.deepEqual(even.times, [0, 0.5]);
  assert.deepEqual(even.values, [[1, 1], [2, 2]]);
  assert.equal(even.period, 1);
});

test('readSvg follows the rules of SVG for an animation that adds or replaces', () => {
  const line = '<line x1="0" y1="0" x2="10" y2="0"/>';
  // A replace takes the place of the transform of the element, so the drawing starts with the
  // first value only.
  const replaced = readSvg(
    svg(`<g transform="translate(100 0)"><animateTransform attributeName="transform" type="translate" from="0 5" to="0 9" dur="1s"/>${line}</g>`),
  );
  assert.deepEqual(replaced.outlines[0].points, [0, 5, 10, 5]);
  // A sum comes after the transform of the element.
  const added = readSvg(
    svg(`<g transform="translate(100 0)"><animateTransform attributeName="transform" type="translate" from="0 5" to="0 9" dur="1s" additive="sum"/>${line}</g>`),
  );
  assert.deepEqual(added.outlines[0].points, [100, 5, 110, 5]);
  // A by animation starts at no change and adds to the transform.
  const by = readSvg(
    svg(`<g transform="translate(100 0)"><animateTransform attributeName="transform" type="rotate" by="360 5 0" dur="1s"/>${line}</g>`),
  );
  assert.deepEqual(by.outlines[0].points, [100, 0, 110, 0]);
  assert.deepEqual(by.animations[0].values, [[0, 5, 0]]);
  assert.deepEqual(by.animations[0].delta, [360, 0, 0]);
});

test('readSvg keeps a transform that does not change as a fixed transform', () => {
  const line = '<line x1="0" y1="0" x2="10" y2="0"/>';
  const cases = [
    // No duration: the animation shows its first value.
    '<animateTransform attributeName="transform" type="translate" from="0 5" to="0 9"/>',
    // The same value at each key.
    '<animateTransform attributeName="transform" type="translate" values="0 5; 0 5" dur="1s"/>',
  ];
  for (const animation of cases) {
    const drawing = readSvg(svg(`<g>${animation}${line}</g>`));
    assert.deepEqual(drawing.parts, []);
    assert.deepEqual(drawing.outlines[0].points, [0, 5, 10, 5]);
  }
  // An animation of another attribute, or of a kind that the reader does not know, does nothing.
  for (const animation of [
    '<animateTransform attributeName="gradientTransform" type="rotate" from="0" to="90" dur="1s"/>',
    '<animateTransform attributeName="transform" type="matrix" from="1 0 0 1 0 0" to="1 0 0 1 9 9" dur="1s"/>',
  ]) {
    const drawing = readSvg(svg(`<g transform="translate(0 1)">${animation}${line}</g>`));
    assert.deepEqual(drawing.parts, []);
    assert.deepEqual(drawing.outlines[0].points, [0, 1, 10, 1]);
  }
});

test('readSvg moves the element that the href of an animation names', () => {
  const spin = (href) =>
    `<animateTransform ${href} attributeName="transform" type="rotate" from="0" to="360" dur="2s"/>`;
  // The animation comes before its element and stands outside it.
  for (const href of ['href="#blade"', 'xlink:href="#blade"']) {
    const drawing = readSvg(
      svg(`${spin(href)}<g><line x1="0" y1="0" x2="10" y2="0"/><line id="blade" x1="0" y1="5" x2="10" y2="5"/></g>`),
    );
    assert.deepEqual(
      drawing.outlines.map((outline) => outline.part),
      [-1, 0],
    );
  }
  // An href that names no element, or that is not a fragment, moves nothing. The first
  // element with an id wins.
  for (const href of ['href="#none"', 'href="other.svg#blade"']) {
    const drawing = readSvg(svg(`<g>${spin(href)}<line id="blade" x1="0" y1="5" x2="10" y2="5"/></g>`));
    assert.deepEqual(drawing.parts, []);
  }
  const twice = readSvg(
    svg(`${spin('href="#a"')}<line id="a" x1="0" y1="0" x2="10" y2="0"/><line id="a" x1="0" y1="5" x2="10" y2="5"/>`),
  );
  assert.deepEqual(
    twice.outlines.map((outline) => outline.part),
    [0, -1],
  );
  // Animations of one element keep their document order, also with an href: the replace that
  // comes last wins.
  const order = readSvg(
    svg(
      `<animateTransform href="#a" attributeName="transform" type="translate" from="0 5" to="0 9" dur="1s"/>` +
        `<line id="a" x1="0" y1="0" x2="10" y2="0">` +
        `<animateTransform attributeName="transform" type="translate" from="0 7" to="0 9" dur="1s"/></line>`,
    ),
  );
  assert.deepEqual(order.outlines[0].points, [0, 7, 10, 7]);
});

test('readClock reads clock values', () => {
  assert.equal(readClock('2s'), 2);
  assert.equal(readClock('500ms'), 0.5);
  assert.equal(readClock(' 1.5 '), 1.5);
  assert.equal(readClock('2min'), 120);
  assert.equal(readClock('1h'), 3600);
  assert.equal(readClock('0:02'), 2);
  assert.equal(readClock('00:01:02.5'), 62.5);
  assert.ok(Number.isNaN(readClock('indefinite')));
  assert.ok(Number.isNaN(readClock('')));
});

test('svgCloud gives each point on a moving part its place in the frame of the part', () => {
  const text = svg(
    '<rect x="0" y="0" width="100" height="100"/>' +
      '<g transform="translate(50 50)"><line x1="-30" y1="0" x2="30" y2="0">' +
      '<animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="8s"/></line></g>',
  );
  const { points, parts } = svgCloud(text, 3);
  assert.ok(parts);
  assert.equal(parts.partOf.length, CLOUD_SIZE);
  let moving = 0;
  const start = startTransform(parts, 0);
  for (let i = 0; i < CLOUD_SIZE; i++) {
    if (parts.partOf[i] < 0) continue;
    moving++;
    // The transform of the part at the start of the animation takes the point to its place
    // in unit space: x across and z up.
    const [x, z] = apply(start, parts.local[i * 2], parts.local[i * 2 + 1]);
    near(x, points[i * 3], 1e-6);
    near(z, points[i * 3 + 2], 1e-6);
    near(parts.local[i * 2 + 1], 0, 1e-9);
  }
  // The line is 60 of the 460 units of all outlines.
  near(moving / CLOUD_SIZE, 60 / 460, 0.01);
  // A drawing with no moving part has no parts.
  assert.equal(svgCloud(svg('<line x1="0" y1="0" x2="10" y2="0"/>'), 3).parts, null);
});

// Animated lights.

test('readSvg reads an animate element of a color or an opacity as a light animation', () => {
  const read = (animate) => readSvg(svg(`<line x1="0" y1="0" x2="10" y2="0" stroke="red">${animate}</line>`));
  const color = read('<animate attributeName="stroke" values="red; #00ff00 ;none" dur="1.5s"/>');
  assert.deepEqual(color.lightAnimations, [
    {
      kind: 'color',
      times: [0, 0.5, 1],
      values: [[1, 0, 0], [0, 1, 0], [0, 0, 0]],
      discrete: false,
      peak: 1,
      period: 1.5,
    },
  ]);
  assert.deepEqual(color.lights, [{ color: 0, opacities: [] }]);
  assert.equal(color.outlines[0].light, 0);
  // From and to, a percentage, animateColor, and key times of a discrete animation that end before 1.
  const opacity = read('<animate attributeName="opacity" from="100%" to="0.25" dur="2s"/>');
  assert.deepEqual(opacity.lightAnimations[0].values, [[1], [0.25]]);
  assert.equal(opacity.lightAnimations[0].peak, 1);
  assert.equal(read('<animateColor attributeName="stroke" from="red" to="blue" dur="1s"/>').lights.length, 1);
  const steps = read('<animate attributeName="stroke" values="red; blue; lime" keyTimes="0; 0.1; 0.5" calcMode="discrete" dur="1s"/>');
  assert.deepEqual(steps.lightAnimations[0].times, [0, 0.1, 0.5]);
  // Key times that do not fit are not used. A straight-line animation must end at 1.
  const even = read('<animate attributeName="stroke" values="red; blue; lime" keyTimes="0; 0.1; 0.5" dur="1s"/>');
  assert.deepEqual(even.lightAnimations[0].times, [0, 0.5, 1]);
  // A value that is not a color, a property that is not a light, and a missing value give nothing.
  for (const animate of [
    '<animate attributeName="stroke" values="red; url(#glow)" dur="1s"/>',
    '<animate attributeName="stroke-width" values="1; 5" dur="1s"/>',
    '<animate attributeName="opacity" from="1" dur="1s"/>',
  ]) {
    const drawing = read(animate);
    assert.deepEqual(drawing.lights, [], animate);
    assert.equal(drawing.outlines[0].light, -1);
  }
});

test('an animate element with no duration, or with one value, sets the light as a value', () => {
  for (const animate of [
    '<animate attributeName="stroke" from="blue" to="lime"/>',
    '<animate attributeName="stroke" values="blue; blue" dur="1s"/>',
  ]) {
    const drawing = readSvg(svg(`<line x1="0" y1="0" x2="10" y2="0" stroke="red">${animate}</line>`));
    assert.deepEqual(drawing.lights, [], animate);
    assert.deepEqual(drawing.outlines[0].color, [0, 0, 1]);
  }
});

test('an outline takes the animated light of its own element or of the groups around it', () => {
  const blink = (property, id = '') =>
    `<animate ${id} attributeName="${property}" values="1; 0" calcMode="discrete" dur="1s"/>`;
  const drawing = readSvg(
    svg(
      // The group animates the stroke color and the opacity.
      '<g stroke="white">' +
        '<animate attributeName="stroke" values="red; blue" dur="2s"/>' +
        blink('opacity') +
        // 0: inherits the stroke animation of the group, and both opacities.
        `<g>${blink('opacity')}<line x1="0" y1="0" x2="10" y2="0"/></g>` +
        // 1: its own stroke is a value, so the animation of the group does not reach it.
        '<line x1="0" y1="5" x2="10" y2="5" stroke="lime"/>' +
        // 2: no stroke, so the fill gives its color, and the fill-opacity counts, not the stroke-opacity.
        `<circle cx="5" cy="5" r="2" stroke="none" fill="yellow" stroke-opacity="1">` +
        `${blink('fill-opacity')}${blink('stroke-opacity')}</circle>` +
        // 3: the same animations as 1, so the same light.
        '<line x1="0" y1="9" x2="10" y2="9" stroke="lime"/>' +
        '</g>',
    ),
  );
  const [a, b, c, d] = drawing.outlines;
  assert.deepEqual(a.color, [1, 0, 0]);
  assert.deepEqual(b.color, [0, 1, 0]);
  assert.deepEqual(c.color, [1, 1, 0]);
  const animations = drawing.lightAnimations;
  const light = (outline) => {
    const { color, opacities } = drawing.lights[outline.light];
    return {
      color: color >= 0 ? animations[color].values : null,
      opacities: opacities.map((index) => animations[index].values),
    };
  };
  // The opacity of the inner group comes first, then the opacity of the outer group.
  assert.deepEqual(light(a), { color: [[1, 0, 0], [0, 0, 1]], opacities: [[[1], [0]], [[1], [0]]] });
  assert.deepEqual(light(b), { color: null, opacities: [[[1], [0]]] });
  assert.equal(drawing.lights[a.light].opacities.length, 2);
  assert.notEqual(drawing.lights[a.light].opacities[0], drawing.lights[a.light].opacities[1]);
  // The fill-opacity of the circle and the opacity of the group.
  assert.equal(drawing.lights[c.light].opacities.length, 2);
  assert.equal(d.light, b.light);
});

test('currentColor follows an animated color property, and an href names the element to light', () => {
  const drawing = readSvg(
    svg(
      '<animate href="#bulb" attributeName="color" values="black; orange" dur="1s"/>' +
        '<line id="bulb" x1="0" y1="0" x2="10" y2="0" stroke="currentColor"/>',
    ),
  );
  // The light starts dark, so the drone starts in the color of its first light: orange.
  assert.deepEqual(drawing.outlines[0].color, [1, 0xa5 / 255, 0]);
  assert.deepEqual(drawing.lightAnimations[drawing.lights[0].color].values[0], [0, 0, 0]);
});

test('svgCloud gives each point the animated light of its outline', () => {
  const text = svg(
    '<line x1="0" y1="0" x2="100" y2="0" stroke="red"/>' +
      '<line x1="0" y1="50" x2="100" y2="50" stroke="red">' +
      '<animate attributeName="stroke" values="red; blue" dur="2s"/></line>',
  );
  const { lights } = svgCloud(text, 3);
  assert.ok(lights);
  assert.equal(lights.lights.length, 1);
  let lit = 0;
  for (let i = 0; i < CLOUD_SIZE; i++) {
    assert.ok(lights.lightOf[i] === -1 || lights.lightOf[i] === 0);
    if (lights.lightOf[i] === 0) lit++;
  }
  near(lit / CLOUD_SIZE, 0.5, 0.01);
  assert.equal(svgCloud(svg('<line x1="0" y1="0" x2="10" y2="0" stroke="red"/>'), 3).lights, null);
});
