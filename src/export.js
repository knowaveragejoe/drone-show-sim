// Export of a show for the software that flies or shows real drones, in two formats:
// - Skybrush CSV: a ZIP file with one CSV file per drone. Skybrush Studio for Blender imports
//   it, and makes the compiled show file that Skybrush Live flies.
// - VVIZ: one JSON file, the interchange format of Finale 3D, which adds fireworks and music.
// This module is pure: no DOM.

import { lightsAt, positionsAt } from './plan.js';

/**
 * A format of the export for drones.
 * @typedef {object} ExportFormat
 * @property {string} label the name in the dialog
 * @property {string} fileName the name of the file that the export saves
 * @property {string} type the media type of the file
 * @property {number[]} rates the frame rates that the dialog offers, frames per second
 * @property {number} rate the frame rate that the dialog starts with
 * @property {string} about what the file holds, for the dialog
 * @property {string} axes the axes of the file, for the dialog
 */

/** @typedef {'skybrush-csv' | 'vviz'} ExportFormatKey */

/** @type {Record<ExportFormatKey, ExportFormat>} */
export const EXPORT_FORMATS = {
  'skybrush-csv': {
    label: 'Skybrush CSV (.zip)',
    fileName: 'show-skybrush-csv.zip',
    type: 'application/zip',
    rates: [4, 10, 25],
    rate: 10,
    about:
      'A ZIP file with one CSV file per drone, for Skybrush Studio for Blender. Each line gives the time, the position, and the light color of the drone.',
    axes: 'x points to the right of the audience, y away from the audience, and z up, in meters. The middle of the takeoff grid is 0, 0, 0.',
  },
  vviz: {
    label: 'Finale 3D VVIZ (.vviz)',
    fileName: 'show.vviz',
    type: 'application/json',
    rates: [4, 10, 20],
    rate: 20,
    about:
      'A VVIZ file for Finale 3D, which adds fireworks and music to a drone show. It gives the position of each drone 10 times each second, and its light at the frame rate. A straight move or a steady color takes one sample.',
    axes: 'As VVIZ defines them: X points to the right of the audience, Y up, and Z away from the audience, in meters. The middle of the takeoff grid is 0, 0, 0.',
  },
};

/**
 * Makes the file of an export for drones.
 * @param {import('./plan.js').Plan} plan
 * @param {ExportFormatKey} format
 * @param {number} rate frames per second
 * @param {Date} date the time of the files in a ZIP file
 * @returns {Promise<Uint8Array<ArrayBuffer> | string>}
 */
export async function exportShow(plan, format, rate, date) {
  return format === 'vviz' ? JSON.stringify(vvizShow(plan, rate)) : skybrushCsvZip(plan, rate, date);
}

/** The first line of each Skybrush CSV file. The Skybrush importer skips it. */
export const SKYBRUSH_CSV_HEADER = 'Time [msec],x [m],y [m],z [m],Red,Green,Blue';

/**
 * The show at fixed times: the position and the light color of each drone at each frame.
 * @typedef {object} ShowSamples
 * @property {number} count number of drones
 * @property {number[]} times milliseconds from the start of the show, one per frame
 * @property {Float32Array} positions xyz in meters, per frame and then per drone
 * @property {Uint8Array} colors red, green, and blue from 0 to 255, per frame and then per drone
 */

/**
 * The frame times of a show, in whole milliseconds: one frame each 1 ÷ `fps` seconds from the
 * start, and one at the end of the show when the last frame comes before it.
 * @param {number} total length of the show, seconds
 * @param {number} fps frames per second
 * @returns {number[]} milliseconds, increasing
 */
export function frameTimes(total, fps) {
  const end = Math.round(total * 1000);
  const times = [];
  for (let frame = 0; ; frame++) {
    const time = Math.round((frame * 1000) / fps);
    if (time > end) break;
    times.push(time);
  }
  if (times[times.length - 1] < end) times.push(end);
  return times;
}

