// Orbit camera. The camera circles a target point. World Z is up.

import { lookAt, multiply, perspective } from './mat4.js';

/**
 * @typedef {object} Camera
 * @property {number[]} target point that the camera looks at, meters
 * @property {number} distance from the target to the eye, meters
 * @property {number} azimuth radians; 0 puts the eye on the audience side (negative Y)
 * @property {number} elevation radians; positive puts the eye above the target
 * @property {number} fovY vertical field of view, radians
 */

const MIN_DISTANCE = 2;
const MAX_DISTANCE = 3000;
const MAX_ELEVATION = (89 * Math.PI) / 180;
// The eye stays above the ground.
const MIN_EYE_HEIGHT = 0.3;

// The front row of the audience stands this far in front of the takeoff grid, meters.
export const AUDIENCE_DISTANCE = 150;
// The audience seat: the place in the crowd where the Audience view and Showtime put the
// camera. It is at eye height, this far behind the front row, so heads show in front of it.
const SEAT_BEHIND_FRONT = 10;
const AUDIENCE_EYE_HEIGHT = 1.7;
export const AUDIENCE_SEAT = [0, -(AUDIENCE_DISTANCE + SEAT_BEHIND_FRONT), AUDIENCE_EYE_HEIGHT];

const DEGREE = Math.PI / 180;
// A shot from the audience seat shows this much ground below the horizon, when the show
// leaves room for it: the heads of the crowd and the field.
const GROUND_BELOW_HORIZON = 3 * DEGREE;
// A shot keeps this share of the view free at each edge.
const SHOT_MARGIN = 0.08;
// Showtime zooms between these fields of view, radians.
export const SHOWTIME_MIN_FOV = 30 * DEGREE;
export const SHOWTIME_MAX_FOV = 75 * DEGREE;
// The Showtime camera eases to a new shot: it closes 63 percent (1 - 1/e) of the gap in
// this many seconds.
const SHOT_EASE_SECONDS = 1.2;

/** @returns {Camera} */
export function createCamera() {
  return {
    target: [0, 0, 45],
    distance: 240,
    azimuth: (30 * Math.PI) / 180,
    elevation: (10 * Math.PI) / 180,
    fovY: (50 * Math.PI) / 180,
  };
}

/**
 * @param {Camera} camera
 * @returns {Camera} a copy that does not share the target list
 */
export function copyCamera(camera) {
  return { ...camera, target: [...camera.target] };
}

/**
 * @param {Camera} camera
 * @returns {number[]} eye position
 */
export function cameraEye(camera) {
  const horizontal = Math.cos(camera.elevation) * camera.distance;
  return [
    camera.target[0] + horizontal * Math.sin(camera.azimuth),
    camera.target[1] - horizontal * Math.cos(camera.azimuth),
    camera.target[2] + Math.sin(camera.elevation) * camera.distance,
  ];
}

/**
 * @param {Camera} camera
 * @param {number} aspect canvas width ÷ height
 * @param {Float32Array} out
 */
export function viewProjection(camera, aspect, out) {
  const view = lookAt(new Float32Array(16), cameraEye(camera), camera.target);
  perspective(out, camera.fovY, aspect, 0.5, 10000);
  return multiply(out, out, view);
}

/**
 * Screen pixels that 1 meter covers at a distance of 1 meter.
 * @param {Camera} camera
 * @param {number} heightPixels
 */
export function pixelsPerMeter(camera, heightPixels) {
  return heightPixels / (2 * Math.tan(camera.fovY / 2));
}

/**
 * Where the camera looks from the audience seat.
 * @typedef {object} Shot
 * @property {number} yaw radians; 0 looks toward positive Y, a positive yaw turns toward positive X
 * @property {number} pitch radians; a positive pitch looks up
 * @property {number} fovY vertical field of view, radians
 */

/**
 * Finds the shot from the audience seat that shows all the given points.
 *
 * The shot looks at the middle of the points from left to right. When the points leave room,
 * the bottom of the view shows a little ground below the horizon, and the spare room goes
 * above the points, as a person in the crowd sees a show. The field of view grows from
 * `minFov` until the points fit, up to `maxFov`. When the points do not fit with the ground,
 * the ground goes out of the view. When they do not fit at all, the shot aims at their middle.
 * @param {ArrayLike<number>[]} pointSets lists of points, xyz per point
 * @param {number} aspect view width ÷ height
 * @param {number} minFov radians
 * @param {number} maxFov radians
 * @returns {Shot}
 */
