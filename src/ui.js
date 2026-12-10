// Sidebar tabs and controls, the storyboard, the drone list, the overlays on the 3D view,
// and the transport bar.

import {
  droneActivity,
  findProblems,
  formationProblems,
  isBelowGround,
  isTooClose,
  landingProblems,
  speedAt,
} from './plan.js';
import { seatView } from './camera.js';
import { DEMOS } from './demos.js';
import { EXPORT_FORMATS, frameTimes } from './export.js';
import { gridCell } from './motion.js';
import { BUILTIN_SHAPES } from './shapes.js';
import { VERSION } from './version.js';
import {
  CHASE_FIELDS,
  CHASE_PATTERNS,
  COLOR_PATTERNS,
  FLEET_FIELDS,
  FORMATION_FIELDS,
  MAX_DRONES,
  MAX_FORMATIONS,
  MOTION_FIELDS,
  PROJECT_FILE_NAME,
  FLIGHT_EFFECTS,
  FLIGHT_LIGHT_CHOICES,
  FLIGHT_LIGHT_FIELDS,
  VOLUME_FIELDS,
  clampToField,
  shapeLabel,
} from './state.js';

/**
 * @typedef {object} DroneExportInfo
 * @property {number} count number of drones
 * @property {number} total length of the show, seconds
 * @property {number} problems number of problems in the Checks panel
 * @property {boolean} lands true when the show ends with the landing
 */

/**
 * A view of the View menu: the whole show, the selected formation from a fixed direction or
 * from the audience seat, or a focus on the selected drone or formation.
 * @typedef {'show' | import('./camera.js').FixedView | 'audience' | 'focus'} CameraView
 */

/**
 * @typedef {object} Actions
 * @property {(key: string, value: number) => void} setFleet
 * @property {(key: string, value: number) => void} setVolume
 * @property {(index: number) => void} selectFormation makes one formation the formation that the sidebar edits
 * @property {() => void} addFormation
 * @property {() => void} removeFormation
 * @property {() => void} duplicateFormation puts a copy of the selected formation right after it
 * @property {() => DroneExportInfo} droneExportInfo what the export for drones holds, and the reasons not to fly yet
 * @property {(format: import('./export.js').ExportFormatKey, rate: number) => Promise<Uint8Array<ArrayBuffer> | string>} exportForDrones makes the file of the export for drones
 * @property {(step: number) => void} moveFormation -1 moves the formation earlier, 1 later
 * @property {(from: number, to: number) => void} moveFormationTo moves a formation to a new place
 * @property {(land: boolean) => void} setLandAtEnd
 * @property {(key: string, value: number | string) => void} setFlightLights sets one setting of the
 *   flight lights of the formation that the sidebar edits
 * @property {(key: string, value: number | string) => void} setLandingLights sets one setting of
 *   the lights of the landing
 * @property {(spread: boolean) => void} setSpreadToPass
 * @property {(key: string, value: number | string) => void} setFormation
 * @property {(shape: string) => void} setShape
 * @property {(fileName: string, text: string) => string | null} importShape imports an OBJ model or an
 *   SVG drawing as the shape of the formation; returns an error message, or null
 * @property {(upAxis: 'y' | 'z') => void} setUpAxis
 * @property {() => void} fit
 * @property {() => string} projectText contents of the project file
 * @property {() => void} newShow replaces the project with the default show
 * @property {() => void} undo
 * @property {() => void} redo
 * @property {(text: string, name: string) => string | null} importProject opens a project file;
 *   the name tells the messages what opened: a file name, or a demo. Returns an error message,
 *   or null
 * @property {(show: boolean) => void} setShowPaths
 * @property {(show: boolean) => void} setShowVolume
 * @property {(view: CameraView) => void} showView flies the camera to a view of the show or of the formation
 * @property {() => void} startShowtime hides the panels and plays the show from the audience seat
 * @property {() => void} stopShowtime goes back to the editor
 * @property {() => void} togglePlay
 * @property {(time: number) => number} seek moves the playhead to a time and pauses; returns
 *   the new time
 * @property {(seconds: number) => number} seekBy moves the playhead back or forward and pauses;
 *   returns the new time
 * @property {(step: number) => void} previewFlight plays the flight of one step again and again,
 *   or stops the preview of that flight
 * @property {(index: number) => void} focusProblem moves the timeline to a problem of the show
 *   and marks its drones; the index is in the list of `findProblems`
 * @property {(direction: -1 | 1) => number} jump moves the timeline to the previous or the next
 *   formation; returns the new time
 * @property {(speed: number) => void} setSpeed sets the playback speed: 1 is real time
 * @property {(drone: number) => void} select index of the drone to select, or -1 to clear the selection
 */

/**
 * What the user looks at. This is not part of the project.
 * @typedef {object} View
 * @property {number} time position on the timeline, seconds
 * @property {boolean} playing
 * @property {number} speed playback speed; 1 is real time
 * @property {{step: number} | null} loop the step whose flight a preview plays again and again, or null
 * @property {number[]} marked the drones that a problem marks
 * @property {number} selected index of the selected drone, or -1
 * @property {number} formation index of the formation that the sidebar edits
 * @property {boolean} showPaths
 * @property {boolean} showVolume
 */

// A change of drone count, formation yaw or tilt, or turn rate needs new assignments, which
// take a moment for a large fleet. Up to this fleet size, their sliders apply each step of a
// drag. Above it, they apply their value when the user lets go. The other sliders need no new
// assignment, so they apply each step at every fleet size.
const LIVE_SLIDER_MAX_DRONES = 250;

// A grip that moves more than this many CSS pixels drags its row. Less is a click.
const DRAG_THRESHOLD = 4;
const SLOW_FIELDS = ['count', 'yaw', 'tiltForward', 'tiltSide', 'turnRate'];

// The Fleet section of the Fleet tab holds these fields. The Limits section holds the others.
const FLEET_KEYS = ['count', 'gridSpacing', 'hoverHeight', 'rowDelay'];

// The checks panel lists this many problems. A last line counts the rest.
const MAX_LISTED_PROBLEMS = 4;

// The note on the 3D view while a new plan pauses the page.
const PLANNING_NOTE = 'Planning the show…';

// In Showtime, the pointer and the key hint hide after this many milliseconds with no input.
const SHOWTIME_IDLE_MS = 2500;

// A screen this narrow shows the sidebar as a sheet at the bottom. style.css has a media query
// with the same condition; a test checks that the two match.
export const COMPACT_SCREEN = '(max-width: 720px)';
// On a screen this small, the Checks panel starts folded, so it does not cover the view.
const SMALL_VIEW = '(max-width: 1000px), (max-height: 500px)';
// A vertical swipe on the sheet handle or the tab bar of at least this length, CSS pixels,
// changes the height of the sheet.
const SWIPE_LENGTH = 24;

// The browser storage key of the groups that the user folded. A fold is a convenience of one
// viewer, so it is not part of the project.
const FOLDS_KEY = 'drone-show-sim:folded';
// The browser storage key that tells that the user has seen the welcome card.
const WELCOME_KEY = 'drone-show-sim:welcomed';

// The picture of a formation in the storyboard is this many CSS pixels wide and high. The
// style sheet gives the canvas the same size; a test checks that the two match.
export const PICTURE_SIZE = 30;
// The free room at each edge of a picture, CSS pixels.
const PICTURE_MARGIN = 3;
// A picture uses at most this many device pixels for each CSS pixel.
const MAX_PICTURE_RATIO = 3;

// After a key moves the playhead, the timeline readout stays this long, milliseconds.
const KEY_READOUT_MS = 1500;
// The timeline readout keeps this much room from the ends of the transport bar, CSS pixels.
const READOUT_EDGE = 8;

// The keys of the View menu. The menu shows each key beside its view; a test checks that the
// menu and this list match.
/** @type {Map<string, CameraView>} */
export const VIEW_KEYS = new Map([
  ['0', 'show'],
  ['1', 'front'],
  ['2', 'side'],
  ['3', 'top'],
  ['4', 'audience'],
  ['f', 'focus'],
]);

// Shift with the left or the right arrow key moves the playhead this far, seconds.
const KEY_STEP_SECONDS = 1;

// A message shows this long, milliseconds. A message with an Undo or a Redo button stays
// longer, so that the user has time to read it and to click the button.
const NOTICE_MS = 4000;
const NOTICE_ACTION_MS = 7000;
// After the pointer or the keyboard focus leaves the message, it stays this long, milliseconds.
const NOTICE_LINGER_MS = 2000;

/**
 * The button of a message: Undo, Redo, or no button.
 * @typedef {'undo' | 'redo' | null} NoticeAction
 */

/**
 * @param {Actions} actions
 */