/**
 * Samples the show at a frame rate. The light of a drone is its color times its brightness,
 * as the 3D view draws it, and at most full brightness: a real light has no more. A dark drone
 * gives 0, 0, 0.
 * @param {import('./plan.js').Plan} plan
 * @param {number} fps frames per second
 * @returns {ShowSamples}
 */
export function sampleShow(plan, fps) {
  return sampleTimes(plan, frameTimes(plan.total, fps));
}

/**
 * Samples the show at given times. A time after the end of the show gives the end.
 * @param {import('./plan.js').Plan} plan
 * @param {number[]} times milliseconds from the start of the show
 * @returns {ShowSamples}
 */
export function sampleTimes(plan, times) {
  const { count } = plan;
  const positions = new Float32Array(times.length * count * 3);
  const colors = new Uint8Array(times.length * count * 3);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const brightness = new Float32Array(count);
  times.forEach((time, frame) => {
    const seconds = Math.min(time / 1000, plan.total);
    positionsAt(plan, seconds, position);
    lightsAt(plan, seconds, position, color, brightness);
    positions.set(position, frame * count * 3);
    const at = frame * count * 3;
    for (let drone = 0; drone < count; drone++) {
      const light = brightness[drone];
      for (let i = drone * 3; i < drone * 3 + 3; i++) {
        colors[at + i] = Math.round(255 * Math.min(1, Math.max(0, color[i] * light)));
      }
    }
  });
  return { count, times, positions, colors };
}

/**
 * A coordinate in meters with centimeter precision, such as -12.05. A value that rounds to zero
 * has no minus sign. The CSV files write the same text with `writeMeters`.
 * @param {number} value
 */
export function meters(value) {
  const centimeters = Math.round(value * 100);
  const size = Math.abs(centimeters);
  const part = size % 100;
  return `${centimeters < 0 ? '-' : ''}${(size - part) / 100}.${part < 10 ? '0' : ''}${part}`;
}

// The characters of a CSV line, as bytes.
const COMMA = 0x2c;
const NEWLINE = 0x0a;
const MINUS = 0x2d;
const DOT = 0x2e;
const ZERO = 0x30;
// Room for one CSV line, bytes. Seven numbers of up to 24 characters each, with their commas,
// fit with room to spare.
const CSV_LINE_ROOM = 256;
// Below this, `writeInteger` writes the digits itself. A larger number is not a position or a
// time of a real show; it gets the text that JavaScript gives it.
const PLAIN_DIGITS_LIMIT = 1e15;

/**
 * Writes a whole number that is not negative, as text, into bytes.
 * @param {Uint8Array} out
 * @param {number} at the place of the first byte
 * @param {number} value
 * @returns {number} the place after the last byte
 */
function writeInteger(out, at, value) {
  if (!(value < PLAIN_DIGITS_LIMIT)) {
    const text = String(value);
    for (let i = 0; i < text.length; i++) out[at++] = text.charCodeAt(i);
    return at;
  }
  let digits = 1;
  for (let rest = value; rest >= 10; rest = Math.floor(rest / 10)) digits++;
  for (let i = digits - 1, rest = value; i >= 0; i--, rest = Math.floor(rest / 10)) out[at + i] = ZERO + (rest % 10);
  return at + digits;
}

/**
 * Writes a coordinate into bytes, with the same text as `meters`.
 * @param {Uint8Array} out
 * @param {number} at the place of the first byte
 * @param {number} value meters
 * @returns {number} the place after the last byte
 */
function writeMeters(out, at, value) {
  const centimeters = Math.round(value * 100);
  const size = Math.abs(centimeters);
  const part = size % 100;
  if (centimeters < 0) out[at++] = MINUS;
  at = writeInteger(out, at, (size - part) / 100);
  out[at++] = DOT;
  out[at++] = ZERO + Math.floor(part / 10);
  out[at++] = ZERO + (part % 10);
  return at;
}