export function audienceShot(pointSets, aspect, minFov, maxFov) {
  const [ex, ey, ez] = AUDIENCE_SEAT;
  let left = Infinity;
  let right = -Infinity;
  let low = Infinity;
  let high = -Infinity;
  for (const points of pointSets) {
    for (let i = 0; i + 2 < points.length; i += 3) {
      const dx = points[i] - ex;
      const dy = points[i + 1] - ey;
      const yaw = Math.atan2(dx, dy);
      const elevation = Math.atan2(points[i + 2] - ez, Math.hypot(dx, dy));
      left = Math.min(left, yaw);
      right = Math.max(right, yaw);
      low = Math.min(low, elevation);
      high = Math.max(high, elevation);
    }
  }
  if (!Number.isFinite(low)) return { yaw: 0, pitch: minFov / 2 - GROUND_BELOW_HORIZON, fovY: minFov };

  const yaw = (left + right) / 2;
  const free = 1 - 2 * SHOT_MARGIN;
  // The vertical field of view that the width of the points needs.
  const halfWidth = Math.min((right - left) / 2 / free, 80 * DEGREE);
  const widthFov = 2 * Math.atan(Math.tan(halfWidth) / aspect);
  const fovFor = (/** @type {number} */ bottom) => Math.max(minFov, widthFov, (high - bottom) / free);

  let bottom = Math.min(low, -GROUND_BELOW_HORIZON);
  if (fovFor(bottom) > maxFov) bottom = low;
  let fovY = Math.min(maxFov, fovFor(bottom));
  // The bottom edge of the view sits one margin below `bottom`.
  let pitch = bottom - SHOT_MARGIN * fovY + fovY / 2;
  if ((high - low) / free > fovY) pitch = (low + high) / 2;

  // The angles above are exact only in the middle of the view. Near its edges a perspective
  // view shows a point a little higher or lower. Grow the view until every point fits.
  const needed = shotExtent(pointSets, yaw, pitch, aspect) / free;
  fovY = Math.min(maxFov, Math.max(fovY, 2 * Math.atan(needed)));
  return { yaw, pitch, fovY };
}

/**
 * How far from the middle of a view the points reach, as the tangent of the vertical
 * half angle that holds them.
 * @param {ArrayLike<number>[]} pointSets lists of points, xyz per point
 * @param {number} yaw radians
 * @param {number} pitch radians
 * @param {number} aspect view width ÷ height
 * @returns {number}
 */
function shotExtent(pointSets, yaw, pitch, aspect) {
  const [ex, ey, ez] = AUDIENCE_SEAT;
  const forward = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const right = [Math.cos(yaw), -Math.sin(yaw), 0];
  const up = [-Math.sin(yaw) * Math.sin(pitch), -Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch)];
  let extent = 0;
  for (const points of pointSets) {
    for (let i = 0; i + 2 < points.length; i += 3) {
      const dx = points[i] - ex;
      const dy = points[i + 1] - ey;
      const dz = points[i + 2] - ez;
      const depth = dx * forward[0] + dy * forward[1] + dz * forward[2];
      if (depth <= 0) continue;
      const across = Math.abs(dx * right[0] + dy * right[1]) / depth / aspect;
      const above = Math.abs(dx * up[0] + dy * up[1] + dz * up[2]) / depth;
      extent = Math.max(extent, across, above);
    }
  }
  return extent;
}

/**
 * Moves a shot part of the way to a new shot. The step depends on the time only, not on the
 * number of frames in that time.
 * @param {Shot} current
 * @param {Shot} target
 * @param {number} seconds time since the last frame
 * @returns {Shot}
 */
export function easeShot(current, target, seconds) {
  const share = 1 - Math.exp(-seconds / SHOT_EASE_SECONDS);
  return {
    yaw: current.yaw + (target.yaw - current.yaw) * share,
    pitch: current.pitch + (target.pitch - current.pitch) * share,
    fovY: current.fovY + (target.fovY - current.fovY) * share,
  };
}

/**
 * Puts the camera at the audience seat with a shot. The orbit target goes on the line of
 * sight, at a given distance, so that an orbit after the shot turns about that point.
 * @param {Camera} camera
 * @param {Shot} shot
 * @param {number} distance meters from the seat to the orbit target
 */