export function createUi(actions) {
  let droneCount = 0;
  // The formation that the sidebar edits, for the overlay of a dropped file.
  let editedFormation = 0;
  /** @type {LivePredicate} */
  const isLive = (key, value) =>
    !SLOW_FIELDS.includes(key) ||
    Math.max(droneCount, key === 'count' ? value : 0) <= LIVE_SLIDER_MAX_DRONES;

  const fleetFields = buildFields(
    byId('fleet-fields'),
    FLEET_FIELDS.filter((field) => FLEET_KEYS.includes(field.key)),
    actions.setFleet,
    isLive,
  );
  const limitFields = buildFields(
    byId('limit-fields'),
    FLEET_FIELDS.filter((field) => !FLEET_KEYS.includes(field.key)),
    actions.setFleet,
    isLive,
  );
  // A new flight volume needs no new assignment, so its slider is live for every fleet size.
  const volumeFields = buildFields(byId('volume-fields'), VOLUME_FIELDS, actions.setVolume, () => true);
  const spreadToPass = /** @type {HTMLInputElement} */ (byId('spread-to-pass'));
  spreadToPass.addEventListener('change', () => actions.setSpreadToPass(spreadToPass.checked));
  const formationFields = buildFields(
    byId('formation-fields'),
    FORMATION_FIELDS,
    actions.setFormation,
    isLive,
  );
  const motionFields = buildFields(byId('motion-fields'), MOTION_FIELDS, actions.setFormation, isLive);

  byId('version').textContent = `Version ${VERSION.milestone} · ${VERSION.date}`;

  const undo = /** @type {HTMLButtonElement} */ (byId('undo'));
  const redo = /** @type {HTMLButtonElement} */ (byId('redo'));
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  undo.title = `Undo (${mac ? '⌘Z' : 'Ctrl+Z'})`;
  redo.title = `Redo (${mac ? '⇧⌘Z' : 'Ctrl+Shift+Z'})`;
  undo.addEventListener('click', actions.undo);
  redo.addEventListener('click', actions.redo);
  const notice = wireNotice(actions);

  const projectMenu = /** @type {HTMLDetailsElement} */ (byId('project-menu'));
  const viewMenu = /** @type {HTMLDetailsElement} */ (byId('view-menu'));
  const menus = [projectMenu, viewMenu];
  const closeMenus = () => menus.forEach((menu) => (menu.open = false));
  // A choice in a menu closes it. So does a press outside it.
  for (const menu of menus) {
    menu.addEventListener('click', (event) => {
      if (/** @type {HTMLElement} */ (event.target).closest('.menu-items button')) menu.open = false;
    });
  }
  document.addEventListener('pointerdown', (event) => {
    for (const menu of menus) {
      if (menu.open && !menu.contains(/** @type {Node} */ (event.target))) menu.open = false;
    }
  });
  const shortcuts = wireShortcuts(mac);
  byId('new-show').addEventListener('click', actions.newShow);
  byId('export-project').addEventListener('click', () => {
    download(PROJECT_FILE_NAME, actions.projectText());
    notice.show(`Exported the project to ${PROJECT_FILE_NAME}.`);
  });
  const projectError = byId('project-error');
  wireDroneExport(actions, projectError, notice.show);
  wireFilePicker(byId('import-project'), byId('project-file'), projectError, (fileName, text) =>
    actions.importProject(text, fileName),
  );
  /**
   * Opens a demo show. A note on the 3D view says that it loads, and the error box of the
   * Project menu tells when it does not.
   * @param {import('./demos.js').Demo} demo
   */
  const openDemo = async (demo) => {
    showMessage(projectError, await withNote(`Loading ${demo.name}…`, () => loadDemo(demo, actions.importProject)));
  };
  buildDemoList(byId('demo-list'), openDemo);
  const welcome = wireWelcome(actions, openDemo);

  const storyboard = buildStoryboard(byId('formation-list'), actions.selectFormation, actions.moveFormationTo);
  const addFormation = /** @type {HTMLButtonElement} */ (byId('add-formation'));
  const removeFormation = /** @type {HTMLButtonElement} */ (byId('remove-formation'));
  const duplicateFormation = /** @type {HTMLButtonElement} */ (byId('duplicate-formation'));
  const moveEarlier = /** @type {HTMLButtonElement} */ (byId('move-formation-earlier'));
  const moveLater = /** @type {HTMLButtonElement} */ (byId('move-formation-later'));
  addFormation.addEventListener('click', actions.addFormation);
  duplicateFormation.addEventListener('click', actions.duplicateFormation);
  removeFormation.addEventListener('click', actions.removeFormation);
  moveEarlier.addEventListener('click', () => actions.moveFormation(-1));
  moveLater.addEventListener('click', () => actions.moveFormation(1));
  const landAtEnd = /** @type {HTMLInputElement} */ (byId('land-at-end'));
  landAtEnd.addEventListener('change', () => actions.setLandAtEnd(landAtEnd.checked));
  const landingLightsGroup = byId('landing-lights-group');
  const landingLights = buildFlightLights(byId('landing-lights'), byId('landing-fields'), actions.setLandingLights);
  const landingName = byId('landing-name');
  // The steps that the Preview buttons play: the flight to the edited formation, and the landing.
  let flightStep = 0;
  let landingStep = -1;
  const landingPreview = wirePreview(byId('landing-preview'), () => actions.previewFlight(landingStep));

  const formationTitle = byId('formation-title');
  const shape = /** @type {HTMLSelectElement} */ (byId('shape'));
  for (const [key, { label }] of Object.entries(BUILTIN_SHAPES)) {
    shape.add(new Option(label, key));
  }
  // This option is in the list only while the formation uses an imported shape.
  const fileOption = new Option('', 'file');
  shape.addEventListener('change', () => {
    if (shape.value !== 'file') actions.setShape(shape.value);
  });

  const shapeError = byId('shape-error');
  wireFilePicker(byId('import-shape'), byId('shape-file'), shapeError, actions.importShape);
  const upAxisRow = byId('up-axis-row');
  const upAxis = /** @type {HTMLSelectElement} */ (byId('up-axis'));
  upAxis.addEventListener('change', () => actions.setUpAxis(upAxis.value === 'z' ? 'z' : 'y'));

  const color = /** @type {HTMLInputElement} */ (byId('color'));
  color.addEventListener('input', () => actions.setFormation('color', color.value));
  const colorPattern = /** @type {HTMLSelectElement} */ (byId('color-pattern'));
  const patternOptions = Object.entries(COLOR_PATTERNS).map(([key, label]) => new Option(label, key));
  colorPattern.append(...patternOptions);
  // Only an SVG drawing has colors of its own, so this option is in the list only for one.
  const drawingOption = /** @type {HTMLOptionElement} */ (
    patternOptions.find((option) => option.value === 'drawing')
  );
  colorPattern.addEventListener('change', () => actions.setFormation('colorPattern', colorPattern.value));
  const secondColorRow = byId('second-color-row');
  const secondColor = /** @type {HTMLInputElement} */ (byId('second-color'));
  secondColor.addEventListener('input', () => actions.setFormation('secondColor', secondColor.value));

  const flightLights = buildFlightLights(byId('flight-lights'), byId('flight-light-fields'), actions.setFlightLights);
  const flightName = byId('flight-name');
  const flightPreview = wirePreview(byId('flight-preview'), () => actions.previewFlight(flightStep));

  const chase = /** @type {HTMLSelectElement} */ (byId('chase'));
  for (const [key, label] of Object.entries(CHASE_PATTERNS)) chase.add(new Option(label, key));
  chase.addEventListener('change', () => actions.setFormation('chase', chase.value));
  const chaseBox = byId('chase-fields');
  // A light chase needs no new assignment, so its sliders are live for every fleet size.
  const chaseFields = buildFields(chaseBox, CHASE_FIELDS, actions.setFormation, () => true);

  const spacing = byId('spacing');
  const fit = /** @type {HTMLButtonElement} */ (byId('fit'));
  fit.addEventListener('click', actions.fit);

  const checksStatus = byId('checks-status');
  const checksSummary = byId('checks-summary');
  const checksProblems = byId('checks-problems');
  const duration = byId('duration');
  const outside = byId('outside');
  const lowest = byId('lowest');
  const approach = byId('approach');
  const peakSpeed = byId('peak-speed');

  const showPaths = wireToggle(byId('show-paths'), actions.setShowPaths);
  const showVolume = wireToggle(byId('show-volume'), actions.setShowVolume);
  for (const button of viewMenu.querySelectorAll('button')) {
    button.addEventListener('click', () => actions.showView(/** @type {CameraView} */ (button.dataset.view)));
  }
  const showtime = wireShowtime(actions);
  wireDrop(actions, { project: projectError, shape: shapeError }, notice.showError, () => editedFormation, showtime.isOn);

  const play = byId('play');
  const playLabel = byId('play-label');
  const scrub = /** @type {HTMLInputElement} */ (byId('scrub'));
  const time = byId('time');
  /** The time that the scrubber shows, to set it only when it changes. */
  let shownTime = NaN;
  play.addEventListener('click', actions.togglePlay);
  // The readout over the timeline tells where a jump went.
  byId('previous-formation').addEventListener('click', () => timeline.showAt(actions.jump(-1)));
  byId('next-formation').addEventListener('click', () => timeline.showAt(actions.jump(1)));
  const speed = /** @type {HTMLSelectElement} */ (byId('speed'));
  speed.addEventListener('change', () => {
    actions.setSpeed(Number(speed.value));
    showtime.showSpeed(Number(speed.value));
  });
  const droneCard = buildDroneCard(() => actions.select(-1));
  // On a phone the drone card is a strip at the bottom of the view, and the message sits
  // above it. The style sheet reads the height of the card; a hidden card has none.
  const viewport = byId('viewport');
  new ResizeObserver(([entry]) => {
    const height = Math.round(entry.borderBoxSize[0]?.blockSize ?? 0);
    viewport.style.setProperty('--drone-card-height', `${height}px`);
  }).observe(byId('drone-card'));
  /** The formations of the project, for the names in the drone card. @type {import('./state.js').Formation[]} */
  let shownFormations = [];
  wireFolds();
  // After all the rows are in the sidebar.
  addHelpButtons([byId('sidebar'), byId('checks'), byId('drone-card'), byId('drone-export')]);
  scrub.addEventListener('input', () => actions.seek(scrub.valueAsNumber));
  const timeline = buildTimeline(byId('track'), byId('timeline-blocks'), scrub, actions);

  const droneCountBadge = byId('drone-count');
  const droneList = buildDroneList(byId('drone-list'), actions.select);
  const sheet = wireSheet();
  buildTabs((name) => {
    if (name === 'drones') droneList.opened();
    // A tap on a tab of a sheet that shows only its tab bar opens the sheet.
    sheet.open();
  });
  if (matchMedia(SMALL_VIEW).matches) /** @type {HTMLDetailsElement} */ (byId('checks')).open = false;

  document.addEventListener('keydown', (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    // A dialog over the page keeps its keys: Escape closes it, and Space and the arrows work
    // its controls.
    if (document.querySelector('dialog[open]')) return;
    // Showtime takes two keys only. The panels are hidden, so no other key has a job.
    if (showtime.isOn()) {
      showtime.wake();
      if (event.code === 'Escape') actions.stopShowtime();
      if (event.code === 'Space' && !event.repeat && !target.closest('button')) {
        event.preventDefault();
        actions.togglePlay();
      }
      return;
    }
    if (event.code === 'Escape') {
      closeMenus();
      notice.hide();
      actions.select(-1);
    }

    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || key === 'y')) {
      // In a box that the user types in, the box keeps its own undo for the typing.
      if (target.closest('input[type="number"], input[type="text"], textarea')) return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) actions.redo();
      else actions.undo();
      return;
    }

    // The other keys work with no Ctrl, Alt, or ⌘, and not in a control that uses them: a box,
    // a slider, a list, or the tabs. The readout over the timeline tells where a key moved
    // the playhead.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const inControl = target.closest('input, select, textarea, [role="tab"]') !== null;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (inControl) return;
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      // With Shift the playhead moves a little. Without it, it jumps to a formation.
      timeline.showAt(event.shiftKey ? actions.seekBy(direction * KEY_STEP_SECONDS) : actions.jump(direction));
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      if (inControl) return;
      event.preventDefault();
      timeline.showAt(actions.seek(event.key === 'Home' ? 0 : Infinity));
      return;
    }
    if (event.key === '?') {
      if (inControl) return;
      event.preventDefault();
      closeMenus();
      shortcuts.open();
      return;
    }
    const cameraView = VIEW_KEYS.get(key);
    if (cameraView && !event.repeat) {
      if (inControl) return;
      event.preventDefault();
      closeMenus();
      actions.showView(cameraView);
      return;
    }

    if (event.code !== 'Space' || event.repeat) return;
    // In these controls the Space key already has a job.
    if (target.closest('button, select, summary, textarea, input:not([type="range"])')) return;
    event.preventDefault();
    actions.togglePlay();
  });

  /**
   * Shows if there is a step to undo and a step to redo.
   * @param {boolean} canUndo
   * @param {boolean} canRedo
   */
  function showHistory(canUndo, canRedo) {
    undo.disabled = !canUndo;
    redo.disabled = !canRedo;
  }

  /**
   * Shows the project state and the plan in the controls. Call after each state change.
   * @param {import('./state.js').State} state
   * @param {import('./plan.js').Plan} plan
   * @param {View} view
   */
  function refresh(state, plan, view) {
    const { formations } = state;
    shownFormations = formations;
    editedFormation = view.formation;
    const formation = formations[view.formation];
    const { minSpacing } = state.fleet;
    droneCount = state.fleet.count;
    fleetFields.show(state.fleet);
    limitFields.show(state.fleet);
    spreadToPass.checked = state.spreadToPass;
    volumeFields.show(state.volume);
    droneCountBadge.textContent = String(plan.count);

    storyboard.show(state, plan, view);
    addFormation.disabled = formations.length >= MAX_FORMATIONS;
    duplicateFormation.disabled = formations.length >= MAX_FORMATIONS;
    removeFormation.disabled = formations.length <= 1;
    moveEarlier.disabled = view.formation === 0;
    moveLater.disabled = view.formation === formations.length - 1;
    landAtEnd.checked = state.landAtEnd;
    landingLightsGroup.hidden = !state.landAtEnd;
    landingLights.show(state.landingLights);
    landingStep = state.landAtEnd ? plan.steps.length - 1 : -1;
    landingName.textContent = flightLabel(formations, -1);

    formationTitle.textContent = `Formation ${view.formation + 1} of ${formations.length}`;
    formationFields.show(formation);
    // The animation speed shows only for a drawing with animations that can run.
    motionFields.show({ ...formation, animated: hasAnimations(formation, plan.formations[view.formation]) ? 1 : 0 });
    color.value = formation.color;
    if (formation.source.type === 'svg') colorPattern.add(drawingOption);
    else drawingOption.remove();
    colorPattern.value = formation.colorPattern;
    secondColorRow.hidden = !isGradient(formation);
    secondColor.value = formation.secondColor;
    flightLights.show(formation.flightLights);
    // The flight lights of a formation belong to the flight that arrives at it.
    flightStep = view.formation;
    flightName.textContent = flightLabel(formations, view.formation);
    chase.value = formation.chase;
    chaseBox.hidden = formation.chase === 'off';
    chaseFields.show(formation);

    const { source } = formation;
    if (source.type === 'builtin') {
      fileOption.remove();
      shape.value = source.shape;
    } else {
      fileOption.textContent = `${source.type.toUpperCase()}: ${source.fileName}`;
      shape.add(fileOption);
      shape.value = 'file';
      if (source.type === 'obj') upAxis.value = source.upAxis;
    }
    upAxisRow.hidden = source.type !== 'obj';

    const formationSpacing = plan.formations[view.formation].spacing;
    spacing.textContent = meters(formationSpacing);
    spacing.classList.toggle('warn', isTooClose(formationSpacing, minSpacing));
    fit.disabled = !Number.isFinite(formationSpacing) || formationSpacing <= 0;

    const problems = findProblems(state, plan);
    checksStatus.classList.toggle('warn', problems.length > 0);
    checksSummary.textContent =
      problems.length === 0
        ? 'All checks pass'
        : `${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`;
    // Each problem is a button that shows the problem in the 3D view.
    const items = problems.slice(0, MAX_LISTED_PROBLEMS).map(({ text }, index) => {
      const item = element('li');
      const button = /** @type {HTMLButtonElement} */ (element('button', 'problem-link'));
      button.type = 'button';
      button.textContent = text;
      button.title = `${text} Click to show it.`;
      button.addEventListener('click', () => actions.focusProblem(index));
      item.append(button);
      return item;
    });
    if (problems.length > items.length) {
      const more = element('li');
      more.textContent = `${problems.length - items.length} more`;
      items.push(more);
    }
    checksProblems.replaceChildren(...items);
    checksProblems.hidden = problems.length === 0;

    duration.textContent = clock(plan.total);
    outside.textContent =
      plan.outsideVolume === 0 ? '0' : `${plan.outsideVolume} of ${plan.count}`;
    outside.classList.toggle('warn', plan.outsideVolume > 0);
    lowest.textContent = `${plan.lowestTarget.toFixed(1)} m`;
    lowest.classList.toggle('warn', isBelowGround(plan.lowestTarget));
    approach.textContent = meters(plan.closestApproach);
    approach.classList.toggle('warn', isTooClose(plan.closestApproach, minSpacing));
    peakSpeed.textContent = `${plan.peakSpeed.toFixed(1)} m/s`;

    showPaths.show(view.showPaths);
    showVolume.show(view.showVolume);
    scrub.max = String(plan.total);
    // A new maximum can move the thumb, so the next frame sets the value again.
    shownTime = NaN;
    timeline.show(state, plan, view);
  }

  /**
   * Shows the timeline position and the live drone data. Call for each frame.
   * @param {import('./plan.js').Plan} plan
   * @param {View} view
   * @param {Float32Array} positions position of each drone at the view time, xyz
   * @param {Float32Array} colors light color of each drone at the view time, red, green, blue
   * @param {Float32Array} brightness brightness of each light at the view time
   */
  function showFrame(plan, view, positions, colors, brightness) {
    // The drone list reads the layout, so it goes first: a read after a write makes the
    // browser lay out the page at once, in the middle of the frame.
    droneList.show(plan, view, positions);
    // Showtime shows the show only, with no selection.
    const selected = showtime.isOn() ? -1 : view.selected;
    droneCard.show(plan, shownFormations, selected, view.time, positions, colors, brightness);
    // A write of the same value still makes the browser lay out and paint again, so each
    // write happens only when the value changes.
    if (view.time !== shownTime) {
      scrub.value = String(view.time);
      shownTime = view.time;
    }
    const clockText = `${clock(view.time)} / ${clock(plan.total)}`;
    setText(time, clockText);
    // A screen reader says the time of the timeline as the readout shows it, not as seconds.
    if (scrub.getAttribute('aria-valuetext') !== clockText) scrub.setAttribute('aria-valuetext', clockText);
    const playing = String(view.playing);
    if (play.dataset.playing !== playing) play.dataset.playing = playing;
    setText(playLabel, view.playing ? 'Pause' : 'Play');
    const looping = view.loop ? view.loop.step : -1;
    flightPreview.show(looping === flightStep);
    landingPreview.show(looping >= 0 && looping === landingStep);
    timeline.showLoop(looping);
  }

  /**
   * Turns Showtime on or off in the page.
   * @param {boolean} on
   */
  function showShowtime(on) {
    if (on) {
      closeMenus();
      notice.hide();
    }
    showtime.show(on);
  }

  return {
    refresh,
    showFrame,
    showHistory,
    showShowtime,
    showShowtimeState: showtime.state,
    revealDrone: droneList.reveal,
    notify: notice.show,
    showWelcome: welcome.show,
  };
}