/**
 * The Skybrush CSV file of one drone: the header line, then one line per frame with the time in
 * milliseconds, the position in meters, and the light color from 0 to 255. The text is ASCII,
 * so the function writes its bytes directly: a large show has millions of lines, and this is
 * several times as fast as text that a ZIP file must then encode.
 * @param {ShowSamples} samples
 * @param {number} drone index
 * @returns {Uint8Array<ArrayBuffer>} the text of the file, one byte per character
 */
export function skybrushCsv(samples, drone) {
  const { count, times, positions, colors } = samples;
  let out = new Uint8Array(SKYBRUSH_CSV_HEADER.length + 1 + times.length * 48);
  let at = 0;
  for (let i = 0; i < SKYBRUSH_CSV_HEADER.length; i++) out[at++] = SKYBRUSH_CSV_HEADER.charCodeAt(i);
  out[at++] = NEWLINE;
  for (let frame = 0; frame < times.length; frame++) {
    if (at + CSV_LINE_ROOM > out.length) {
      const grown = new Uint8Array(out.length * 2 + CSV_LINE_ROOM);
      grown.set(out.subarray(0, at));
      out = grown;
    }
    const p = (frame * count + drone) * 3;
    at = writeInteger(out, at, times[frame]);
    out[at++] = COMMA;
    at = writeMeters(out, at, positions[p]);
    out[at++] = COMMA;
    at = writeMeters(out, at, positions[p + 1]);
    out[at++] = COMMA;
    at = writeMeters(out, at, positions[p + 2]);
    out[at++] = COMMA;
    at = writeInteger(out, at, colors[p]);
    out[at++] = COMMA;
    at = writeInteger(out, at, colors[p + 1]);
    out[at++] = COMMA;
    at = writeInteger(out, at, colors[p + 2]);
    out[at++] = NEWLINE;
  }
  // A view of the bytes, not a copy: the ZIP file copies them once more anyway.
  return out.subarray(0, at);
}

/**
 * The name of the file of a drone in the ZIP file. The Skybrush importer names each drone after
 * its file. The numbers start at 1, as in the drone list.
 * @param {number} drone index
 */
export function droneFileName(drone) {
  return `Drone ${drone + 1}.csv`;
}

/**
 * Makes the Skybrush CSV export of a show: a ZIP file with one CSV file per drone and no other
 * file, because the Skybrush importer reads each file in it as a drone.
 * @param {import('./plan.js').Plan} plan
 * @param {number} fps frames per second
 * @param {Date} date the time of the files in the ZIP file
 * @returns {Promise<Uint8Array<ArrayBuffer>>}
 */
export async function skybrushCsvZip(plan, fps, date) {
  const samples = sampleShow(plan, fps);
  /** @type {ZipEntry[]} */
  const files = [];
  // The browser compresses several files at the same time, which is about four times as fast as
  // one after another. Batches keep the text of only a few files in memory.
  for (let first = 0; first < samples.count; first += ZIP_BATCH) {
    const batch = [];
    for (let drone = first; drone < Math.min(samples.count, first + ZIP_BATCH); drone++) {
      batch.push(zipEntry(droneFileName(drone), skybrushCsv(samples, drone)));
    }
    files.push(...(await Promise.all(batch)));
  }
  return zipArchive(files, date);
}

// The number of files that the export compresses at the same time.
const ZIP_BATCH = 32;

// VVIZ -------------------------------------------------------------------------------------

/** A VVIZ file gives the position of each drone this many times each second, as Finale 3D recommends at most. */
export const VVIZ_POSITION_RATE = 10;
// A position that the file leaves out is at most this far from the straight line that the
// reader draws between two samples, meters.
export const VVIZ_POSITION_TOLERANCE = 0.02;
// A light color that the file leaves out differs by at most this much in each channel, of 255.
export const VVIZ_COLOR_TOLERANCE = 1;

