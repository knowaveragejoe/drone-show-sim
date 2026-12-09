// Start-up. Connects the state, the plan, the renderer, and the user interface.

import {
  CAMERA_FLY_SECONDS,
  SHOWTIME_MAX_FOV,
  SHOWTIME_MIN_FOV,
  aimFromSeat,
  attachCameraControls,
  audienceShot,
  blendCameras,
  cameraAxes,
  copyCamera,
  createCamera,
  easeFlight,
  easeShot,
  frameShow,
  pixelsPerMeter,
  setAudienceView,
  setDroneFocus,
  setFixedView,
  setFocusView,
  viewProjection,
} from './camera.js';
import { createAutosave } from './autosave.js';
import { exportShow } from './export.js';
import { createHistory } from './history.js';
import { projectToScreen } from './mat4.js';
import {
  createPlanner,
  findProblems,
  FLIGHT_MARGIN,
  fitSize,
  hexToRgb,
  holdStart,
  jumpTarget,
  lightColorAt,
  lightsAt,
  positionsAt,
  previewSpan,
  problemFocus,
  retime,
  routeOf,
  stepAt,
} from './plan.js';
import { createRenderer } from './renderer.js';
import {
  CHASE_FIELDS,
  FLEET_FIELDS,
  FORMATION_FIELDS,
  MAX_DRONES,
  MAX_FORMATIONS,
  MOTION_FIELDS,
  VOLUME_FIELDS,
  clampToField,
  defaultState,
  duplicatedFormations,
  nextFormation,
  parseProject,
  reorderedFormations,
  serializeProject,
  shapeLabel,
} from './state.js';
import { createUi } from './ui.js';

// A click selects the nearest drone inside this distance, CSS pixels. A finger is less exact
// than a mouse, so a tap reaches farther.
const PICK_RADIUS = 10;
const TAP_PICK_RADIUS = 24;

// A second click on the same drone in this time, milliseconds, is a double-click: it focuses
// the camera on the drone. A double tap of a finger does the same.
const DOUBLE_CLICK_MS = 500;

// A range input rounds its value to about 14 digits. A scrubber at its right end then gives
// a time that is a tiny bit before the end of the show. A seek this close to the end, in
// seconds, goes to the exact end.
const END_SLACK = 1e-6;

// Longest step of the timeline in one frame, seconds. A browser tab in the background
// draws no frames; without the limit the show would jump when the tab comes back.
const MAX_FRAME_STEP = 0.1;

// Longest step of the Showtime camera in one frame, seconds. It is longer than the step of the
// timeline, so the camera keeps up on a slow computer that draws few frames.
const MAX_CAMERA_STEP = 1;

// In Showtime the orbit target is this far along the line of sight, meters. Only the
// direction of the camera matters, so any distance works.
const SHOWTIME_AIM_DISTANCE = 200;

/**
 * Shows an error on the page and marks the page for the smoke test.
 * @param {string} message
 */
function reportFatal(message) {
  document.documentElement.dataset.smoke = 'error';
  document.documentElement.dataset.smokeMessage = message;
  const box = /** @type {HTMLElement} */ (document.getElementById('fatal'));
  box.textContent = message;
  box.hidden = false;
}

window.addEventListener('error', (event) => reportFatal(event.message));
window.addEventListener('unhandledrejection', (event) => reportFatal(String(event.reason)));

/**
 * Shows a message about autosave in the sidebar.
 * @param {string | null} message null hides the message
 */
function showAutosaveProblem(message) {
  const box = /** @type {HTMLElement} */ (document.getElementById('autosave-error'));
  box.textContent = message ?? '';
  box.hidden = message === null;
}

/** @returns {Storage | null} the browser storage, or null when the browser gives none */
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * A snapshot for undo and redo: the project, the formation that the sidebar edited, and the
 * name of the change between this snapshot and the one next to it in the history.
 * @typedef {object} Snapshot
 * @property {import('./state.js').State} state
 * @property {number} formation
 * @property {string} label names the change, for the messages of Undo and Redo
 */

