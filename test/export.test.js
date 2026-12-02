import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';

import {
  EXPORT_FORMATS,
  SKYBRUSH_CSV_HEADER,
  VVIZ_COLOR_TOLERANCE,
  VVIZ_POSITION_RATE,
  VVIZ_POSITION_TOLERANCE,
  crc32,
  droneFileName,
  exportShow,
  frameTimes,
  gridTimes,
  keptSamples,
  meters,
  sampleShow,
  sampleTimes,
  skybrushCsv,
  skybrushCsvZip,
  vvizShow,
  zipArchive,
  zipEntry,
} from '../src/export.js';
import { createPlanner, lightsAt, positionsAt } from '../src/plan.js';
import { defaultState } from '../src/state.js';

const plan = createPlanner()(defaultState());

test('the frames come at the frame rate, and the last one is the end of the show', () => {
  assert.deepEqual(frameTimes(1, 4), [0, 250, 500, 750, 1000]);
  assert.deepEqual(frameTimes(1.1, 4), [0, 250, 500, 750, 1000, 1100]);
  assert.deepEqual(frameTimes(0.5004, 10), [0, 100, 200, 300, 400, 500]);
  const times = frameTimes(plan.total, 10);
  assert.equal(times[times.length - 1], Math.round(plan.total * 1000));
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1] && Number.isInteger(times[i]));
});

test('a sample is the position and the light of each drone at its frame', () => {
  const samples = sampleShow(plan, 4);
  const { count } = plan;
  assert.equal(samples.count, count);
  assert.equal(samples.positions.length, samples.times.length * count * 3);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const brightness = new Float32Array(count);
  for (const frame of [0, 37, samples.times.length - 1]) {
    const time = samples.times[frame] / 1000;
    positionsAt(plan, time, position);
    lightsAt(plan, time, position, color, brightness);
    assert.deepEqual(samples.positions.subarray(frame * count * 3, (frame + 1) * count * 3), position);
    for (let i = 0; i < count * 3; i++) {
      const light = Math.min(1, color[i] * brightness[Math.floor(i / 3)]);
      assert.equal(samples.colors[frame * count * 3 + i], Math.round(255 * light));
    }
  }
  // The show starts on the takeoff grid and lands on it.
  const last = (samples.times.length - 1) * count * 3;
  for (let drone = 0; drone < count; drone++) {
    assert.equal(samples.positions[drone * 3 + 2], 0);
    assert.ok(Math.abs(samples.positions[last + drone * 3 + 2]) < 1e-6);
  }
});

test('a coordinate has centimeters, and no minus sign when it rounds to zero', () => {
  assert.equal(meters(0), '0.00');
  assert.equal(meters(-0.004), '0.00');
  assert.equal(meters(-12.05), '-12.05');
  assert.equal(meters(3), '3.00');
  assert.equal(meters(0.07), '0.07');
  assert.equal(meters(99.999), '100.00');
  assert.equal(meters(-1234.5678), '-1234.57');
});

test('the CSV file of a drone has the header, then time, position, and color on each line', () => {
  const samples = sampleShow(plan, 10);
  const lines = new TextDecoder().decode(skybrushCsv(samples, 5)).trimEnd().split('\n');
  assert.equal(lines[0], SKYBRUSH_CSV_HEADER);
  assert.equal(lines.length, samples.times.length + 1);
  const row = /^(\d+),(-?\d+\.\d\d),(-?\d+\.\d\d),(-?\d+\.\d\d),(\d{1,3}),(\d{1,3}),(\d{1,3})$/;
  lines.slice(1).forEach((line, frame) => {
    const match = line.match(row);
    assert.ok(match, `line ${frame + 1}: ${line}`);
    assert.equal(Number(match[1]), samples.times[frame]);
    const at = (frame * samples.count + 5) * 3;
    assert.ok(Math.abs(Number(match[2]) - samples.positions[at]) <= 0.005 + 1e-9);
    for (const channel of [5, 6, 7]) assert.ok(Number(match[channel]) <= 255);
  });
  assert.equal(droneFileName(0), 'Drone 1.csv');
});

test('the CSV file writes each coordinate as meters() does, and each time and color in digits', () => {
  const values = [0, -0.004, 0.004, -0.005, -12.05, 3, 0.07, 99.999, -1234.5678, 1e-9, -1e-9, 512.345, -0.995];
  const samples = {
    count: 1,
    times: values.map((value, frame) => frame * 40 + (frame === values.length - 1 ? 1234567 : 0)),
    positions: Float32Array.from(values.flatMap((value) => [value, -value, value * 7])),
    colors: Uint8Array.from(values.flatMap((value, frame) => [frame, 255 - frame, frame * 19])),
  };
  const lines = new TextDecoder().decode(skybrushCsv(samples, 0)).trimEnd().split('\n').slice(1);
  lines.forEach((line, frame) => {
    const at = frame * 3;
    const position = [0, 1, 2].map((axis) => meters(samples.positions[at + axis]));
    const color = [0, 1, 2].map((axis) => String(samples.colors[at + axis]));
    assert.equal(line, [String(samples.times[frame]), ...position, ...color].join(','));
  });
});