export function aimFromSeat(camera, { yaw, pitch, fovY }, distance) {
  const [x, y, z] = AUDIENCE_SEAT;
  camera.target = [
    x + distance * Math.sin(yaw) * Math.cos(pitch),
    y + distance * Math.cos(yaw) * Math.cos(pitch),
    z + distance * Math.sin(pitch),
  ];
  camera.distance = distance;
  // The eye is on the other side of the target: an eye below the target looks up.
  camera.azimuth = -yaw;
  camera.elevation = -pitch;
  camera.fovY = fovY;
}

/**
 * Puts the camera at the audience seat and aims it at a formation. The field of view does
 * not change. The orbit target is the middle of the formation.
 * @param {Camera} camera
 * @param {ArrayLike<number>} points the targets of the formation, xyz per target
 * @param {number} aspect view width ÷ height
 */
export function setAudienceView(camera, points, aspect) {
  const shot = audienceShot([points], aspect, camera.fovY, camera.fovY);
  let x = 0;
  let y = 0;
  let z = 0;
  const count = points.length / 3;
  for (let i = 0; i < points.length; i += 3) {
    x += points[i] / count;
    y += points[i + 1] / count;
    z += points[i + 2] / count;
  }
  const [sx, sy, sz] = AUDIENCE_SEAT;
  aimFromSeat(camera, shot, Math.max(MIN_DISTANCE, Math.hypot(x - sx, y - sy, z - sz)));
}

/**
 * Projects points as a person at the audience seat sees them, when the person looks at the
 * middle of the points. Each point gets its place across the view (positive to the right) and
 * up the view (positive up), as the tangent of its angle from the line of sight. The storyboard
 * draws a small picture of each formation from these places.
 * @param {ArrayLike<number>} points xyz per point
 * @param {number} count number of points
 * @param {Float32Array} out across and up per point; NaN for a point that is not in front of
 *   the seat
 * @returns {Float32Array} out
 */
export function seatView(points, count, out) {
  if (count === 0) return out;
  const [ex, ey, ez] = AUDIENCE_SEAT;
  let mx = 0;
  let my = 0;
  let mz = 0;
  for (let i = 0; i < count * 3; i += 3) {
    mx += points[i];
    my += points[i + 1];
    mz += points[i + 2];
  }
  const cx = mx / count - ex;
  const cy = my / count - ey;
  const cz = mz / count - ez;
  const yaw = Math.atan2(cx, cy);
  const pitch = Math.atan2(cz, Math.hypot(cx, cy));
  const forward = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const right = [Math.cos(yaw), -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), -Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch)];
  for (let drone = 0; drone < count; drone++) {
    const dx = points[drone * 3] - ex;
    const dy = points[drone * 3 + 1] - ey;
    const dz = points[drone * 3 + 2] - ez;
    const depth = dx * forward[0] + dy * forward[1] + dz * forward[2];
    if (depth <= 0) {
      out[drone * 2] = NaN;
      out[drone * 2 + 1] = NaN;
      continue;
    }
    out[drone * 2] = (dx * right[0] + dy * right[1]) / depth;
    out[drone * 2 + 1] = (dx * up[0] + dy * up[1] + dz * up[2]) / depth;
  }
  return out;
}

/**
 * The axes of the camera in world space, for a shader that draws the sky and the ground.
 * @param {Camera} camera
 * @returns {{eye: number[], forward: number[], right: number[], up: number[], tanHalfFovY: number}}
 */
export function cameraAxes(camera) {
  const eye = cameraEye(camera);
  const forward = camera.target.map((value, axis) => (value - eye[axis]) / camera.distance);
  // The camera never rolls, so its right axis is horizontal.
  const length = Math.hypot(forward[0], forward[1]) || 1;
  const right = [forward[1] / length, -forward[0] / length, 0];
  const up = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  return { eye, forward, right, up, tanHalfFovY: Math.tan(camera.fovY / 2) };
}

// When the camera frames a show, the formations fill this share of the view height or less.
const FRAME_FILL = 0.75;

/**
 * Aims the camera at the formations of a show, from the start direction. The camera aims at
 * the middle between the lowest bottom and the highest top of the formations. It stays at the
 * start distance, or moves back until that span fills `FRAME_FILL` of the view height.
 * @param {Camera} camera
 * @param {{centerHeight: number, size: number}[]} formations
 */