/**
 * Connects the message at the bottom of the 3D view. It shows one message at a time. It hides
 * after a time, but not while the pointer or the keyboard focus is on it. A message about a
 * change of the project has a button that undoes the change, or redoes it.
 * @param {Actions} actions
 */
function wireNotice(actions) {
  const box = byId('notice');
  const text = byId('notice-text');
  const button = /** @type {HTMLButtonElement} */ (byId('notice-button'));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {NoticeAction} */
  let action = null;
  let timer = 0;
  let pointerOn = false;
  let keyboardOn = false;

  button.addEventListener('click', () => {
    if (action === 'undo') actions.undo();
    else if (action === 'redo') actions.redo();
  });
  box.addEventListener('pointerenter', () => {
    pointerOn = true;
    clearTimeout(timer);
  });
  box.addEventListener('pointerleave', () => {
    pointerOn = false;
    wait(NOTICE_LINGER_MS);
  });
  box.addEventListener('focusin', () => {
    // A click also gives the button the focus. Only the focus of the keyboard keeps the box.
    keyboardOn = button.matches(':focus-visible');
    if (keyboardOn) clearTimeout(timer);
  });
  box.addEventListener('focusout', () => {
    if (!keyboardOn) return;
    keyboardOn = false;
    wait(NOTICE_LINGER_MS);
  });

  /**
   * Hides the box after a time, unless the pointer or the keyboard focus is on it.
   * @param {number} ms
   */
  function wait(ms) {
    clearTimeout(timer);
    if (!box.hidden && !pointerOn && !keyboardOn) timer = setTimeout(hide, ms);
  }

  function hide() {
    clearTimeout(timer);
    // A box that hides gets no pointerleave or focusout event.
    pointerOn = false;
    keyboardOn = false;
    box.hidden = true;
  }

  /**
   * Shows a message in place of the message before it.
   * @param {string | null} message null hides the box
   * @param {NoticeAction} [next] the button of the message
   */
  function show(message, next = null) {
    if (message === null) {
      hide();
      return;
    }
    const wasHidden = box.hidden;
    box.classList.remove('error');
    action = next;
    text.textContent = message;
    button.textContent = next === 'redo' ? 'Redo' : 'Undo';
    button.hidden = next === null;
    box.hidden = false;
    if (!reducedMotion.matches) {
      // A new box rises into place. A box that shows already gives a small pulse, so that the
      // user sees a new message also when its text is the same as before.
      box.animate(
        wasHidden
          ? [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }]
          : [{ transform: 'scale(0.96)' }, { transform: 'none' }],
        { duration: wasHidden ? 180 : 140, easing: 'ease-out' },
      );
    }
    wait(next === null ? NOTICE_MS : NOTICE_ACTION_MS);
  }

  /**
   * Shows an error message, with no button. It stays as long as a message with a button.
   * @param {string} message
   */
  function showError(message) {
    show(message);
    box.classList.add('error');
    wait(NOTICE_ACTION_MS);
  }

  return { show, showError, hide };
}

/**
 * Connects the dialog that lists the keyboard shortcuts. The ? key and an item of the Project
 * menu open it.
 * @param {boolean} mac true on a Mac, where undo and redo use the ⌘ key
 */
function wireShortcuts(mac) {
  const dialog = /** @type {HTMLDialogElement} */ (byId('shortcuts'));
  if (mac) {
    for (const key of /** @type {NodeListOf<HTMLElement>} */ (dialog.querySelectorAll('kbd[data-mac]'))) {
      key.textContent = key.dataset.mac ?? key.textContent;
    }
  }
  const open = () => {
    if (dialog.open) return;
    dialog.showModal();
    // The browser gives the Close button the focus, and on a short screen it scrolls the list
    // down to the button. The list starts at its top.
    dialog.scrollTop = 0;
  };
  byId('show-shortcuts').addEventListener('click', open);
  return { open };
}

/**
 * Connects the Showtime controls: the end card, full screen, and the hint that hides when the
 * user does nothing.
 * @param {Actions} actions
 */
