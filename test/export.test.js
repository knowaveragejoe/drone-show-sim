import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';

import {
  SKYBRUSH_CSV_HEADER,
  crc32,
  droneFileName,
  frameTimes,
  meters,
  sampleShow,
  skybrushCsv,
  skybrushCsvZip,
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
  const lines = skybrushCsv(samples, 5).trimEnd().split('\n');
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

test('the CRC-32 is the one that ZIP files use', () => {
  // The standard check value of CRC-32.
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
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
  assert.equal(files[7].text, skybrushCsv(samples, 7));
});