test('the CRC-32 is the one that ZIP files use', () => {
  // The standard check value of CRC-32.
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
  // Each length from 0 to 40 bytes, so that the eight-byte steps and the rest both count:
  // the result equals a plain bitwise CRC-32.
  const data = Uint8Array.from({ length: 40 }, (_, i) => (i * 157 + 11) & 0xff);
  for (let length = 0; length <= data.length; length++) {
    let crc = 0xffffffff;
    for (const byte of data.subarray(0, length)) {
      crc ^= byte;
      for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    assert.equal(crc32(data.subarray(0, length)), (crc ^ 0xffffffff) >>> 0, `length ${length}`);
  }
});

/**
 * Reads a ZIP file: the central directory, then each file from its local header.
 * @param {Uint8Array} zip
 */
function readZip(zip) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  assert.equal(view.getUint32(end + 12, true), end - at, 'central directory size');
  const decoder = new TextDecoder();
  const files = [];
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const packed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const offset = view.getUint32(at + 42, true);
    const name = decoder.decode(zip.subarray(at + 46, at + 46 + nameLength));
    assert.equal(view.getUint32(offset, true), 0x04034b50);
    assert.equal(view.getUint16(offset + 6, true) & 0x0800, 0x0800, 'UTF-8 names');
    assert.equal(view.getUint32(offset + 14, true), crc);
    const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    const body = zip.subarray(start, start + packed);
    const data = method === 8 ? new Uint8Array(inflateRawSync(body)) : body;
    assert.equal(data.length, size);
    assert.equal(crc32(data), crc);
    files.push({ name, method, text: decoder.decode(data) });
    at += 46 + nameLength;
  }
  return files;
}

test('a ZIP file holds each file with its name, compressed, and gives it back the same', async () => {
  const a = new TextEncoder().encode('first file\n'.repeat(50));
  const b = new TextEncoder().encode('Ünïcode name');
  const zip = zipArchive([await zipEntry('a.csv', a), await zipEntry('Drone 2 ü.csv', b)], new Date(2026, 10, 29, 13, 45, 30));
  const files = readZip(zip);
  assert.deepEqual(
    files.map(({ name, text }) => [name, text]),
    [
      ['a.csv', 'first file\n'.repeat(50)],
      ['Drone 2 ü.csv', 'Ünïcode name'],
    ],
  );
  assert.equal(files[0].method, 8, 'deflate');
  // The date and the time of the files: 2026-11-29 13:45:30.
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint16(10, true), (13 << 11) | (45 << 5) | 15);
  assert.equal(view.getUint16(12, true), (46 << 9) | (11 << 5) | 29);
});

test('the Skybrush CSV export holds one CSV file per drone and nothing else', async () => {
  const zip = await skybrushCsvZip(plan, 4, new Date(2026, 10, 29));
  const files = readZip(zip);
  assert.deepEqual(
    files.map(({ name }) => name),
    Array.from({ length: plan.count }, (_, drone) => droneFileName(drone)),
  );
  const samples = sampleShow(plan, 4);
  assert.equal(files[7].text, new TextDecoder().decode(skybrushCsv(samples, 7)));
});

test('each export format starts with one of its own frame rates', () => {
  for (const { rates, rate } of Object.values(EXPORT_FORMATS)) assert.ok(rates.includes(rate));
});

test('the grid of a VVIZ file reaches the end of the show', () => {
  assert.deepEqual(gridTimes(1, 4), [0, 250, 500, 750, 1000]);
  assert.deepEqual(gridTimes(1.1, 4), [0, 250, 500, 750, 1000, 1250]);
  assert.deepEqual(gridTimes(0.5, 10), [0, 100, 200, 300, 400, 500]);
});