export function frameShow(camera, formations) {
  let bottom = Infinity;
  let top = -Infinity;
  for (const { centerHeight, size } of formations) {
    bottom = Math.min(bottom, centerHeight - size / 2);
    top = Math.max(top, centerHeight + size / 2);
  }
  const start = createCamera();
  camera.target = [0, 0, (bottom + top) / 2];
  camera.azimuth = start.azimuth;
  camera.elevation = start.elevation;
  const fitDistance = (top - bottom) / FRAME_FILL / (2 * Math.tan(camera.fovY / 2));
  camera.distance = Math.max(start.distance, fitDistance);
  clampCamera(camera);
}

/**
 * The views of the View menu that look at a formation from one fixed direction.
 * @typedef {'front' | 'side' | 'top'} FixedView
 */

/** The direction of each fixed view: the azimuth and the elevation of the eye, radians. */
const FIXED_VIEWS = {
  // From the audience side, level with the middle of the formation.
  front: { azimuth: 0, elevation: 0 },
  // From the right, as the audience sees it, level with the middle of the formation.
  side: { azimuth: Math.PI / 2, elevation: 0 },
  // From above. The audience side is at the bottom of the view.
  top: { azimuth: 0, elevation: MAX_ELEVATION },
};

/**
 * The axes of a camera that looks from a direction.
 * @param {number} azimuth radians
 * @param {number} elevation radians
 * @returns {{right: number[], up: number[], forward: number[]}} unit vectors; forward goes from the eye to the target
 */
function viewAxes(azimuth, elevation) {
  const cosE = Math.cos(elevation);
  const sinE = Math.sin(elevation);
  const cosA = Math.cos(azimuth);
  const sinA = Math.sin(azimuth);
  return {
    right: [cosA, sinA, 0],
    up: [-sinA * sinE, cosA * sinE, cosE],
    forward: [-sinA * cosE, cosA * cosE, -sinE],
  };
}

/**
 * Aims the camera at a formation from a fixed direction. The camera aims at the middle of the
 * box around the targets. It stands back until every target fits in `FRAME_FILL` of the view
 * width and of the view height. The field of view does not change.
 * @param {Camera} camera
 * @param {FixedView} view
 * @param {ArrayLike<number>} points the targets of the formation, xyz per target
 * @param {number} aspect view width ÷ height
 */
export function setFixedView(camera, view, points, aspect) {
  const { azimuth, elevation } = FIXED_VIEWS[view];
  frameFrom(camera, azimuth, elevation, points, aspect);
}

/**
 * Aims the camera at a formation from the direction that it looks now, for the Focus key. The
 * formation fills the view as in a fixed view.
 * @param {Camera} camera
 * @param {ArrayLike<number>} points the targets of the formation, xyz per target
 * @param {number} aspect view width ÷ height
 */
export function setFocusView(camera, points, aspect) {
  frameFrom(camera, camera.azimuth, camera.elevation, points, aspect);
}

// A focus on one drone shows this much of the scene around it: the height of the view at the
// drone, meters.
const DRONE_FOCUS_SPAN = 30;

/**
 * Aims the camera at one drone from the direction that it looks now, for the Focus key and a
 * double-click on a drone. The camera comes close enough that the view is `DRONE_FOCUS_SPAN`
 * high at the drone. A camera that is closer already keeps its distance.
 * @param {Camera} camera
 * @param {ArrayLike<number>} point position of the drone, xyz
 */
export function setDroneFocus(camera, point) {
  camera.target = [point[0], point[1], point[2]];
  camera.distance = Math.min(camera.distance, DRONE_FOCUS_SPAN / (2 * Math.tan(camera.fovY / 2)));
  clampCamera(camera);
}

/**
 * Aims the camera at points from a direction. The camera aims at the middle of the box around
 * the points. It stands back until every point fits in `FRAME_FILL` of the view width and of
 * the view height. The field of view does not change.
 * @param {Camera} camera
 * @param {number} azimuth radians
 * @param {number} elevation radians
 * @param {ArrayLike<number>} points xyz per point
 * @param {number} aspect view width ÷ height
 */
