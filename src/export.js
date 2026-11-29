// Export of a show for the software that flies real drones. The first format is the Skybrush
// CSV format: a ZIP file with one CSV file per drone. Skybrush Studio for Blender imports it,
// and makes the compiled show file that Skybrush Live flies. This module is pure: no DOM.

import { lightsAt, positionsAt } from './plan.js';

/** The frame rates that the export offers, frames per second. */
export const EXPORT_FRAME_RATES = [4, 10, 25];
export const DEFAULT_EXPORT_FRAME_RATE = 10;

/** The name of the file that the export for drones saves. */
export const SKYBRUSH_ZIP_NAME = 'show-skybrush-csv.zip';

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
  const { count } = plan;
  const times = frameTimes(plan.total, fps);
  const positions = new Float32Array(times.length * count * 3);
  const colors = new Uint8Array(times.length * count * 3);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const brightness = new Float32Array(count);
  times.forEach((time, frame) => {
    positionsAt(plan, time / 1000, position);
    lightsAt(plan, time / 1000, position, color, brightness);
    positions.set(position, frame * count * 3);
    for (let i = 0; i < count * 3; i++) {
      const value = color[i] * brightness[Math.floor(i / 3)];
      colors[frame * count * 3 + i] = Math.round(255 * Math.min(1, Math.max(0, value)));
    }
  });
  return { count, times, positions, colors };
}

/**
 * A coordinate in meters with centimeter precision, such as -12.05. A value that rounds to zero
 * has no minus sign. Whole centimeters make this faster than `toFixed`, which matters for a large
 * show: 1,000 drones at 25 frames per second give millions of lines.
 * @param {number} value
 */
export function meters(value) {
  const centimeters = Math.round(value * 100);
  const size = Math.abs(centimeters);
  const part = size % 100;
  return `${centimeters < 0 ? '-' : ''}${(size - part) / 100}.${part < 10 ? '0' : ''}${part}`;
}

/**
 * The Skybrush CSV file of one drone: the header line, then one line per frame with the time in
 * milliseconds, the position in meters, and the light color from 0 to 255.
 * @param {ShowSamples} samples
 * @param {number} drone index
 * @returns {string}
 */
export function skybrushCsv(samples, drone) {
  const { count, times, positions, colors } = samples;
  const lines = [SKYBRUSH_CSV_HEADER];
  times.forEach((time, frame) => {
    const at = (frame * count + drone) * 3;
    lines.push(
      `${time},${meters(positions[at])},${meters(positions[at + 1])},${meters(positions[at + 2])},` +
        `${colors[at]},${colors[at + 1]},${colors[at + 2]}`,
    );
  });
  return `${lines.join('\n')}\n`;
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
  const encoder = new TextEncoder();
  /** @type {ZipEntry[]} */
  const files = [];
  // The browser compresses several files at the same time, which is about four times as fast as
  // one after another. Batches keep the text of only a few files in memory.
  for (let first = 0; first < samples.count; first += ZIP_BATCH) {
    const batch = [];
    for (let drone = first; drone < Math.min(samples.count, first + ZIP_BATCH); drone++) {
      batch.push(zipEntry(droneFileName(drone), encoder.encode(skybrushCsv(samples, drone))));
    }
    files.push(...(await Promise.all(batch)));
  }
  return zipArchive(files, date);
}

// The number of files that the export compresses at the same time.
const ZIP_BATCH = 32;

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

/** @type {Uint32Array | null} */
let crcTable = null;

/**
 * The CRC-32 of data, as ZIP files use it (the polynomial 0xEDB88320).
 * @param {Uint8Array} data
 * @returns {number} an unsigned 32-bit number
 */
export function crc32(data) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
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