/**
 * Times on a fixed grid from the start of the show to its end or the first grid time after it.
 * A VVIZ sample with no time step comes one grid step after the one before it.
 * @param {number} total length of the show, seconds
 * @param {number} rate samples per second
 * @returns {number[]} milliseconds
 */
export function gridTimes(total, rate) {
  const last = Math.ceil(total * rate - 1e-9);
  return Array.from({ length: last + 1 }, (_, step) => Math.round((step * 1000) / rate));
}

/**
 * Picks the samples that a reader needs when it draws straight lines between them: the first,
 * the last, and as few as possible between them. A sample stays out only when the straight
 * line between the two kept samples around it passes within `tolerance` of it, in each
 * dimension. The test is the swinging door test: from the last kept sample, a range of slopes
 * stays open while each sample after it is within the tolerance, so each sample costs constant
 * work.
 * @param {number[]} times milliseconds, increasing
 * @param {number} dimensions number of values per sample
 * @param {(index: number, dimension: number) => number} value
 * @param {number} tolerance largest distance from the line in each dimension
 * @returns {number[]} indices of the samples to keep, increasing
 */
export function keptSamples(times, dimensions, value, tolerance) {
  const kept = [0];
  if (times.length < 2) return kept;
  const low = new Float64Array(dimensions);
  const high = new Float64Array(dimensions);
  low.fill(-Infinity);
  high.fill(Infinity);
  let anchor = 0;
  for (let index = 1; index < times.length; index++) {
    // Does the line from the anchor to this sample pass every sample between them?
    const span = times[index] - times[anchor];
    let fits = true;
    for (let dimension = 0; dimension < dimensions && fits; dimension++) {
      const slope = (value(index, dimension) - value(anchor, dimension)) / span;
      fits = slope >= low[dimension] && slope <= high[dimension];
    }
    if (!fits) {
      // The sample before this one ends the line, and starts the next one.
      anchor = index - 1;
      kept.push(anchor);
      low.fill(-Infinity);
      high.fill(Infinity);
    }
    // This sample now lies between the anchor and the next end, so it narrows the slopes.
    const gap = times[index] - times[anchor];
    for (let dimension = 0; dimension < dimensions; dimension++) {
      const rise = value(index, dimension) - value(anchor, dimension);
      low[dimension] = Math.max(low[dimension], (rise - tolerance) / gap);
      high[dimension] = Math.min(high[dimension], (rise + tolerance) / gap);
    }
  }
  if (kept[kept.length - 1] !== times.length - 1) kept.push(times.length - 1);
  return kept;
}

/**
 * A number in meters rounded to centimeters, for a VVIZ file.
 * @param {number} value
 */
function centimeters(value) {
  return Math.round(value * 100) / 100;
}

/**
 * The move of one drone in a VVIZ file: its home, which is its position at the start, and then
 * the change of its position from each sample to the next. A sample has a time step `dt` in
 * seconds only when the step is more than one grid step. Each change counts from the rounded
 * position of the sample before, so the rounding does not add up over the show.
 * @param {ShowSamples} samples on the grid of the position rate
 * @param {number} drone index
 */
function vvizMove(samples, drone) {
  const { count, times, positions } = samples;
  /** @param {number} frame @param {number} axis */
  const value = (frame, axis) => positions[(frame * count + drone) * 3 + VVIZ_AXES[axis]];
  // A tolerance in each axis that keeps the distance within the position tolerance.
  const kept = keptSamples(times, 3, value, VVIZ_POSITION_TOLERANCE / Math.sqrt(3));
  const home = [centimeters(value(0, 0)), centimeters(value(0, 1)), centimeters(value(0, 2))];
  const at = [...home];
  const traversal = [];
  for (let k = 1; k < kept.length; k++) {
    const from = kept[k - 1];
    const to = kept[k];
    const dx = centimeters(centimeters(value(to, 0)) - at[0]);
    const dy = centimeters(centimeters(value(to, 1)) - at[1]);
    const dz = centimeters(centimeters(value(to, 2)) - at[2]);
    /** @type {{dx: number, dy: number, dz: number, dt?: number}} */
    const sample = { dx, dy, dz };
    if (to - from > 1) sample.dt = (times[to] - times[from]) / 1000;
    traversal.push(sample);
    at[0] += dx;
    at[1] += dy;
    at[2] += dz;
  }
  return { homeX: home[0], homeY: home[1], homeZ: home[2], agentTraversal: traversal };
}