function wireShowtime(actions) {
  const { body } = document;
  const end = byId('showtime-end');
  let idleTimer = 0;
  let playing = false;
  let ended = false;

  byId('showtime').addEventListener('click', actions.startShowtime);
  // At the end of the timeline, play starts again from the takeoff grid.
  byId('showtime-again').addEventListener('click', actions.togglePlay);
  byId('showtime-leave').addEventListener('click', actions.stopShowtime);
  byId('showtime-close').addEventListener('click', actions.stopShowtime);

  const isOn = () => body.classList.contains('showtime');
  const speedLabel = byId('showtime-speed');

  /** Shows the pointer and the hint, and hides them again after a time with no input. */
  function wake() {
    body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => body.classList.add('idle'), SHOWTIME_IDLE_MS);
  }

  // A finger moves no pointer until it touches the screen, so a touch wakes the hint too.
  for (const type of ['pointermove', 'pointerdown']) {
    document.addEventListener(type, () => {
      if (isOn()) wake();
    });
  }
  // The browser leaves full screen on the Escape key and does not pass the key to the page.
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && isOn()) actions.stopShowtime();
  });

  /** @param {boolean} on */
  function show(on) {
    body.classList.toggle('showtime', on);
    // The next frame shows the pause label and the end card again.
    playing = true;
    ended = false;
    end.hidden = true;
    body.classList.remove('paused', 'ended');
    if (on) {
      // A focused button keeps the Space key for itself, and the buttons are now hidden.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      wake();
      // A page that may not go full screen, for example in a frame, runs Showtime in its window.
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      clearTimeout(idleTimer);
      body.classList.remove('idle');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }

  /**
   * Shows the pause label and the end card. Call for each frame in Showtime.
   * @param {boolean} isPlaying
   * @param {boolean} isEnded true at the end of the timeline
   */
  function state(isPlaying, isEnded) {
    if (isPlaying === playing && isEnded === ended) return;
    playing = isPlaying;
    ended = isEnded;
    end.hidden = !ended;
    body.classList.toggle('paused', !playing && !ended);
    body.classList.toggle('ended', ended);
    if (ended) wake();
  }

  /**
   * Shows the playback speed in the hint when it is not real time.
   * @param {number} speed
   */
  function showSpeed(speed) {
    speedLabel.textContent = speed === 1 ? '' : `${speed}× · `;
  }

  return { isOn, wake, show, state, showSpeed };
}

/**
 * Connects the sheet that the sidebar becomes on a narrow screen. The sheet has three heights:
 * `peek` shows the tab bar only, `half` shares the screen with the 3D view, and `full` leaves a
 * strip of the view. A tap on the handle opens and closes the sheet. A swipe up or down on the
 * handle or the tab bar makes it taller or shorter. On a wide screen the sheet is the sidebar,
 * and its height does nothing.
 * @returns {{open: () => void}} `open` makes a sheet that shows its tab bar only half high
 */
function wireSheet() {
  const heights = ['peek', 'half', 'full'];
  const { body } = document;
  const sidebar = byId('sidebar');
  const handle = byId('sheet-handle');
  /** @param {string} height */
  const set = (height) => {
    body.dataset.sheet = height;
  };
  const step = (/** @type {number} */ by) => {
    const index = heights.indexOf(body.dataset.sheet ?? 'peek');
    set(heights[Math.max(0, Math.min(heights.length - 1, index + by))]);
  };
  set('peek');

  const toggle = () => set(body.dataset.sheet === 'peek' ? 'half' : 'peek');

  // The handle and the tab bar act when the finger lifts. A click can follow; the sheet takes
  // it, so a swipe on a tab changes the height only. A browser can also leave the click out,
  // for example when a tap stops the glide of a fast swipe, so the next press clears the flag.
  let startY = 0;
  let handled = false;
  sidebar.addEventListener(
    'pointerdown',
    (event) => {
      startY = event.clientY;
      handled = false;
    },
    true,
  );
  for (const area of [handle, byId('tabs')]) {
    area.addEventListener('pointerup', (event) => {
      if (!matchMedia(COMPACT_SCREEN).matches) return;
      const dy = event.clientY - startY;
      if (Math.abs(dy) >= SWIPE_LENGTH) step(dy < 0 ? 1 : -1);
      else if (area === handle) toggle();
      else return;
      handled = true;
    });
  }
  sidebar.addEventListener(
    'click',
    (event) => {
      if (!handled) return;
      handled = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true,
  );
  // The Enter and Space keys click the handle with no pointer.
  handle.addEventListener('click', (event) => {
    if (event.detail === 0) toggle();
  });

  // A message in the sheet must not hide under a sheet that shows its tab bar only.
  const open = () => {
    if (body.dataset.sheet === 'peek') set('half');
  };
  const messages = new MutationObserver(() => {
    if (!byId('project-error').hidden || !byId('autosave-error').hidden) open();
  });
  for (const id of ['project-error', 'autosave-error']) {
    messages.observe(byId(id), { attributes: true, attributeFilter: ['hidden'] });
  }
  return { open };
}

/**
 * Makes the title of each group with a `data-fold` key a button that folds the group. The
 * browser storage keeps the folded groups, so they stay folded after a reload.
 */
function wireFolds() {
  /** @type {Set<string>} */
  let folded = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(FOLDS_KEY) ?? '[]');
    if (Array.isArray(saved)) folded = new Set(saved.filter((key) => typeof key === 'string'));
  } catch {
    // No storage, or text that is not valid: every group starts open.
  }
  for (const group of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.group[data-fold]'))) {
    const key = /** @type {string} */ (group.dataset.fold);
    const button = /** @type {HTMLElement} */ (group.querySelector('button.fold'));
    const show = () => {
      group.classList.toggle('folded', folded.has(key));
      button.setAttribute('aria-expanded', String(!folded.has(key)));
    };
    show();
    button.addEventListener('click', () => {
      if (folded.has(key)) folded.delete(key);
      else folded.add(key);
      show();
      try {
        localStorage.setItem(FOLDS_KEY, JSON.stringify([...folded]));
      } catch {
        // The folds then last until the page closes.
      }
    });
  }
}

/**
 * Builds the card of the selected drone over the 3D view: its number, what it does, where it
 * is, its speed, its light, and its cells of the takeoff grid.
 * @param {() => void} onClose clears the selection
 */
function buildDroneCard(onClose) {
  const card = byId('drone-card');
  const swatch = byId('drone-card-swatch');
  const title = byId('drone-card-title');
  const activity = byId('drone-card-activity');
  const position = byId('drone-card-position');
  const height = byId('drone-card-height');
  const speed = byId('drone-card-speed');
  const light = byId('drone-card-light');
  const takeoff = byId('drone-card-takeoff');
  const landing = byId('drone-card-landing');
  byId('drone-card-close').addEventListener('click', onClose);
  let shownSwatch = '';

  /**
   * Shows the card of one drone at one time, or hides the card.
   * @param {import('./plan.js').Plan} plan
   * @param {import('./state.js').Formation[]} formations
   * @param {number} drone index of the selected drone, or -1 for none
   * @param {number} time seconds from the start of the timeline
   * @param {Float32Array} positions position of each drone at this time, xyz
   * @param {Float32Array} colors light color of each drone at this time, red, green, blue
   * @param {Float32Array} brightness brightness of each light at this time
   */
  function show(plan, formations, drone, time, positions, colors, brightness) {
    const visible = drone >= 0 && drone < plan.count;
    if (card.hidden === visible) card.hidden = !visible;
    if (!visible) return;
    const o = drone * 3;
    setText(title, `Drone ${drone + 1}`);
    setText(activity, activityText(droneActivity(plan, drone, time), formations));
    setText(position, `x ${positions[o].toFixed(1)} · y ${positions[o + 1].toFixed(1)} m`);
    setText(height, `${positions[o + 2].toFixed(1)} m`);
    setText(speed, `${speedAt(plan, drone, time).toFixed(1)} m/s`);
    const rgb = [colors[o], colors[o + 1], colors[o + 2]];
    setText(light, `${hexColor(rgb)} · ${Math.round(brightness[drone] * 100)}%`);
    // The dot shows the light as the audience sees it: the color times the brightness, at
    // most full brightness.
    const seen = Math.min(1, brightness[drone]);
    const dot = `rgb(${rgb.map((channel) => Math.round(Math.min(1, channel * seen) * 255)).join(', ')})`;
    if (dot !== shownSwatch) {
      swatch.style.color = dot;
      shownSwatch = dot;
    }
    setText(takeoff, cellText(plan.count, drone));
    setText(landing, plan.landingCells ? cellText(plan.count, plan.landingCells[drone]) : 'No landing');
  }

  return { show };
}

/**
 * Says in words what a drone does, for the drone card.
 * @param {import('./plan.js').DroneActivity} activity
 * @param {import('./state.js').Formation[]} formations
 * @returns {string}
 */
function activityText({ kind, formation, spread }, formations) {
  const name = formations[formation] ? `Formation ${formation + 1}: ${shapeLabel(formations[formation])}` : '';
  switch (kind) {
    case 'ground':
      return 'On the ground, waiting for its row to lift off';
    case 'lift-off':
      return 'Lifting off to the hover layer';
    case 'hover':
      return formation >= 0 ? 'At the hover layer, waiting for the other rows' : 'At the hover layer, waiting for its row to land';
    case 'flight': {
      const where = formation >= 0 ? `Flying to ${name}` : 'Flying back to land';
      return spread ? `${where}, with a spread` : where;
    }
    case 'hold':
      return `Holding in ${name}`;
    case 'touchdown':
      return 'Landing';
    case 'landed':
      return 'Landed';
  }
}

/**
 * Names a cell of the takeoff grid, counted from 1 as the user counts.
 * @param {number} count number of drones
 * @param {number} cell index of the cell
 */
function cellText(count, cell) {
  const { row, column } = gridCell(count, cell);
  return `Row ${row + 1}, column ${column + 1}`;
}

/**
 * Writes a color as `#rrggbb`, as a color box of the sidebar shows it.
 * @param {number[]} rgb red, green, blue, each 0 to 1
 */