function frameFrom(camera, azimuth, elevation, points, aspect) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], points[i + axis]);
      high[axis] = Math.max(high[axis], points[i + axis]);
    }
  }
  const middle = low.map((value, axis) => (value + high[axis]) / 2);
  const { right, up, forward } = viewAxes(azimuth, elevation);
  const tanY = Math.tan(camera.fovY / 2) * FRAME_FILL;
  const tanX = tanY * aspect;
  let distance = MIN_DISTANCE;
  for (let i = 0; i < points.length; i += 3) {
    const dx = points[i] - middle[0];
    const dy = points[i + 1] - middle[1];
    const dz = points[i + 2] - middle[2];
    const across = Math.abs(dx * right[0] + dy * right[1]);
    const height = Math.abs(dx * up[0] + dy * up[1] + dz * up[2]);
    // The point is this far behind the target, as the eye sees it. Its distance from the eye
    // is the camera distance plus this depth.
    const depth = dx * forward[0] + dy * forward[1] + dz * forward[2];
    distance = Math.max(distance, MIN_DISTANCE - depth, across / tanX - depth, height / tanY - depth);
  }
  camera.target = middle;
  camera.azimuth = azimuth;
  camera.elevation = elevation;
  camera.distance = distance;
  clampCamera(camera);
}

// A view from the View menu flies the camera to its place in this time.
export const CAMERA_FLY_SECONDS = 0.8;

/**
 * Eases a flight: slow at the start, fast in the middle, and slow at the end.
 * @param {number} share share of the flight time that has passed, 0 to 1
 * @returns {number} share of the way, 0 to 1
 */
export function easeFlight(share) {
  const t = Math.min(1, Math.max(0, share));
  return t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
}

/**
 * A camera part of the way from one camera to another. The target and the angles change
 * evenly, and the azimuth turns the short way around. The distance changes by the same
 * factor in each equal part of the way, so that a zoom from far away does not rush at the end.
 * @param {Camera} from
 * @param {Camera} to
 * @param {number} share share of the way, 0 to 1
 * @returns {Camera} a new camera
 */
export function blendCameras(from, to, share) {
  if (share >= 1) return copyCamera(to);
  const turn = Math.atan2(Math.sin(to.azimuth - from.azimuth), Math.cos(to.azimuth - from.azimuth));
  return {
    target: from.target.map((value, axis) => value + (to.target[axis] - value) * share),
    distance: from.distance * (to.distance / from.distance) ** share,
    azimuth: from.azimuth + turn * share,
    elevation: from.elevation + (to.elevation - from.elevation) * share,
    fovY: from.fovY + (to.fovY - from.fovY) * share,
  };
}

/** @param {Camera} camera */
function clampCamera(camera) {
  camera.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, camera.distance));
  const sinFloor = (MIN_EYE_HEIGHT - camera.target[2]) / camera.distance;
  const floor = sinFloor >= 1 ? MAX_ELEVATION : Math.asin(Math.max(-1, sinFloor));
  const low = Math.max(-MAX_ELEVATION, floor);
  camera.elevation = Math.min(MAX_ELEVATION, Math.max(low, camera.elevation));
}

/**
 * Moves the camera target across the view, as a drag of the view moves it: the scene follows
 * the pointer. The target stays above the ground.
 * @param {Camera} camera
 * @param {number} dx move to the right, CSS pixels
 * @param {number} dy move down, CSS pixels
 * @param {number} viewHeight height of the view, CSS pixels
 */
export function panCamera(camera, dx, dy, viewHeight) {
  const eye = cameraEye(camera);
  // Camera axes in world space: right is horizontal, up completes the frame.
  const fx = (camera.target[0] - eye[0]) / camera.distance;
  const fy = (camera.target[1] - eye[1]) / camera.distance;
  const fz = (camera.target[2] - eye[2]) / camera.distance;
  const rightLength = Math.hypot(fx, fy);
  const rx = fy / rightLength;
  const ry = -fx / rightLength;
  const ux = ry * fz;
  const uy = -rx * fz;
  const uz = rx * fy - ry * fx;
  const metersPerPixel = camera.distance / pixelsPerMeter(camera, viewHeight);
  camera.target[0] += (-dx * rx + dy * ux) * metersPerPixel;
  camera.target[1] += (-dx * ry + dy * uy) * metersPerPixel;
  camera.target[2] = Math.max(0, camera.target[2] + dy * uz * metersPerPixel);
}