// The axis of the simulator for each VVIZ axis: X to the right of the audience (x), Y up (z),
// and Z away from the audience (y).
const VVIZ_AXES = [0, 2, 1];

/**
 * The light of one drone in a VVIZ file: its color at the start, and then its color at each
 * sample. A sample has a step `frames` only when the step is more than one frame of the color
 * rate.
 * @param {ShowSamples} samples on the grid of the color rate
 * @param {number} drone index
 */
function vvizLight(samples, drone) {
  const { count, times, colors } = samples;
  /** @param {number} frame @param {number} channel */
  const value = (frame, channel) => colors[(frame * count + drone) * 3 + channel];
  const kept = keptSamples(times, 3, value, VVIZ_COLOR_TOLERANCE);
  return kept.map((frame, k) => {
    /** @type {{r: number, g: number, b: number, frames?: number}} */
    const action = { r: value(frame, 0), g: value(frame, 1), b: value(frame, 2) };
    if (k > 0 && frame - kept[k - 1] > 1) action.frames = frame - kept[k - 1];
    return action;
  });
}

/**
 * The VVIZ form of a show: one performance per drone, with its move and its light. The ids
 * start at 0, as in the example files of the format.
 * @param {import('./plan.js').Plan} plan
 * @param {number} colorRate light samples per second
 */
export function vvizShow(plan, colorRate) {
  const moves = sampleTimes(plan, gridTimes(plan.total, VVIZ_POSITION_RATE));
  const lights = sampleTimes(plan, gridTimes(plan.total, colorRate));
  const performances = [];
  for (let drone = 0; drone < plan.count; drone++) {
    performances.push({
      id: drone,
      agentDescription: vvizMove(moves, drone),
      payloadDescription: [{ id: 0, type: 'Light', payloadActions: vvizLight(lights, drone) }],
    });
  }
  return {
    version: '1.0',
    performanceName: 'Drone show simulator',
    defaultPositionRate: VVIZ_POSITION_RATE,
    defaultColorRate: colorRate,
    timeOffsetSecs: 0,
    performances,
  };
}

// A ZIP file -------------------------------------------------------------------------------

/**
 * One file in a ZIP file, ready to write.
 * @typedef {object} ZipEntry
 * @property {Uint8Array<ArrayBuffer>} name the file name in UTF-8
 * @property {number} crc CRC-32 of the data
 * @property {number} size length of the data, bytes
 * @property {number} method 8 for deflate, 0 for data that is stored as it is
 * @property {Uint8Array<ArrayBuffer>} body the data as the ZIP file holds it
 */

/** Eight tables of 256 values each, for `crc32`. @type {Int32Array | null} */
let crcTables = null;

/**
 * The CRC-32 of data, as ZIP files use it (the polynomial 0xEDB88320). It reads eight bytes at a
 * time with eight tables (slicing by 8), which is several times as fast as one byte at a time.
 * @param {Uint8Array} data
 * @returns {number} an unsigned 32-bit number
 */