function hexColor(rgb) {
  return `#${rgb.map((channel) => Math.round(Math.min(1, Math.max(0, channel)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Sets the text of an element when it changes. A new text, even the same one, makes the
 * browser lay out and paint the element again.
 * @param {Element} node
 * @param {string} text
 */
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/**
 * Formats a time for the transport bar and the checks panel.
 * @param {number} seconds
 * @returns {string} minutes, seconds, and tenths, for example "1:05.3"
 */
function clock(seconds) {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return `${minutes}:${rest}`;
}

/**
 * Makes a button an on and off switch. The button shows its state in `aria-pressed`.
 * @param {HTMLElement} button
 * @param {(on: boolean) => void} onChange
 */
function wireToggle(button, onChange) {
  /** @param {boolean} on */
  const show = (on) => button.setAttribute('aria-pressed', String(on));
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    show(on);
    onChange(on);
  });
  return { show };
}

/**
 * @param {import('./state.js').Formation} formation
 * @returns {boolean} true when the formation blends two colors
 */
function isGradient({ colorPattern }) {
  return colorPattern === 'rising' || colorPattern === 'across' || colorPattern === 'outward';
}

/**
 * @param {import('./state.js').Formation} formation
 * @param {import('./plan.js').FormationChecks} checks the checks of the formation, which count
 *   the moving parts and the animated lights of its drawing
 * @returns {boolean} true when the SVG drawing of the formation has animations that can run in
 *   its hold: moving parts, or animated lights with the drawing colors
 */
function hasAnimations({ colorPattern }, { parts, lights }) {
  return parts > 0 || (lights > 0 && colorPattern === 'drawing');
}

/**
 * Names a flight by its two stops: "Takeoff → 1 Sphere", "1 Sphere → 2 Heart", or
 * "3 Torus → Landing".
 * @param {import('./state.js').Formation[]} formations
 * @param {number} formation index of the formation that the flight goes to, or -1 for the landing
 */
function flightLabel(formations, formation) {
  const stop = (/** @type {number} */ index) => `${index + 1} ${shapeLabel(formations[index])}`;
  if (formation < 0) return `${stop(formations.length - 1)} → Landing`;
  return `${formation === 0 ? 'Takeoff' : stop(formation - 1)} → ${stop(formation)}`;
}

/** The places of the drones in a storyboard picture, across and up. */
const pictureScratch = new Float32Array(MAX_DRONES * 2);

/**
 * Draws a small picture of a formation as the audience sees it from the audience seat, in the
 * light colors of its drones.
 * @param {HTMLCanvasElement} canvas
 * @param {Float32Array} points position of each drone, xyz
 * @param {Float32Array} colors light color of each drone, red, green, blue, each 0 to 1
 * @param {number} count number of drones
 * @param {number} ratio device pixels for each CSS pixel
 */
function drawPicture(canvas, points, colors, count, ratio) {
  const side = Math.round(PICTURE_SIZE * ratio);
  // A new size also clears the canvas.
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d');
  if (!context || count === 0) return;
  const view = seatView(points, count, pictureScratch);
  let left = Infinity;
  let right = -Infinity;
  let low = Infinity;
  let high = -Infinity;
  for (let drone = 0; drone < count; drone++) {
    const x = view[drone * 2];
    const y = view[drone * 2 + 1];
    if (Number.isNaN(x)) continue;
    left = Math.min(left, x);
    right = Math.max(right, x);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  if (left > right) return;
  // A dot is smaller when more drones share the picture, but at least one CSS pixel.
  const dot = Math.max(1, Math.round(Math.max(1, Math.min(2.5, PICTURE_SIZE / Math.sqrt(count) / 2)) * ratio));
  const room = side - 2 * Math.round(PICTURE_MARGIN * ratio) - dot;
  const span = Math.max(right - left, high - low);
  const scale = span > 0 ? room / span : 0;
  const middleX = (left + right) / 2;
  const middleY = (low + high) / 2;
  const image = context.createImageData(side, side);
  const { data } = image;
  // A large dot leaves out its corners, so it looks round.
  const round = dot >= 4;
  for (let drone = 0; drone < count; drone++) {
    const x = view[drone * 2];
    if (Number.isNaN(x)) continue;
    const px = Math.round(side / 2 + (x - middleX) * scale - dot / 2);
    const py = Math.round(side / 2 - (view[drone * 2 + 1] - middleY) * scale - dot / 2);
    const red = Math.round(Math.min(1, colors[drone * 3]) * 255);
    const green = Math.round(Math.min(1, colors[drone * 3 + 1]) * 255);
    const blue = Math.round(Math.min(1, colors[drone * 3 + 2]) * 255);
    for (let row = 0; row < dot; row++) {
      for (let column = 0; column < dot; column++) {
        if (round && (row === 0 || row === dot - 1) && (column === 0 || column === dot - 1)) continue;
        const at = ((py + row) * side + px + column) * 4;
        data[at] = red;
        data[at + 1] = green;
        data[at + 2] = blue;
        data[at + 3] = 255;
      }
    }
  }
  context.putImageData(image, 0, 0);
}

/**
 * Builds the storyboard list: one row per formation, in show order. A row starts with a picture
 * of its formation. A drag of the grip at the end of a row moves that formation to a new place.
 * @param {HTMLElement} list
 * @param {(index: number) => void} onSelect
 * @param {(from: number, to: number) => void} onMove
 */
function buildStoryboard(list, onSelect, onMove) {
  /** @type {HTMLButtonElement[]} */
  const rows = [];
  /**
   * What the picture of each row shows. A picture changes only with its formation, the drone
   * count, and the pixel ratio of the screen, and the state is never changed in place, so a
   * picture is drawn again only when one of the three is new.
   * @type {{formation: import('./state.js').Formation, count: number, ratio: number}[]}
   */
  const drawn = [];

  /**
   * A drag of a row by its grip: the place of the row, the place where it would land, the
   * pointer, and the distance from one row to the next. Null when no drag runs.
   * @type {{from: number, to: number, pointerId: number, startY: number, pitch: number, moved: boolean} | null}
   */
  let drag = null;
  // The click that ends a drag does not select a formation. Some browsers send no click after
  // a drag by touch, so each new press clears this.
  let skipClick = false;
  list.addEventListener('pointerdown', () => (skipClick = false), true);

  /** @param {number} from @param {PointerEvent} event */
  function startDrag(from, event) {
    if (event.button !== 0 || drag || rows.length < 2) return;
    // No text selection, and no scroll on a touch screen.
    event.preventDefault();
    /** @type {HTMLElement} */ (event.currentTarget).setPointerCapture(event.pointerId);
    const tops = rows.map((row) => row.getBoundingClientRect().top);
    drag = { from, to: from, pointerId: event.pointerId, startY: event.clientY, pitch: tops[1] - tops[0], moved: false };
    list.classList.add('sorting');
    rows[from].parentElement?.classList.add('dragging');
  }

  /** @param {PointerEvent} event */
  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { from, pitch } = drag;
    const last = rows.length - 1;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dy) > DRAG_THRESHOLD) drag.moved = true;
    // The row follows the pointer, but not past the ends of the list. The rows that it
    // passes step aside to show where it lands.
    const offset = Math.min((last - from) * pitch, Math.max(-from * pitch, dy));
    const to = from + Math.round(offset / pitch);
    drag.to = to;
    rows.forEach((row, index) => {
      let shift = 0;
      if (index === from) shift = offset;
      else if (index > from && index <= to) shift = -pitch;
      else if (index < from && index >= to) shift = pitch;
      const item = /** @type {HTMLElement} */ (row.parentElement);
      item.style.transform = shift === 0 ? '' : `translateY(${shift}px)`;
    });
  }

  /** @param {PointerEvent} event @param {boolean} commit */
  function endDrag(event, commit) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { from, to, moved } = drag;
    drag = null;
    // The rows go back to their places at once, with no transition. The move then puts the
    // formations in the new order, so the list looks as it did at the end of the drag.
    list.classList.remove('sorting');
    for (const row of rows) {
      const item = /** @type {HTMLElement} */ (row.parentElement);
      item.style.transform = '';
      item.classList.remove('dragging');
    }
    skipClick = moved;
    if (commit && to !== from) onMove(from, to);
  }

  /**
   * @param {import('./state.js').State} state
   * @param {import('./plan.js').Plan} plan
   * @param {View} view
   */
  function show(state, plan, view) {
    // The rows stay in the page and only their contents change. A row that the user
    // tabbed to then keeps the keyboard focus.
    while (rows.length < state.formations.length) {
      const index = rows.length;
      const row = element('button', 'formation-row');
      row.type = 'button';
      const picture = element('canvas', 'picture');
      picture.setAttribute('aria-hidden', 'true');
      // The name, and under it a line about the hold and the lights.
      const text = element('span', 'text');
      text.append(element('span', 'name'), element('span', 'meta'));
      row.append(picture, element('span', 'number'), text, element('span', 'problem'));
      // A grip to drag the row to a new place. The Earlier and Later buttons do the same for
      // the keyboard, so the grip is not in the accessibility tree.
      const grip = element('span', 'grip');
      grip.setAttribute('aria-hidden', 'true');
      grip.title = 'Drag to move the formation';
      grip.addEventListener('pointerdown', (event) => startDrag(index, event));
      grip.addEventListener('pointermove', moveDrag);
      grip.addEventListener('pointerup', (event) => endDrag(event, true));
      grip.addEventListener('pointercancel', (event) => endDrag(event, false));
      row.append(grip);
      row.addEventListener('click', () => {
        if (skipClick) skipClick = false;
        else onSelect(index);
      });
      const item = element('li');
      item.append(row);
      list.append(item);
      rows.push(row);
    }
    while (rows.length > state.formations.length) rows.pop()?.parentElement?.remove();
    drawn.length = Math.min(drawn.length, rows.length);
    const ratio = Math.min(MAX_PICTURE_RATIO, window.devicePixelRatio || 1);

    state.formations.forEach((formation, index) => {
      const row = rows[index];
      const [picture, number, text, problem] = /** @type {HTMLElement[]} */ ([...row.children]);
      const [name, meta] = /** @type {HTMLElement[]} */ ([...text.children]);
      const problems = formationProblems(plan, index, state.fleet);
      row.setAttribute('aria-current', String(index === view.formation));
      const last = drawn[index];
      if (!last || last.formation !== formation || last.count !== plan.count || last.ratio !== ratio) {
        // Step k flies to formation k, so its end is the formation as its hold starts.
        const step = plan.steps[index];
        drawPicture(/** @type {HTMLCanvasElement} */ (picture), step.to, step.colors, plan.count, ratio);
        drawn[index] = { formation, count: plan.count, ratio };
      }
      number.textContent = String(index + 1);
      name.textContent = shapeLabel(formation);
      const turn = formation.turnRate === 0 ? '' : ` · ${formation.turnRate}°/s`;
      const swings = /** @type {const} */ (['sway', 'rock', 'roll']).filter((swing) => formation[`${swing}Angle`] !== 0);
      const motion = swings.length === 0 ? '' : ` · ${swings.join('/')}`;
      const animated = formation.animationSpeed > 0 && hasAnimations(formation, plan.formations[index]) ? ' · animated' : '';
      const { effect: lightEffect } = formation.flightLights;
      const effect = lightEffect === 'blend' ? '' : ` · ${FLIGHT_EFFECTS[lightEffect].toLowerCase()}`;
      const lights = formation.chase === 'off' ? '' : ' · chase';
      meta.textContent = `${formation.holdSeconds} s${turn}${motion}${animated}${effect}${lights}`;
      problem.textContent = problems.length > 0 ? '!' : '';
      row.title = problems.join(' ');
    });
  }

  return { show };
}

/**
 * Connects a Preview button. It shows Stop while its preview plays.
 * @param {HTMLElement} button
 * @param {() => void} onClick
 * @returns {{show: (on: boolean) => void}}
 */
function wirePreview(button, onClick) {
  const label = /** @type {HTMLElement} */ (button.querySelector('.preview-label'));
  button.addEventListener('click', onClick);
  let shown = false;
  /** @param {boolean} on */
  function show(on) {
    if (on === shown) return;
    shown = on;
    button.setAttribute('aria-pressed', String(on));
    label.textContent = on ? 'Stop' : 'Preview';
  }
  return { show };
}

/**
 * Builds the controls of a set of flight lights: the list of effects, and under it the settings
 * of the effect that is chosen. Each setting shows only for the effects that use it. The
 * settings need no new assignment, so their sliders are live for every fleet size.
 * @param {HTMLElement} list the select element of the effect
 * @param {HTMLElement} box the container of the settings
 * @param {(key: string, value: number | string) => void} onChange
 * @returns {{show: (lights: import('./state.js').FlightLights) => void}}
 */
function buildFlightLights(list, box, onChange) {
  const select = /** @type {HTMLSelectElement} */ (list);
  for (const [key, label] of Object.entries(FLIGHT_EFFECTS)) select.add(new Option(label, key));
  select.addEventListener('change', () => onChange('effect', select.value));

  /**
   * Each row of a setting, with the effects that use it, and a way to show its value.
   * @type {{ row: HTMLElement, effects: string[], show: (lights: import('./state.js').FlightLights) => void }[]}
   */
  const rows = [];
  for (const choice of FLIGHT_LIGHT_CHOICES) {
    const row = element('div', choice.options ? 'field choice' : 'field');
    row.title = choice.title;
    const id = `${box.id}-${choice.key}`;
    const label = element('label');
    label.htmlFor = id;
    label.textContent = choice.label;
    /** @type {HTMLSelectElement | HTMLInputElement} */
    let input;
    if (choice.options) {
      input = /** @type {HTMLSelectElement} */ (element('select'));
      for (const [key, name] of Object.entries(choice.options)) input.add(new Option(name, key));
      input.addEventListener('change', () => onChange(choice.key, input.value));
    } else {
      input = /** @type {HTMLInputElement} */ (element('input'));
      input.type = 'color';
      input.addEventListener('input', () => onChange(choice.key, input.value));
    }
    input.id = id;
    row.append(label, input);
    box.append(row);
    rows.push({ row, effects: choice.effects, show: (/** @type {any} */ lights) => (input.value = lights[choice.key]) });
  }
  for (const field of FLIGHT_LIGHT_FIELDS) {
    const row = element('div', 'fields');
    // The id of the row starts the ids of its inputs, so the inputs of the formation and of
    // the landing differ.
    row.id = `${box.id}-${field.key}`;
    box.append(row);
    const fields = buildFields(row, [field], onChange, () => true);
    rows.push({ row, effects: field.effects ?? [], show: fields.show });
  }

  /** @param {import('./state.js').FlightLights} lights */
  function show(lights) {
    select.value = lights.effect;
    box.hidden = !rows.some(({ effects }) => effects.includes(lights.effect));
    for (const { row, effects, show: showValue } of rows) {
      row.hidden = !effects.includes(lights.effect);
      showValue(lights);
    }
  }

  return { show };
}

/**
 * One block of the timeline, as the timeline readout tells about it.
 * @typedef {object} TimelinePart
 * @property {number} end the time when the block ends, seconds
 * @property {string} name the flight or the formation
 * @property {string} detail how long it takes, its flight lights, and a spread
 * @property {string[]} problems
 * @property {string} hint what a click on the block does
 */

/**
 * Builds the timeline strip: one block per transition and one per hold. The width of a block
 * shows how long it takes. A readout over the strip tells the time and the block under the
 * mouse pointer, with a thin line at the pointer. While a finger, the mouse, or a key moves the
 * playhead, the readout tells the time and the block at the playhead.
 * @param {HTMLElement} track the box of the strip and the playhead
 * @param {HTMLElement} strip
 * @param {HTMLInputElement} scrub the playhead
 * @param {Actions} actions
 */
function buildTimeline(track, strip, scrub, actions) {
  /** What a click on each block does. @type {(() => void)[]} */
  let clicks = [];
  /** The flight block of each step. @type {HTMLElement[]} */
  let flights = [];
  strip.addEventListener('click', (event) => {
    const block = /** @type {HTMLElement} */ (event.target).closest('.block');
    if (block) clicks[Number(/** @type {HTMLElement} */ (block).dataset.block)]();
  });

  /** The blocks in time order. @type {TimelinePart[]} */
  let parts = [];
  let total = 0;
  const transport = byId('transport');
  const line = byId('track-pointer');
  const readout = byId('track-readout');
  const readoutTime = byId('track-readout-time');
  const readoutName = byId('track-readout-name');
  const readoutDetail = byId('track-readout-detail');
  const readoutProblems = byId('track-readout-problems');
  const readoutHint = byId('track-readout-hint');
  /** The part that the readout shows, or null. @type {TimelinePart | null} */
  let shownPart = null;
  // The mouse is over the track, at this place.
  let hovering = false;
  let hoverX = 0;
  // A pointer drags the playhead.
  let dragging = false;
  let hideTimer = 0;

  /** @param {number} clientX @returns {number} the time at this place of the strip, seconds */
  function timeAt(clientX) {
    const { left, width } = strip.getBoundingClientRect();
    return width > 0 ? Math.min(1, Math.max(0, (clientX - left) / width)) * total : 0;
  }

  /** @param {number} time @returns {number} the place of this time on the strip, CSS pixels from the window edge */
  function placeOf(time) {
    const { left, width } = strip.getBoundingClientRect();
    return left + (total > 0 ? time / total : 0) * width;
  }

  /**
   * Shows the readout over a place of the strip.
   * @param {number} time seconds
   * @param {number} clientX CSS pixels from the left edge of the window
   * @param {boolean} pointer true to also show the line at the mouse pointer
   */
  function showReadout(time, clientX, pointer) {
    clearTimeout(hideTimer);
    const part = parts.find(({ end }) => time < end) ?? parts[parts.length - 1];
    if (!part) return;
    setText(readoutTime, clock(time));
    if (part !== shownPart) {
      shownPart = part;
      readoutName.textContent = part.name;
      readoutDetail.textContent = part.detail;
      readoutProblems.replaceChildren(
        ...part.problems.map((text) => {
          const item = element('li');
          item.textContent = text;
          return item;
        }),
      );
      readoutProblems.hidden = part.problems.length === 0;
      readoutHint.textContent = part.hint;
    }
    // What a click does matters only to a mouse over the strip, not to a moving playhead.
    readoutHint.hidden = !pointer;
    readout.hidden = false;
    // The readout stays inside the transport bar, which is as wide as the 3D view.
    const box = track.getBoundingClientRect();
    const bounds = transport.getBoundingClientRect();
    const half = readout.offsetWidth / 2;
    const x = Math.min(bounds.right - READOUT_EDGE - half, Math.max(bounds.left + READOUT_EDGE + half, clientX));
    readout.style.left = `${x - box.left}px`;
    line.hidden = !pointer;
    if (pointer) line.style.left = `${clientX - box.left}px`;
  }

  function hideReadout() {
    clearTimeout(hideTimer);
    readout.hidden = true;
    line.hidden = true;
  }

  // A touch on a block is a tap, so only the mouse shows the readout without a drag.
  track.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    hoverX = event.clientX;
    if (!dragging) showReadout(timeAt(hoverX), hoverX, true);
  });
  track.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    if (!dragging) hideReadout();
  });
  scrub.addEventListener('pointerdown', () => {
    dragging = true;
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (!hovering) hideReadout();
  };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  /**
   * Shows the readout at the playhead, with no line, after the scrubber, a key, or a button
   * moved the playhead. A key or a button moves it with no pointer on the track, so then the
   * readout goes after a moment.
   * @param {number} time seconds
   */
  function showAt(time) {
    showReadout(time, placeOf(time), false);
    if (!dragging && !hovering) hideTimer = setTimeout(hideReadout, KEY_READOUT_MS);
  }
  scrub.addEventListener('input', () => showAt(scrub.valueAsNumber));

  /**
   * @param {import('./state.js').State} state
   * @param {import('./plan.js').Plan} plan
   * @param {View} view
   */
  function show(state, plan, view) {
    const { formations } = state;
    const { minSpacing } = state.fleet;
    /** @type {HTMLElement[]} */
    const blocks = [];
    clicks = [];
    flights = [];
    parts = [];
    total = plan.total;
    plan.steps.forEach((step, index) => {
      const landing = step.formation < 0;
      const select = () => actions.selectFormation(step.formation);
      // A click on a flight plays that flight again and again.
      const preview = () => actions.previewFlight(index);
      const colorBefore = formations[index === 0 ? 0 : plan.steps[index - 1].formation].color;
      const colorAfter = landing ? colorBefore : formations[step.formation].color;
      const current = !landing && step.formation === view.formation;
      const problems = landing
        ? landingProblems(step, minSpacing)
        : formationProblems(plan, step.formation, state.fleet);
      // The lift-off and the touchdown are legs of their own, so only the other legs tell
      // that the fleet spreads out.
      const spread = step.legs.filter((leg) => !leg.delays).length > 1;

      const flight = element('div', 'block flight');
      flight.style.flexGrow = String(step.duration);
      flight.style.setProperty('--from', colorBefore);
      flight.style.setProperty('--to', colorAfter);
      flight.dataset.lights = step.lights.effect;
      flight.classList.toggle('problem', problems.length > 0);
      flight.dataset.block = String(clicks.push(preview) - 1);
      flights.push(flight);
      blocks.push(flight);
      parts.push({
        end: step.start + step.duration,
        name: flightLabel(formations, step.formation),
        detail: [
          `Flight, ${step.duration.toFixed(1)} s`,
          ...(step.lights.effect === 'blend' ? [] : [FLIGHT_EFFECTS[step.lights.effect]]),
          ...(spread ? ['the fleet spreads out to pass'] : []),
        ].join(' · '),
        problems,
        hint: landing ? 'Click to preview the landing.' : 'Click to preview the flight.',
      });

      if (!landing) {
        const hold = element('div', 'block hold');
        hold.style.flexGrow = String(step.hold);
        hold.style.setProperty('--to', colorAfter);
        hold.textContent = String(step.formation + 1);
        hold.classList.toggle('current', current);
        hold.classList.toggle('problem', problems.length > 0);
        hold.dataset.block = String(clicks.push(select) - 1);
        blocks.push(hold);
        parts.push({
          end: step.start + step.duration + step.hold,
          name: `${step.formation + 1} ${shapeLabel(formations[step.formation])}`,
          detail: `Hold, ${step.hold} s`,
          problems,
          hint: 'Click to edit the formation.',
        });
      }
    });
    strip.replaceChildren(...blocks);
    // The parts are new, so the readout fills itself again. A click on a block changes the
    // show while the mouse is still over the strip.
    shownPart = null;
    if (hovering && !dragging) showReadout(timeAt(hoverX), hoverX, true);
    else hideReadout();
  }

  /**
   * Marks the flight that a preview plays.
   * @param {number} step index of the step, or -1 for no preview
   */
  function showLoop(step) {
    flights.forEach((flight, index) => flight.classList.toggle('looping', index === step));
  }

  return { show, showLoop, showAt };
}

const TAB_NAMES = ['show', 'fleet', 'drones'];

/**
 * Connects the sidebar tabs. A click on a tab shows its panel and hides the other panels.
 * The left and right arrow keys move between tabs.
 * @param {(name: string) => void} onShow called after a panel comes into view
 */
function buildTabs(onShow) {
  const tabs = TAB_NAMES.map((name) => byId(`tab-${name}`));
  const panels = TAB_NAMES.map((name) => byId(`panel-${name}`));

  /** @param {number} selected index in `TAB_NAMES` */
  function select(selected) {
    tabs.forEach((tab, index) => {
      tab.setAttribute('aria-selected', String(index === selected));
      // Only the selected tab is a Tab key stop. The arrow keys reach the other tabs.
      tab.tabIndex = index === selected ? 0 : -1;
      panels[index].hidden = index !== selected;
    });
    onShow(TAB_NAMES[selected]);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step === 0) return;
      const next = (index + step + tabs.length) % tabs.length;
      select(next);
      tabs[next].focus();
    });
  });
}

// The row height of the drone list when the style sheet does not give one, CSS pixels.
const DRONE_ROW_HEIGHT = 22;

/**
 * Builds the drone list. The list draws only the rows that are in view,
 * so a large fleet costs the same as a small one.
 * @param {HTMLElement} container scroll box; its first child is the sticky header row
 * @param {(drone: number) => void} onSelect
 */
function buildDroneList(container, onSelect) {
  const header = /** @type {HTMLElement} */ (container.firstElementChild);
  // The style sheet sets the row height: a touch screen has taller rows.
  const rowHeight = parseFloat(getComputedStyle(container).getPropertyValue('--drone-row-height')) || DRONE_ROW_HEIGHT;
  // An empty box as tall as all rows. It gives the scroll bar the right range.
  const body = element('div', 'drone-list-body');
  container.append(body);
  /** @type {HTMLElement[]} */
  const rows = [];
  /** @type {(() => void) | null} */
  let redraw = null;
  let selected = -1;

  container.addEventListener('scroll', () => redraw?.());
  // The number of rows in view changes with the height of the box.
  new ResizeObserver(() => redraw?.()).observe(container);
  body.addEventListener('click', (event) => {
    const row = /** @type {HTMLElement} */ (event.target).closest('.drone-row');
    if (row) onSelect(Number(/** @type {HTMLElement} */ (row).dataset.drone));
  });

  /**
   * @param {import('./plan.js').Plan} plan
   * @param {View} view
   * @param {Float32Array} positions
   */
  function show(plan, view, positions) {
    redraw = () => show(plan, view, positions);
    selected = view.selected;
    // Read the layout before any write, so the browser does not lay out the page twice.
    const height = container.clientHeight;
    // A hidden list shows no rows. `opened` and the resize observer draw it when it shows.
    if (height === 0) return;
    const scrollTop = container.scrollTop;
    const bodyHeight = `${plan.count * rowHeight}px`;
    if (body.style.height !== bodyHeight) body.style.height = bodyHeight;

    // The sticky header covers the top of the box, and the body starts below the header,
    // so the first row in view is at the scroll offset.
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(height / rowHeight) + 1;
    const last = Math.min(plan.count, first + visible);
    while (rows.length < last - first) {
      const row = element('div', 'drone-row');
      for (let cell = 0; cell < 5; cell++) row.append(element('span'));
      body.append(row);
      rows.push(row);
    }

    rows.forEach((row, slot) => {
      const drone = first + slot;
      const hidden = drone >= last;
      if (row.hidden !== hidden) row.hidden = hidden;
      if (hidden) return;
      const id = String(drone);
      if (row.dataset.drone !== id) {
        row.dataset.drone = id;
        row.style.transform = `translateY(${drone * rowHeight}px)`;
      }
      row.classList.toggle('selected', drone === view.selected);
      const cells = row.children;
      setText(cells[0], String(drone + 1));
      setText(cells[1], positions[drone * 3].toFixed(1));
      setText(cells[2], positions[drone * 3 + 1].toFixed(1));
      setText(cells[3], positions[drone * 3 + 2].toFixed(1));
      setText(cells[4], speedAt(plan, drone, view.time).toFixed(1));
    });
  }

  /**
   * Scrolls the list so that one drone is in view.
   * @param {number} drone index
   */
  function reveal(drone) {
    // A hidden box has no height and cannot scroll. `opened` does the scroll later.
    if (container.clientHeight === 0) return;
    const top = drone * rowHeight;
    const room = container.clientHeight - header.offsetHeight - rowHeight;
    if (top < container.scrollTop) container.scrollTop = top;
    else if (top > container.scrollTop + room) container.scrollTop = top - room;
  }

  /** Call when the list comes into view. Draws the rows and scrolls to the selected drone. */
  function opened() {
    redraw?.();
    if (selected >= 0) reveal(selected);
  }

  return { show, reveal, opened };
}

/**
 * Makes a button open a file picker, and imports the picked file as text.
 * @param {HTMLElement} button
 * @param {HTMLElement} input a hidden file input
 * @param {HTMLElement} errorBox shows the error message of a failed import
 * @param {(fileName: string, text: string) => string | null} importText returns an error message, or null
 */
function wireFilePicker(button, input, errorBox, importText) {
  const picker = /** @type {HTMLInputElement} */ (input);
  button.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    // Empty the picker, so the same file can be picked again.
    picker.value = '';
    if (!file) return;
    showMessage(errorBox, await importFile(file, importText));
  });
}

/**
 * Reads a file that the user picked or dropped, and imports its text. A note on the 3D view
 * says that the page plans the show.
 * @param {File} file
 * @param {(fileName: string, text: string) => string | null} importText returns an error message, or null
 * @returns {Promise<string | null>} an error message, or null
 */
async function importFile(file, importText) {
  let text;
  try {
    text = await file.text();
  } catch (error) {
    // Only a failed read is expected here. Any other error is a bug and must stay visible.
    if (!(error instanceof DOMException)) throw error;
    return 'The browser could not read the file.';
  }
  return withNote(PLANNING_NOTE, () => importText(file.name, text));
}

/**
 * Fills the demo list of the Project menu. A demo opens like an imported project file, so
 * Undo brings the old show back.
 * @param {HTMLElement} list
 * @param {(demo: import('./demos.js').Demo) => void} openDemo
 */
function buildDemoList(list, openDemo) {
  for (const demo of DEMOS) {
    const button = demoButton(demo);
    button.title = 'Open this demo show. Undo brings the old show back.';
    button.addEventListener('click', () => openDemo(demo));
    list.append(button);
  }
}

/**
 * A button that names a demo, with a line about it under the name.
 * @param {import('./demos.js').Demo} demo
 * @returns {HTMLButtonElement}
 */
function demoButton(demo) {
  const button = /** @type {HTMLButtonElement} */ (element('button', 'demo'));
  button.type = 'button';
  const name = element('span', 'demo-name');
  name.textContent = demo.name;
  const summary = element('span', 'demo-summary');
  summary.textContent = demo.summary;
  button.append(name, summary);
  return button;
}

/**
 * Connects the welcome card. It shows on the first visit only, and offers Showtime, the demos,
 * and the editor. The browser storage remembers that the user has seen it.
 * @param {Actions} actions
 * @param {(demo: import('./demos.js').Demo) => void} openDemo
 */
function wireWelcome(actions, openDemo) {
  const dialog = /** @type {HTMLDialogElement} */ (byId('welcome'));
  for (const demo of DEMOS) {
    const button = demoButton(demo);
    button.addEventListener('click', () => {
      dialog.close();
      openDemo(demo);
    });
    byId('welcome-demos').append(button);
  }
  byId('welcome-watch').addEventListener('click', () => {
    dialog.close();
    actions.startShowtime();
  });
  // Each way out of the card counts: a button, Escape, and a file dropped on the page.
  dialog.addEventListener('close', () => {
    try {
      localStorage.setItem(WELCOME_KEY, '1');
    } catch {
      // With no storage, the card shows again on the next visit.
    }
  });

  /** Shows the card, unless the user has seen it before. */
  function show() {
    try {
      if (localStorage.getItem(WELCOME_KEY) !== null) return;
    } catch {
      // No storage: the card shows.
    }
    dialog.showModal();
  }

  return { show };
}

/**
 * Lets the user drop a file on the page. A project file opens as the show, and an OBJ model
 * or an SVG drawing becomes the shape of the formation that the sidebar edits. An overlay
 * covers the page while a file is over it, and it says what the file will do.
 * @param {Actions} actions
 * @param {{project: HTMLElement, shape: HTMLElement}} errorBoxes the boxes that show the errors
 *   of the Import buttons; a drop uses them too
 * @param {(message: string) => void} showError shows an error message over the 3D view
 * @param {() => number} editedFormation index of the formation that the sidebar edits
 * @param {() => boolean} isShowtime true in Showtime, where the page takes no file
 */
function wireDrop(actions, errorBoxes, showError, editedFormation, isShowtime) {
  const zone = byId('drop-zone');
  const text = byId('drop-text');
  /** @param {DragEvent} event */
  const hasFiles = (event) => event.dataTransfer?.types.includes('Files') ?? false;

  document.addEventListener('dragenter', (event) => {
    if (!hasFiles(event) || isShowtime() || !zone.hidden) return;
    // A dialog over the page would keep the file from the overlay, so it closes.
    for (const dialog of /** @type {NodeListOf<HTMLDialogElement>} */ (document.querySelectorAll('dialog[open]'))) {
      dialog.close();
    }
    text.textContent =
      `A project file (.json) opens as the show. An OBJ model (.obj) or an SVG drawing (.svg) ` +
      `becomes the shape of formation ${editedFormation() + 1}.`;
    zone.hidden = false;
  });
  // The overlay covers the page and its parts take no pointer, so the file leaves the overlay
  // only when it leaves the window, or when the user stops the drag.
  zone.addEventListener('dragleave', (event) => {
    if (event.relatedTarget === null || !zone.contains(/** @type {Node} */ (event.relatedTarget))) zone.hidden = true;
  });
  // Without this, the browser opens a file that is dropped on the page in place of the page.
  document.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = zone.hidden ? 'none' : 'copy';
  });
  document.addEventListener('drop', async (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    const taken = !zone.hidden;
    zone.hidden = true;
    const files = event.dataTransfer?.files;
    if (!taken || !files || files.length === 0) return;
    // Each file has its own job, so the page does not guess which of several files to open.
    if (files.length > 1) {
      showError(`Drop only one file. You dropped ${files.length} files.`);
      return;
    }
    const file = files[0];
    /** @type {[HTMLElement, (fileName: string, text: string) => string | null] | null} */
    const route = /\.json$/i.test(file.name)
      ? [errorBoxes.project, (fileName, text) => actions.importProject(text, fileName)]
      : /\.(obj|svg)$/i.test(file.name)
        ? [errorBoxes.shape, actions.importShape]
        : null;
    if (!route) {
      showError(`The page cannot open ${file.name}. Drop a project file (.json), an OBJ model (.obj), or an SVG drawing (.svg).`);
      return;
    }
    const [box, importText] = route;
    const error = await importFile(file, importText);
    // The box keeps the error, and the message shows it where the file fell.
    showMessage(box, error);
    if (error !== null) showError(error);
  });
}

/**
 * Fetches the project file of a demo and opens it.
 * @param {import('./demos.js').Demo} demo
 * @param {Actions['importProject']} importProject returns an error message, or null
 * @returns {Promise<string | null>} an error message, or null
 */
async function loadDemo(demo, importProject) {
  let text;
  try {
    const response = await fetch(demo.file);
    if (!response.ok) {
      return `The demo "${demo.name}" did not load. The server answered ${response.status}.`;
    }
    text = await response.text();
  } catch (error) {
    // Only a failed fetch is expected here. Any other error is a bug and must stay visible.
    if (!(error instanceof TypeError)) throw error;
    return `The demo "${demo.name}" did not load. Check the network connection.`;
  }
  return importProject(text, `the demo "${demo.name}"`);
}

/**
 * Runs work that can pause the page, such as the plan of a large show. A note on the 3D view
 * says what happens. The work starts after the browser has drawn the note.
 * @template T
 * @param {string} note
 * @param {() => T | Promise<T>} work
 * @returns {Promise<T>}
 */
async function withNote(note, work) {
  const box = byId('view-busy');
  box.textContent = note;
  box.hidden = false;
  // A frame callback runs before the browser draws the frame. A timer that it starts runs after.
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
  try {
    return await work();
  } finally {
    box.hidden = true;
  }
}

/**
 * @param {HTMLElement} box
 * @param {string | null} message null hides the box
 */
function showMessage(box, message) {
  box.textContent = message ?? '';
  box.hidden = message === null;
}

/**
 * Saves data as a file on the user's computer.
 * @param {string} fileName
 * @param {string | Uint8Array<ArrayBuffer>} data
 * @param {string} [type] media type
 */
function download(fileName, data, type = 'application/json') {
  const link = element('a');
  const url = URL.createObjectURL(new Blob([data], { type }));
  link.href = url;
  link.download = fileName;
  link.click();
  // A large file can start to download after the click returns, so the address stays a while.
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME);
}

// The address of a file to download stays valid this long, milliseconds.
const DOWNLOAD_URL_LIFETIME = 60_000;

/**
 * Connects the dialog of the export for drones. The Project menu opens it. The dialog shows
 * what the file holds and the reasons not to fly the show yet, and its Export button makes the
 * file.
 * @param {Actions} actions
 * @param {HTMLElement} errorBox shows a failed export
 * @param {(message: string) => void} notify shows a message about the finished export
 */
function wireDroneExport(actions, errorBox, notify) {
  const dialog = /** @type {HTMLDialogElement} */ (byId('drone-export'));
  const formatList = /** @type {HTMLSelectElement} */ (byId('export-format'));
  const rate = /** @type {HTMLSelectElement} */ (byId('export-rate'));
  const summary = byId('export-summary');
  const warnings = byId('export-warnings');
  for (const [key, { label }] of Object.entries(EXPORT_FORMATS)) formatList.add(new Option(label, key));
  const format = () => /** @type {import('./export.js').ExportFormatKey} */ (formatList.value);

  /** Shows the frame rates and the text of the format, with its own first frame rate. */
  function showFormat() {
    const { rates, rate: first, about, axes } = EXPORT_FORMATS[format()];
    rate.replaceChildren(...rates.map((fps) => new Option(`${fps} per second`, String(fps))));
    rate.value = String(first);
    byId('export-about').textContent = about;
    byId('export-axes').textContent = axes;
  }

  function show() {
    const { count, total, problems, lands } = actions.droneExportInfo();
    const parts = [`${count} drones`, clock(total)];
    if (format() === 'skybrush-csv') {
      const lines = frameTimes(total, Number(rate.value)).length;
      parts.push(`${lines.toLocaleString('en-US')} lines per drone`);
    }
    summary.textContent = parts.join(' · ');
    const reasons = [];
    if (problems > 0) {
      reasons.push(`The Checks panel lists ${problems} ${problems === 1 ? 'problem' : 'problems'}. Fix them before the show flies.`);
    }
    if (!lands) reasons.push('The show does not land: the drones end it in the air.');
    warnings.replaceChildren(
      ...reasons.map((text) => {
        const item = element('li');
        item.textContent = text;
        return item;
      }),
    );
    warnings.hidden = reasons.length === 0;
  }

  formatList.addEventListener('change', () => {
    showFormat();
    show();
  });
  rate.addEventListener('change', show);
  showFormat();
  byId('export-drones').addEventListener('click', () => {
    show();
    // Escape closes a dialog and keeps its last answer, so the answer starts empty.
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'export') return;
    const { fileName, type } = EXPORT_FORMATS[format()];
    try {
      const data = await withNote('Exporting the show for drones…', () => actions.exportForDrones(format(), Number(rate.value)));
      download(fileName, data, type);
      showMessage(errorBox, null);
      notify(`Exported the show for drones to ${fileName}.`);
    } catch (error) {
      showMessage(errorBox, `The export failed. ${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

/**
 * @param {number} distance meters; Infinity when fewer than two drones exist
 */
function meters(distance) {
  return Number.isFinite(distance) ? `${distance.toFixed(2)} m` : 'n/a';
}

/**
 * Tells if a slider applies each step of a drag.
 * @callback LivePredicate
 * @param {string} key field key
 * @param {number} value the value under the slider thumb
 * @returns {boolean}
 */

/**
 * Gives each row that has an explanation (a `title`) a help button beside its label: the rows
 * of the sidebar, and the readouts of the Checks panel. A touch screen shows no tooltips, so
 * there a tap on the button shows the explanation under the row. One explanation shows at a
 * time. The style sheet shows the buttons on touch screens only.
 * @param {HTMLElement[]} roots
 */
function addHelpButtons(roots) {
  /** The button and the text of the explanation that shows. @type {{button: HTMLElement, text: HTMLElement} | null} */
  let open = null;
  const closeHelp = () => {
    if (!open) return;
    open.button.setAttribute('aria-expanded', 'false');
    open.text.hidden = true;
    open = null;
  };
  let count = 0;
  const rows = roots.flatMap((root) => [...root.querySelectorAll('.field[title], .check-row[title], dl > div[title]')]);
  for (const row of rows) {
    // A readout of the Checks panel is a term and its value in a description list. Its
    // explanation is one more description of the term.
    const readout = row.parentElement?.tagName === 'DL';
    const label = /** @type {HTMLElement} */ (row.firstElementChild);
    const text = element(readout ? 'dd' : 'p', 'help-text');
    text.id = `help-${count++}`;
    text.textContent = /** @type {HTMLElement} */ (row).title;
    text.hidden = true;
    const button = element('button', 'help-button');
    button.setAttribute('type', 'button');
    button.textContent = '?';
    button.setAttribute('aria-label', `About ${label.textContent?.trim()}`);
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', text.id);
    button.addEventListener('click', () => {
      const wasOpen = open?.button === button;
      closeHelp();
      if (wasOpen) return;
      open = { button, text };
      button.setAttribute('aria-expanded', 'true');
      text.hidden = false;
    });
    // A screen reader reads the explanation when a control of the row takes the focus.
    for (const control of row.querySelectorAll('input, select')) control.setAttribute('aria-describedby', text.id);
    if (readout) {
      label.append(button);
    } else {
      // The label and the button share the first cell of the row. A button cannot go inside
      // the label: a label holds no other control than its own.
      const cell = element('span', 'label-cell');
      label.replaceWith(cell);
      cell.append(label, button);
    }
    row.append(text);
  }
}

/**
 * Builds one row per field: a label, a slider for fields that ask for one, and a number box.
 * @param {HTMLElement} container
 * @param {import('./state.js').NumberField[]} fields
 * @param {(key: string, value: number) => void} onChange
 * @param {LivePredicate} isLive
 */
function buildFields(container, fields, onChange, isLive) {
  /** @type {Map<string, HTMLInputElement[]>} */
  const inputs = new Map();
  /** @type {Record<string, any>} */
  let shown = {};

  /** Rows that the sidebar shows only when another field is not 0. @type {[HTMLElement, string][]} */
  const dependent = [];

  for (const field of fields) {
    const id = `${container.id}-${field.key}`;
    const row = element('div', field.slider ? 'field with-slider' : 'field');
    if (field.title) row.title = field.title;
    if (field.dependsOn) dependent.push([row, field.dependsOn]);

    const label = element('label');
    label.htmlFor = id;
    label.textContent = field.label;
    row.append(label);

    const box = element('span', 'number-box');
    const number = numberInput(field, 'number');
    number.id = id;
    const unit = element('span', 'unit');
    unit.textContent = field.unit;
    box.append(number, unit);

    const fieldInputs = [number];
    // A number box reports a change when the user commits the value.
    number.addEventListener('change', () => commit(field, number));

    if (field.slider) {
      const slider = numberInput(field, 'range');
      slider.className = 'slider';
      slider.setAttribute('aria-label', field.label);
      slider.addEventListener('input', () => {
        setFill(slider);
        const value = clampToField(field, slider.valueAsNumber);
        if (value !== null && isLive(field.key, value)) onChange(field.key, value);
        // Not live: the number box shows the value that the slider will apply.
        else number.value = slider.value;
      });
      slider.addEventListener('change', () => commit(field, slider));
      row.append(slider);
      fieldInputs.push(slider);
    }

    row.append(box);
    inputs.set(field.key, fieldInputs);
    container.append(row);
  }

  /**
   * @param {import('./state.js').NumberField} field
   * @param {HTMLInputElement} input
   */
  function commit(field, input) {
    const value = clampToField(field, input.valueAsNumber);
    if (value === null) {
      show(shown);
      return;
    }
    onChange(field.key, value);
  }

  /** @param {Record<string, any>} values object that holds one number per field key */
  function show(values) {
    shown = values;
    for (const [key, fieldInputs] of inputs) {
      const text = String(Math.round(values[key] * 1000) / 1000);
      for (const input of fieldInputs) {
        input.value = text;
        if (input.type === 'range') setFill(input);
      }
    }
    for (const [row, key] of dependent) row.hidden = values[key] === 0;
  }

  return { show };
}

/**
 * Colors the track of a slider up to its thumb.
 * @param {HTMLInputElement} slider
 */
function setFill(slider) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const share = Math.min(1, Math.max(0, (slider.valueAsNumber - min) / (max - min)));
  slider.style.setProperty('--fill', `${share * 100}%`);
}

/**
 * @param {import('./state.js').NumberField} field
 * @param {'number' | 'range'} type
 */
function numberInput(field, type) {
  const input = element('input');
  input.type = type;
  input.min = String(field.min);
  input.max = String(field.max);
  input.step = String(field.step);
  return input;
}

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} [className]
 * @returns {HTMLElementTagNameMap[K]}
 */
function element(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
function byId(id) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`The page has no element with id "${id}".`);
  return node;
}