/**
 * One step of a two-finger gesture. Fingers that move apart zoom in, and the point between
 * the fingers pans the view.
 * @param {{x: number, y: number}[]} before the two fingers before the step, CSS pixels
 * @param {{x: number, y: number}[]} after the same two fingers after the step
 * @returns {{scale: number, dx: number, dy: number}} the factor for the camera distance, and the
 *   move of the point between the fingers, CSS pixels
 */
export function pinchStep(before, after) {
  const span = (/** @type {{x: number, y: number}[]} */ [a, b]) => Math.hypot(b.x - a.x, b.y - a.y);
  const spanBefore = span(before);
  const spanAfter = span(after);
  return {
    scale: spanBefore > 0 && spanAfter > 0 ? spanBefore / spanAfter : 1,
    dx: (after[0].x + after[1].x - before[0].x - before[1].x) / 2,
    dy: (after[0].y + after[1].y - before[0].y - before[1].y) / 2,
  };
}

/**
 * Connects mouse and touch input to the camera.
 * Mouse: drag orbits, right-drag or Shift-drag pans, and the wheel zooms.
 * Touch: one finger orbits, and two fingers pinch to zoom and move together to pan.
 * A press and release with no drag is a click, or a tap.
 * @param {HTMLCanvasElement} canvas
 * @param {Camera} camera
 * @param {() => void} onChange called after each camera change
 * @param {(x: number, y: number, touch: boolean) => void} onClick called for a press and release
 *   with no drag; CSS pixels in the canvas; true for a tap of a finger
 */
export function attachCameraControls(canvas, camera, onChange, onClick) {
  // A pointer that moves less than this, CSS pixels, still clicks. A finger moves more than a mouse.
  const CLICK_SLOP = 4;
  const TAP_SLOP = 10;
  /** The pointers that are down, by id. @type {Map<number, {x: number, y: number}>} */
  const pointers = new Map();
  /**
   * The drag of one pointer. `moved` stays true for a drag that started as a pinch, so its
   * end is not a tap.
   * @type {{startX: number, startY: number, pan: boolean, moved: boolean, slop: number} | null}
   */
  let drag = null;

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    drag =
      pointers.size === 1
        ? {
            startX: event.clientX,
            startY: event.clientY,
            pan: event.button === 2 || event.shiftKey,
            moved: false,
            slop: event.pointerType === 'touch' ? TAP_SLOP : CLICK_SLOP,
          }
        : null;
  });

  canvas.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const point = { x: event.clientX, y: event.clientY };

    if (pointers.size >= 2) {
      // The first two fingers make the gesture. A third finger does nothing.
      const ids = [...pointers.keys()].slice(0, 2);
      const before = ids.map((id) => /** @type {{x: number, y: number}} */ (pointers.get(id)));
      pointers.set(event.pointerId, point);
      if (!ids.includes(event.pointerId)) return;
      const after = ids.map((id) => /** @type {{x: number, y: number}} */ (pointers.get(id)));
      const { scale, dx, dy } = pinchStep(before, after);
      camera.distance *= scale;
      panCamera(camera, dx, dy, canvas.clientHeight);
      clampCamera(camera);
      onChange();
      return;
    }

    pointers.set(event.pointerId, point);
    if (!drag) return;
    if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > drag.slop) drag.moved = true;
    if (!drag.moved) return;
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    if (drag.pan) {
      panCamera(camera, dx, dy, canvas.clientHeight);
    } else {
      camera.azimuth -= dx * 0.005;
      camera.elevation += dy * 0.005;
    }
    clampCamera(camera);
    onChange();
  });

  const endDrag = (/** @type {PointerEvent} */ event) => {
    if (!pointers.has(event.pointerId)) return;
    const wasClick = drag !== null && !drag.moved && event.type === 'pointerup' && event.button === 0;
    pointers.delete(event.pointerId);
    if (pointers.size === 1) {
      // One finger stays after a pinch: it orbits from where it is, and it is not a tap.
      const [rest] = pointers.values();
      drag = { startX: rest.x, startY: rest.y, pan: false, moved: true, slop: TAP_SLOP };
    } else if (pointers.size === 0) {
      drag = null;
    }
    if (wasClick) {
      const rect = canvas.getBoundingClientRect();
      onClick(event.clientX - rect.left, event.clientY - rect.top, event.pointerType === 'touch');
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      camera.distance *= Math.exp(event.deltaY * 0.001);
      clampCamera(camera);
      onChange();
    },
    { passive: false },
  );

  // Right-drag pans, so the context menu must stay closed.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