export function crc32(data) {
  if (!crcTables) {
    crcTables = new Int32Array(8 * 256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTables[n] = c;
    }
    // Table k gives the change of a byte that is k more bytes back.
    for (let k = 1; k < 8; k++) {
      for (let n = 0; n < 256; n++) {
        const c = crcTables[(k - 1) * 256 + n];
        crcTables[k * 256 + n] = (c >>> 8) ^ crcTables[c & 0xff];
      }
    }
  }
  const t = crcTables;
  let crc = -1;
  let i = 0;
  for (const end = data.length - 7; i < end; i += 8) {
    const low = crc ^ (data[i] | (data[i + 1] << 8) | (data[i + 2] << 16) | (data[i + 3] << 24));
    crc =
      t[1792 + (low & 0xff)] ^
      t[1536 + ((low >>> 8) & 0xff)] ^
      t[1280 + ((low >>> 16) & 0xff)] ^
      t[1024 + (low >>> 24)] ^
      t[768 + data[i + 4]] ^
      t[512 + data[i + 5]] ^
      t[256 + data[i + 6]] ^
      t[data[i + 7]];
  }
  for (; i < data.length; i++) crc = t[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return ~crc >>> 0;
}

/**
 * Prepares one file for a ZIP file. The data is compressed with deflate when the browser can,
 * else it is stored as it is.
 * @param {string} name
 * @param {Uint8Array<ArrayBuffer>} data
 * @returns {Promise<ZipEntry>}
 */
export async function zipEntry(name, data) {
  const entry = { name: new TextEncoder().encode(name), crc: crc32(data), size: data.length };
  if (typeof CompressionStream !== 'function') return { ...entry, method: 0, body: data };
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const body = new Uint8Array(await new Response(stream).arrayBuffer());
  return { ...entry, method: 8, body };
}

/**
 * The date and the time in the form that ZIP files use: local time, in 2-second steps, from 1980.
 * @param {Date} date
 * @returns {{time: number, day: number}}
 */
function dosTime(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * Writes a ZIP file: a local header and the data of each file, then the central directory,
 * then the end record. File names are UTF-8 (flag bit 11). The file has no ZIP64 parts, so it
 * holds at most 65,535 files and 4 GB.
 * @param {ZipEntry[]} entries
 * @param {Date} date
 * @returns {Uint8Array<ArrayBuffer>}
 */
export function zipArchive(entries, date) {
  const { time, day } = dosTime(date);
  const UTF8 = 0x0800;
  const local = entries.reduce((total, entry) => total + 30 + entry.name.length + entry.body.length, 0);
  const central = entries.reduce((total, entry) => total + 46 + entry.name.length, 0);
  const out = new Uint8Array(local + central + 22);
  const view = new DataView(out.buffer);
  let at = 0;
  const offsets = entries.map((entry) => {
    const start = at;
    view.setUint32(at, 0x04034b50, true);
    view.setUint16(at + 4, 20, true);
    view.setUint16(at + 6, UTF8, true);
    view.setUint16(at + 8, entry.method, true);
    view.setUint16(at + 10, time, true);
    view.setUint16(at + 12, day, true);
    view.setUint32(at + 14, entry.crc, true);
    view.setUint32(at + 18, entry.body.length, true);
    view.setUint32(at + 22, entry.size, true);
    view.setUint16(at + 26, entry.name.length, true);
    view.setUint16(at + 28, 0, true);
    out.set(entry.name, at + 30);
    out.set(entry.body, at + 30 + entry.name.length);
    at += 30 + entry.name.length + entry.body.length;
    return start;
  });
  const centralStart = at;
  entries.forEach((entry, index) => {
    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, 20, true);
    view.setUint16(at + 6, 20, true);
    view.setUint16(at + 8, UTF8, true);
    view.setUint16(at + 10, entry.method, true);
    view.setUint16(at + 12, time, true);
    view.setUint16(at + 14, day, true);
    view.setUint32(at + 16, entry.crc, true);
    view.setUint32(at + 20, entry.body.length, true);
    view.setUint32(at + 24, entry.size, true);
    view.setUint16(at + 28, entry.name.length, true);
    // Extra field, comment, disk, and attributes: all 0.
    view.setUint32(at + 42, offsets[index], true);
    out.set(entry.name, at + 46);
    at += 46 + entry.name.length;
  });
  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, entries.length, true);
  view.setUint16(at + 10, entries.length, true);
  view.setUint32(at + 12, at - centralStart, true);
  view.setUint32(at + 16, centralStart, true);
  return out;
}