test('the kept samples leave out a straight run and keep each corner', () => {
  const times = Array.from({ length: 11 }, (_, i) => i * 100);
  const line = (/** @type {number} */ i) => 2 * i;
  assert.deepEqual(keptSamples(times, 1, line, 0.01), [0, 10]);
  const corner = (/** @type {number} */ i) => (i <= 4 ? i : 4 - (i - 4));
  assert.deepEqual(keptSamples(times, 1, corner, 0.01), [0, 4, 10]);
  const still = () => 7;
  assert.deepEqual(keptSamples(times, 1, still, 0), [0, 10]);
  assert.deepEqual(keptSamples([0], 1, still, 0), [0]);
  // Noise: every sample that stays out is within the tolerance of the line between the kept ones.
  let seed = 3;
  const noise = times.map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 3);
  const kept = keptSamples(times, 1, (i) => noise[i], 0.5);
  for (let k = 1; k < kept.length; k++) {
    const [from, to] = [kept[k - 1], kept[k]];
    for (let i = from + 1; i < to; i++) {
      const line = noise[from] + ((noise[to] - noise[from]) * (i - from)) / (to - from);
      assert.ok(Math.abs(line - noise[i]) <= 0.5 + 1e-9);
    }
  }
});

/**
 * Reads a value at a time from samples that a reader joins with straight lines.
 * @param {number[]} times seconds
 * @param {number[][]} values
 * @param {number} time seconds
 */
function lineAt(times, values, time) {
  let i = 0;
  while (i < times.length - 2 && times[i + 1] <= time) i++;
  if (time >= times[times.length - 1]) return values[values.length - 1];
  const share = (time - times[i]) / (times[i + 1] - times[i]);
  return values[i].map((value, axis) => value + (values[i + 1][axis] - value) * share);
}

test('a VVIZ file gives each move and each light within its tolerances, by the rules of the format', () => {
  const colorRate = 20;
  const show = vvizShow(plan, colorRate);
  assert.equal(show.version, '1.0');
  assert.equal(show.defaultPositionRate, VVIZ_POSITION_RATE);
  assert.equal(show.defaultColorRate, colorRate);
  assert.deepEqual(
    show.performances.map(({ id }) => id),
    Array.from({ length: plan.count }, (_, drone) => drone),
  );
  const moves = sampleTimes(plan, gridTimes(plan.total, VVIZ_POSITION_RATE));
  const lights = sampleTimes(plan, gridTimes(plan.total, colorRate));
  for (const drone of [0, 41, plan.count - 1]) {
    const { agentDescription, payloadDescription } = show.performances[drone];
    // The home is the position at the start. Each sample adds its time step and its move.
    let time = 0;
    let at = [agentDescription.homeX, agentDescription.homeY, agentDescription.homeZ];
    const times = [time];
    const places = [at];
    for (const { dx, dy, dz, dt } of agentDescription.agentTraversal) {
      time += dt ?? 1 / VVIZ_POSITION_RATE;
      at = [at[0] + dx, at[1] + dy, at[2] + dz];
      times.push(time);
      places.push(at);
    }
    moves.times.forEach((ms, frame) => {
      const i = (frame * plan.count + drone) * 3;
      // VVIZ axes: X to the right of the audience, Y up, Z away from the audience.
      const expected = [moves.positions[i], moves.positions[i + 2], moves.positions[i + 1]];
      const error = Math.hypot(...lineAt(times, places, ms / 1000).map((value, axis) => value - expected[axis]));
      assert.ok(error <= VVIZ_POSITION_TOLERANCE + 0.009, `drone ${drone} at ${ms} ms: ${error} m`);
    });
    // The first light action is the color at the start. Each one after it adds its frames.
    const [light] = payloadDescription;
    assert.equal(light.type, 'Light');
    let clock = 0;
    const colorTimes = [];
    const colors = [];
    light.payloadActions.forEach(({ r, g, b, frames }, k) => {
      if (k > 0) clock += (frames ?? 1) / colorRate;
      for (const value of [r, g, b]) assert.ok(Number.isInteger(value) && value >= 0 && value <= 255);
      colorTimes.push(clock);
      colors.push([r, g, b]);
    });
    lights.times.forEach((ms, frame) => {
      const i = (frame * plan.count + drone) * 3;
      lineAt(colorTimes, colors, ms / 1000).forEach((value, channel) => {
        assert.ok(Math.abs(value - lights.colors[i + channel]) <= VVIZ_COLOR_TOLERANCE + 1e-9);
      });
    });
    // A steady light needs few actions.
    assert.ok(light.payloadActions.length < lights.times.length / 4);
  }
});

test('the export gives a ZIP file for Skybrush CSV and JSON text for VVIZ', async () => {
  const zip = await exportShow(plan, 'skybrush-csv', 4, new Date(2026, 10, 29));
  assert.ok(zip instanceof Uint8Array);
  const text = await exportShow(plan, 'vviz', 10, new Date(2026, 10, 29));
  assert.equal(typeof text, 'string');
  assert.equal(JSON.parse(/** @type {string} */ (text)).defaultColorRate, 10);
});