/**
 * A change of the project: its undo step and its message.
 * @typedef {object} Edit
 * @property {string} label names the change for the messages of Undo and Redo, for example
 *   "Size of formation 2"
 * @property {string | null} [key] names the changed field, so that quick changes of one field
 *   make one undo step; no key for a change that is a step of its own
 * @property {string} [notice] a message about the change, with an Undo button
 * @property {() => void} [adjustView] runs after the new plan is in place and before the page shows it
 */

/**
 * The names of the formation settings that are not number fields, for the undo messages.
 * @type {Record<string, string>}
 */
const SETTING_LABELS = { color: 'Color', colorPattern: 'Color pattern', secondColor: 'Second color', chase: 'Light chase' };

/**
 * @param {{key: string, label: string}[]} fields
 * @param {string} key
 * @returns {string} the label of the field with this key, as the sidebar shows it
 */
function fieldLabel(fields, key) {
  return fields.find((field) => field.key === key)?.label ?? key;
}

function start() {
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
  const renderer = createRenderer(canvas);
  const camera = createCamera();
  const planner = createPlanner();
  /** @type {import('./history.js').History<Snapshot>} */
  const history = createHistory();
  const autosave = createAutosave(browserStorage(), showAutosaveProblem, () => planner.warmStarts());

  // The state is never changed in place. Each change makes a new state object,
  // so a change that the planner rejects leaves the old state as it was, and an old
  // state can serve as an undo snapshot.
  let state = defaultState();
  /** @type {import('./plan.js').Plan | null} */
  let firstPlan = null;
  const saved = autosave.load();
  if (saved) {
    // The assignments of the saved show make its first plan fast. Plan the saved show
    // before any other: another plan would replace the stored starts with its own.
    planner.addWarmStarts(autosave.loadPairings());
    try {
      firstPlan = planner(saved);
      state = saved;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      showAutosaveProblem(`The saved show could not be loaded, so the default show is open. ${reason}`);
    }
  }
  let plan = firstPlan ?? planner(state);
  // The color of each formation, for the flight paths.
  let colors = state.formations.map((formation) => hexToRgb(formation.color));
  frameShow(camera, state.formations);
  // The page opens on the first formation. Play runs the show from there.
  /** @type {import('./ui.js').View} */
  const view = {
    time: holdStart(plan, 0),
    playing: false,
    speed: 1,
    loop: null,
    selected: -1,
    marked: [],
    formation: 0,
    showPaths: true,
    showVolume: true,
  };

  /**
   * Showtime: the page hides its panels and plays the show from the audience seat. It keeps
   * the camera of the editor, to put it back after Showtime. Null when Showtime is off.
   * @type {{camera: import('./camera.js').Camera, shot: import('./camera.js').Shot | null} | null}
   */
  let showtime = null;

  /**
   * A flight of the camera to a view from the View menu: the camera at the start and at the
   * end, and the start time in milliseconds. Null when the camera does not fly.
   * @type {{from: import('./camera.js').Camera, to: import('./camera.js').Camera, start: number} | null}
   */
  let cameraFlight = null;

  const positions = new Float32Array(MAX_DRONES * 3);
  const brightness = new Float32Array(MAX_DRONES);
  const lightColors = new Float32Array(MAX_DRONES * 3);
  const viewProj = new Float32Array(16);
  let frameRequested = false;
  let firstFrame = true;
  let lastFrameTime = 0;

  /**
   * Makes `next` the project state and shows its plan. Use `change` for a change that
   * the user can undo.
   * @param {import('./state.js').State} next
   * @param {() => void} [adjustView] runs after the new plan is in place and before the page shows it
   * @returns {string | null} an error message when the planner rejects the state, or null
   */
  function apply(next, adjustView) {
    let nextPlan;
    try {
      nextPlan = planner(next);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    view.time = retime(plan, nextPlan, view.time);
    state = next;
    plan = nextPlan;
    view.formation = Math.min(view.formation, state.formations.length - 1);
    if (view.selected >= plan.count) view.selected = -1;
    // The marks belong to a problem of the old plan.
    view.marked = [];
    if (view.loop && view.loop.step >= plan.steps.length) view.loop = null;
    adjustView?.();
    showPlan();
    return null;
  }

  /**
   * Makes `next` the project state, and records the change for undo and for autosave.
   * @param {import('./state.js').State} next
   * @param {Edit} edit
   * @returns {string | null} an error message when the planner rejects the state, or null
   */
  function change(next, { label, key = null, notice, adjustView }) {
    /** @type {Snapshot} */
    const before = { state, formation: view.formation, label };
    const error = apply(next, adjustView);
    if (error === null) {
      history.record(before, key, performance.now());
      changed();
      // Each change replaces the message, so the Undo button of a message always undoes the
      // change that the message tells about.
      ui.notify(notice ?? null, 'undo');
    }
    return error;
  }

  /** Saves the project and updates the undo and redo buttons. Call after each change. */
  function changed() {
    autosave.schedule(state);
    ui.showHistory(history.canUndo(), history.canRedo());
  }

  /**
   * Goes back or forward one step in the history. The sidebar shows the formation that
   * the user edited in that step.
   * @param {'undo' | 'redo'} direction
   */
  function travel(direction) {
    /** @type {Snapshot} */
    const current = { state, formation: view.formation, label: '' };
    const snapshot = direction === 'undo' ? history.undo(current) : history.redo(current);
    if (!snapshot) return;
    // The history now keeps the current state on the other side of the same change, so the
    // two snapshots share its name.
    current.label = snapshot.label;
    const error = apply(snapshot.state, () => {
      const formation = Math.min(snapshot.formation, state.formations.length - 1);
      if (formation !== view.formation) showFormation(formation);
    });
    // A snapshot was a valid state before, so this does not happen. If it does, the
    // history goes back to where it was.
    if (error !== null) {
      if (direction === 'undo') history.redo(snapshot);
      else history.undo(snapshot);
    }
    changed();
    // The message tells what changed, also when the change is in a tab that is not open. Its
    // button goes the other way, so a click takes the user back to where they were.
    if (error !== null) return;
    if (direction === 'undo') ui.notify(`Undo: ${snapshot.label}`, 'redo');
    else ui.notify(`Redo: ${snapshot.label}`, 'undo');
  }

  /**
   * Shows a project that the user opens: a project file, a demo, or the default show. The
   * view starts like a page open: on the first formation, with the camera on the show.
   */
  function openedShow() {
    showFormation(0);
    view.selected = -1;
    cameraFlight = null;
    frameShow(camera, state.formations);
  }

  /**
   * Moves one formation to a new place in the storyboard, and selects it there.
   * @param {number} from
   * @param {number} to
   */
  function moveFormationTo(from, to) {
    const { formations } = state;
    if (from === to || to < 0 || to >= formations.length) return;
    change(
      { ...state, formations: reorderedFormations(formations, from, to) },
      { label: `Move formation ${from + 1}`, adjustView: () => showFormation(to) },
    );
  }

  /**
   * Flies the camera to a new view. When the user asks the system for less motion, the camera
   * jumps there.
   * @param {(camera: import('./camera.js').Camera) => void} setView puts a camera at the new view
   */
  function flyCamera(setView) {
    const to = copyCamera(camera);
    setView(to);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cameraFlight = null;
      Object.assign(camera, to);
    } else {
      cameraFlight = { from: copyCamera(camera), to, start: performance.now() };
    }
    requestFrame();
  }

  /**
   * Makes one formation the formation that the sidebar edits, and moves the timeline
   * to the start of its hold, so that the 3D view shows it.
   * @param {number} index place in the storyboard
   */
  function showFormation(index) {
    view.formation = index;
    view.time = holdStart(plan, index);
    view.playing = false;
    view.loop = null;
  }

  /**
   * The color pattern of the edited formation, for a shape that is not an SVG drawing.
   * @returns {import('./state.js').Formation['colorPattern']}
   */
  function withoutDrawing() {
    const { colorPattern } = state.formations[view.formation];
    return colorPattern === 'drawing' ? 'solid' : colorPattern;
  }

  /**
   * @param {Partial<import('./state.js').Formation>} changes changes to the formation that the sidebar edits
   * @param {string} setting names the changed setting, for the undo messages: "Size"
   * @param {{field?: string, notice?: string}} [options] the changed field, so that quick changes
   *   of it make one undo step, and a message about the change
   */
  function changeFormation(changes, setting, { field, notice } = {}) {
    const formation = { ...state.formations[view.formation], ...changes };
    return change(
      { ...state, formations: state.formations.with(view.formation, formation) },
      {
        label: `${setting} of formation ${view.formation + 1}`,
        key: field === undefined ? null : `formation.${view.formation}.${field}`,
        notice,
      },
    );
  }

  /** @type {import('./ui.js').Actions} */
  const actions = {
    setFleet(key, value) {
      change({ ...state, fleet: { ...state.fleet, [key]: value } }, { label: fieldLabel(FLEET_FIELDS, key), key: `fleet.${key}` });
    },
    setVolume(key, value) {
      change(
        { ...state, volume: { ...state.volume, [key]: value } },
        { label: `${fieldLabel(VOLUME_FIELDS, key)} of the flight volume`, key: `volume.${key}` },
      );
    },
    selectFormation(index) {
      showFormation(index);
      ui.refresh(state, plan, view);
      requestFrame();
    },
    addFormation() {
      const { formations } = state;
      if (formations.length >= MAX_FORMATIONS) return;
      const index = view.formation;
      const added = formations.toSpliced(index + 1, 0, nextFormation(formations, index));
      change({ ...state, formations: added }, { label: `Add formation ${index + 2}`, adjustView: () => showFormation(index + 1) });
    },
    removeFormation() {
      const { formations } = state;
      if (formations.length <= 1) return;
      const index = view.formation;
      change(
        { ...state, formations: formations.toSpliced(index, 1) },
        {
          label: `Remove formation ${index + 1}`,
          // The storyboard no longer shows the formation, so the message names it.
          notice: `Removed formation ${index + 1}, ${shapeLabel(formations[index])}.`,
          adjustView: () => showFormation(Math.min(index, formations.length - 2)),
        },
      );
    },
    duplicateFormation() {
      const { formations } = state;
      if (formations.length >= MAX_FORMATIONS) return;
      const index = view.formation;
      change(
        { ...state, formations: duplicatedFormations(formations, index) },
        { label: `Duplicate formation ${index + 1}`, adjustView: () => showFormation(index + 1) },
      );
    },
    moveFormation(step) {
      moveFormationTo(view.formation, view.formation + step);
    },
    moveFormationTo,
    setLandAtEnd(landAtEnd) {
      change({ ...state, landAtEnd }, { label: 'Land at the end' });
    },
    setSpreadToPass(spreadToPass) {
      change({ ...state, spreadToPass }, { label: 'Spread out to pass safely' });
    },
    setFlightLights(key, value) {
      const { flightLights } = state.formations[view.formation];
      changeFormation({ flightLights: { ...flightLights, [key]: value } }, 'Flight lights', { field: `flightLights.${key}` });
    },
    setLandingLights(key, value) {
      change(
        { ...state, landingLights: { ...state.landingLights, [key]: value } },
        { label: 'Landing lights', key: `landingLights.${key}` },
      );
    },
    setFormation(key, value) {
      const setting = SETTING_LABELS[key] ?? fieldLabel([...FORMATION_FIELDS, ...MOTION_FIELDS, ...CHASE_FIELDS], key);
      changeFormation({ [key]: value }, setting, { field: key });
    },
    setShape(shape) {
      changeFormation({ source: { type: 'builtin', shape }, colorPattern: withoutDrawing() }, 'Shape');
    },
    importShape(fileName, text) {
      const notice = `Formation ${view.formation + 1} now has the shape ${fileName}.`;
      // An SVG drawing starts with its own colors.
      if (/\.svg$/i.test(fileName)) {
        return changeFormation({ source: { type: 'svg', fileName, text }, colorPattern: 'drawing' }, 'Shape', { notice });
      }
      return changeFormation(
        { source: { type: 'obj', fileName, upAxis: 'y', text }, colorPattern: withoutDrawing() },
        'Shape',
        { notice },
      );
    },
    setUpAxis(upAxis) {
      const { source } = state.formations[view.formation];
      if (source.type === 'obj') changeFormation({ source: { ...source, upAxis } }, 'Model up axis');
    },
    fit() {
      const { size } = state.formations[view.formation];
      const { spacing } = plan.formations[view.formation];
      // With the spread, the targets only need the minimum spacing. Without it, they also
      // need room for the flights to and from the formation.
      const margin = state.spreadToPass ? 1 : FLIGHT_MARGIN;
      const fitted = fitSize(size, spacing, state.fleet.minSpacing, margin);
      if (fitted === null) return;
      const sizeField = /** @type {import('./state.js').NumberField} */ (FORMATION_FIELDS.find((field) => field.key === 'size'));
      const next = /** @type {number} */ (clampToField(sizeField, fitted));
      changeFormation({ size: next }, 'Size', {
        notice: `Fit set the size of formation ${view.formation + 1} to ${next} m. It was ${size} m.`,
      });
    },
    droneExportInfo() {
      return { count: plan.count, total: plan.total, problems: findProblems(state, plan).length, lands: state.landAtEnd };
    },
    exportForDrones(format, rate) {
      return exportShow(plan, format, rate, new Date());
    },
    projectText() {
      return serializeProject(state);
    },
    importProject(text, name) {
      let next;
      try {
        next = parseProject(text);
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
      return change(next, { label: `Open ${name}`, notice: `Opened ${name}.`, adjustView: openedShow });
    },
    newShow() {
      change(defaultState(), { label: 'New show', notice: 'Started a new show.', adjustView: openedShow });
    },
    undo() {
      travel('undo');
    },
    redo() {
      travel('redo');
    },
    setShowPaths(show) {
      view.showPaths = show;
      requestFrame();
    },
    setShowVolume(show) {
      view.showVolume = show;
      requestFrame();
    },
    showView(name) {
      // Step k flies to formation k, so its end is the formation as the hold starts.
      const points = plan.steps[view.formation].to;
      const drone = view.selected;
      flyCamera((target) => {
        if (name === 'show') frameShow(target, state.formations);
        else if (name === 'audience') setAudienceView(target, points, aspect());
        // Focus looks closer at the selected drone, or else at the selected formation.
        else if (name === 'focus' && drone >= 0) setDroneFocus(target, positions.subarray(drone * 3, drone * 3 + 3));
        else if (name === 'focus') setFocusView(target, points, aspect());
        else setFixedView(target, name, points, aspect());
      });
    },
    startShowtime() {
      if (showtime) return;
      view.loop = null;
      view.marked = [];
      // A camera flight ends at once, so that the editor gets the camera at its new view back.
      if (cameraFlight) Object.assign(camera, cameraFlight.to);
      cameraFlight = null;
      showtime = { camera: copyCamera(camera), shot: null };
      view.time = 0;
      view.playing = true;
      lastFrameTime = performance.now();
      renderer.setRoute([]);
      ui.showShowtime(true);
      requestFrame();
    },
    stopShowtime() {
      if (!showtime) return;
      Object.assign(camera, showtime.camera);
      showtime = null;
      view.playing = false;
      ui.showShowtime(false);
      showRoute();
    },
    togglePlay() {
      if (!view.playing && view.time >= plan.total) view.time = 0;
      // A preview plays its own part of the timeline.
      if (view.loop) {
        const [start, end] = previewSpan(plan, view.loop.step);
        if (view.time < start || view.time >= end) view.time = start;
      }
      view.playing = !view.playing;
      lastFrameTime = performance.now();
      requestFrame();
    },
    seek(time) {
      view.playing = false;
      view.loop = null;
      view.time = time >= plan.total - END_SLACK ? plan.total : Math.max(0, time);
      requestFrame();
      return view.time;
    },
    seekBy(seconds) {
      return actions.seek(view.time + seconds);
    },
    jump(direction) {
      const target = jumpTarget(plan, view.time, direction);
      view.time = target.time;
      view.loop = null;
      // The sidebar follows the timeline to the formation that starts its hold there.
      if (target.formation >= 0 && target.formation !== view.formation) {
        view.formation = target.formation;
        ui.refresh(state, plan, view);
      }
      requestFrame();
      return view.time;
    },
    setSpeed(speed) {
      view.speed = speed;
    },
    previewFlight(stepIndex) {
      const step = plan.steps[stepIndex];
      if (!step) return;
      if (view.loop?.step === stepIndex) {
        view.loop = null;
        view.playing = false;
      } else {
        // The sidebar shows the formation that the flight goes to.
        if (step.formation >= 0) view.formation = step.formation;
        view.loop = { step: stepIndex };
        view.time = previewSpan(plan, stepIndex)[0];
        view.playing = true;
        lastFrameTime = performance.now();
      }
      ui.refresh(state, plan, view);
      requestFrame();
    },
    focusProblem(index) {
      const problem = findProblems(state, plan)[index];
      if (!problem) return;
      const focus = problemFocus(plan, problem, state.fleet);
      const { formation } = plan.steps[problem.step];
      if (formation >= 0) view.formation = formation;
      view.loop = null;
      view.playing = false;
      view.time = focus.time;
      view.marked = focus.drones;
      // For two drones that come too close, the route of one of them shows how they meet.
      const pair = problem.kind === 'approach' || problem.kind === 'spacing';
      view.selected = pair && focus.drones.length > 0 ? focus.drones[0] : -1;
      ui.refresh(state, plan, view);
      if (view.selected >= 0) ui.revealDrone(view.selected);
      showRoute();
    },
    select(drone) {
      view.selected = drone;
      if (drone < 0) view.marked = [];
      showRoute();
    },
  };
  const ui = createUi(actions);

  function showPlan() {
    colors = state.formations.map((formation) => hexToRgb(formation.color));
    renderer.setPaths(plan.steps, plan.count);
    renderer.setVolume(plan.volume);
    ui.refresh(state, plan, view);
    showRoute();
  }

  /** Shows the route of the selected drone in the 3D view. */
  function showRoute() {
    renderer.setRoute(view.selected >= 0 ? routeOf(plan, view.selected) : []);
    requestFrame();
  }

  /** The drone of the last click in the 3D view and the time of the click, for a double-click. */
  let lastPick = { drone: -1, time: -Infinity };

  /**
   * Selects the drone under a click in the 3D view. A click on empty space clears the selection.
   * A double-click on a drone focuses the camera on it. In Showtime, a click or a tap pauses or
   * plays the show, as in a video player.
   * @param {number} x CSS pixels from the left edge of the canvas
   * @param {number} y CSS pixels from the top edge of the canvas
   * @param {boolean} touch true for a tap of a finger
   */
  function pick(x, y, touch) {
    if (showtime) {
      actions.togglePlay();
      return;
    }
    let nearest = -1;
    let nearestDistance = touch ? TAP_PICK_RADIUS : PICK_RADIUS;
    for (let drone = 0; drone < plan.count; drone++) {
      const point = projectToScreen(
        viewProj,
        positions[drone * 3],
        positions[drone * 3 + 1],
        positions[drone * 3 + 2],
        canvas.clientWidth,
        canvas.clientHeight,
      );
      if (!point) continue;
      const distance = Math.hypot(point[0] - x, point[1] - y);
      if (distance < nearestDistance) {
        nearest = drone;
        nearestDistance = distance;
      }
    }
    view.selected = nearest;
    if (nearest >= 0) ui.revealDrone(nearest);
    else view.marked = [];
    showRoute();
    const now = performance.now();
    const double = nearest >= 0 && nearest === lastPick.drone && now - lastPick.time <= DOUBLE_CLICK_MS;
    // A third click starts a new double-click.
    lastPick = double ? { drone: -1, time: -Infinity } : { drone: nearest, time: now };
    if (double) actions.showView('focus');
  }

  function requestFrame() {
    if (frameRequested) return;
    frameRequested = true;
    requestAnimationFrame(drawFrame);
  }

  /** @returns {number} width ÷ height of the 3D view */
  function aspect() {
    return canvas.clientWidth / Math.max(1, canvas.clientHeight);
  }

  /**
   * Moves the Showtime camera toward a shot of the drones and of the place that they fly to.
   * @param {number} seconds time since the last frame
   */
  function followShow(seconds) {
    if (!showtime) return;
    const step = plan.steps[stepAt(plan, view.time)];
    const target = audienceShot(
      [positions.subarray(0, plan.count * 3), step.to],
      aspect(),
      SHOWTIME_MIN_FOV,
      SHOWTIME_MAX_FOV,
    );
    showtime.shot = showtime.shot ? easeShot(showtime.shot, target, seconds) : target;
    aimFromSeat(camera, showtime.shot, SHOWTIME_AIM_DISTANCE);
  }

  /** @param {number} now time of this frame, milliseconds */
  function drawFrame(now) {
    frameRequested = false;
    const elapsed = Math.max(0, (now - lastFrameTime) / 1000);
    if (view.playing) {
      view.time += Math.min(MAX_FRAME_STEP, elapsed) * view.speed;
      const span = view.loop ? previewSpan(plan, view.loop.step) : null;
      if (span) {
        // A preview starts again from its start when it reaches its end.
        if (view.time >= span[1] || view.time < span[0]) view.time = span[0];
        requestFrame();
      } else if (view.time >= plan.total) {
        view.time = plan.total;
        view.playing = false;
      } else {
        requestFrame();
      }
    }
    lastFrameTime = now;
    if (cameraFlight) {
      const share = (now - cameraFlight.start) / 1000 / CAMERA_FLY_SECONDS;
      Object.assign(camera, blendCameras(cameraFlight.from, cameraFlight.to, easeFlight(share)));
      if (share >= 1) cameraFlight = null;
      else requestFrame();
    }

    positionsAt(plan, view.time, positions);
    lightsAt(plan, view.time, positions, lightColors, brightness);
    followShow(Math.min(MAX_CAMERA_STEP, elapsed));
    viewProjection(camera, aspect(), viewProj);
    renderer.draw({
      viewProj,
      camera: cameraAxes(camera),
      time: now / 1000,
      pixelsPerMeter: pixelsPerMeter(camera, canvas.clientHeight),
      positions: positions.subarray(0, plan.count * 3),
      brightness: brightness.subarray(0, plan.count),
      colors: lightColors.subarray(0, plan.count * 3),
      count: plan.count,
      pathColor: lightColorAt(plan, colors, view.time),
      // Showtime shows the show only: no selection, grid, volume, or paths.
      selected: showtime ? -1 : view.selected,
      marked: showtime ? [] : view.marked,
      pathStep: stepAt(plan, view.time),
      showGrid: !showtime,
      // The editor marks the drones whose lights are off. The audience does not see them.
      showUnlit: !showtime,
      showPaths: !showtime && view.showPaths,
      showVolume: !showtime && view.showVolume,
      volumeBroken: plan.outsideVolume > 0,
    });
    ui.showFrame(plan, view, positions, lightColors, brightness);
    if (showtime) {
      ui.showShowtimeState(view.playing, view.time >= plan.total);
      // The camera eases and the stars twinkle, also while the show pauses.
      requestFrame();
    }

    if (firstFrame) {
      firstFrame = false;
      // The smoke test reads this marker.
      if (!document.documentElement.dataset.smoke) document.documentElement.dataset.smoke = 'ok';
    }
  }

  // A drag, a pinch, or the wheel takes the camera from a flight.
  attachCameraControls(
    canvas,
    camera,
    () => {
      cameraFlight = null;
      requestFrame();
    },
    pick,
  );
  new ResizeObserver(requestFrame).observe(canvas);
  // Save a change that waits when the user leaves the page or hides it.
  window.addEventListener('pagehide', autosave.flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') autosave.flush();
  });
  ui.showHistory(false, false);
  showPlan();
  // A saved show means that the user has been here before.
  if (!saved) ui.showWelcome();
}

try {
  start();
} catch (error) {
  reportFatal(error instanceof Error ? error.message : String(error));
}
