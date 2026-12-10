// Project state: the values that the user sets. The state is plain data.
// The project file is the state as JSON, plus the app name and a format version.

import { BUILTIN_SHAPES } from './shapes.js';

/**
 * @typedef {object} NumberField
 * @property {string} key property name in the state
 * @property {string} label
 * @property {string} unit
 * @property {number} min
 * @property {number} max
 * @property {number} step
 * @property {boolean} [integer]
 * @property {boolean} [slider] show a slider next to the number box
 * @property {number} [fallback] value for a project file that does not have the field,
 *   because the file is older than the field
 * @property {string} [dependsOn] the sidebar shows the field only when this other value is not 0: another
 *   field, or `animated`, which is true when the SVG drawing of the formation has animations that run
 * @property {string} [title] a longer explanation, for the tooltip
 * @property {string[]} [effects] for a setting of the flight lights: the effects that use it;
 *   the sidebar shows the field only for them
 */

/** @type {NumberField[]} */
export const FLEET_FIELDS = [
  { key: 'count', label: 'Drone count', unit: '', min: 1, max: 1000, step: 1, integer: true, slider: true },
  { key: 'maxHorizontalSpeed', label: 'Max horizontal speed', unit: 'm/s', min: 0.5, max: 30, step: 0.5 },
  { key: 'maxClimbSpeed', label: 'Max climb speed', unit: 'm/s', min: 0.5, max: 30, step: 0.5 },
  { key: 'maxDescentSpeed', label: 'Max descent speed', unit: 'm/s', min: 0.5, max: 30, step: 0.5 },
  { key: 'maxAcceleration', label: 'Max acceleration', unit: 'm/s²', min: 0.5, max: 30, step: 0.5 },
  { key: 'minSpacing', label: 'Minimum spacing', unit: 'm', min: 0.5, max: 20, step: 0.1, title: 'Smallest distance between two drones side by side.' },
  { key: 'minVerticalSpacing', label: 'Vertical spacing', unit: 'm', min: 0.5, max: 40, step: 0.1, title: 'Smallest distance between two drones when one is straight above the other. A drone pushes air down, so a drone under it needs more room. Between side by side and straight above, the limit blends from the minimum spacing to this one.' },
  { key: 'gridSpacing', label: 'Takeoff grid spacing', unit: 'm', min: 0.5, max: 20, step: 0.1 },
  { key: 'hoverHeight', label: 'Hover height', unit: 'm', min: 0, max: 100, step: 1, fallback: 0, title: 'The rows of the takeoff grid climb straight up to this height, one row after another, before the fleet flies to the first formation. For the landing, the fleet comes back to it, and the rows descend one after another. 0 flies straight from the takeoff grid and back.' },
  { key: 'rowDelay', label: 'Row delay', unit: 's', min: 0, max: 10, step: 0.1, fallback: 0.5, dependsOn: 'hoverHeight', title: 'Time between one row of the takeoff grid and the next, at the takeoff and at the landing. The row nearest the audience goes first.' },
];

/** @type {NumberField[]} */
export const FORMATION_FIELDS = [
  { key: 'size', label: 'Size', unit: 'm', min: 1, max: 500, step: 1, slider: true },
  { key: 'centerHeight', label: 'Center height', unit: 'm', min: 0, max: 500, step: 1, slider: true },
  { key: 'yaw', label: 'Yaw', unit: '°', min: -180, max: 180, step: 1, slider: true },
  { key: 'tiltForward', label: 'Tilt forward', unit: '°', min: -90, max: 90, step: 1, slider: true, fallback: 0, title: 'Leans the top of the formation toward the audience. A negative tilt leans it away.' },
  { key: 'tiltSide', label: 'Tilt sideways', unit: '°', min: -90, max: 90, step: 1, slider: true, fallback: 0, title: 'Leans the top of the formation to the right as the audience sees it. A negative tilt leans it to the left.' },
  { key: 'holdSeconds', label: 'Hold time', unit: 's', min: 0, max: 600, step: 1 },
];

/**
 * The motion of a formation in its hold. The turn goes one way. Sway, rock, and roll swing
 * back and forth and end where they started. All of them can run at the same time. The
 * animations of an SVG drawing run at the animation speed, and its moving parts also end where
 * they started.
 * @type {NumberField[]}
 */
export const MOTION_FIELDS = [
  { key: 'turnRate', label: 'Turn rate', unit: '°/s', min: -45, max: 45, step: 0.5, slider: true, fallback: 0, title: 'Turns the formation about its own axis, one way, in its hold.' },
  { key: 'swayAngle', label: 'Sway', unit: '°', min: 0, max: 60, step: 1, slider: true, fallback: 0, title: 'Turns the formation back and forth about its own axis, by this angle each way.' },
  { key: 'swaySeconds', label: 'Sway time', unit: 's', min: 1, max: 60, step: 0.5, fallback: 8, dependsOn: 'swayAngle', title: 'Time of one full sway, back and forth. The hold fits a whole number of sways.' },
  { key: 'rockAngle', label: 'Rock', unit: '°', min: 0, max: 45, step: 1, slider: true, fallback: 0, title: 'Leans the formation toward the audience and back, by this angle each way.' },
  { key: 'rockSeconds', label: 'Rock time', unit: 's', min: 1, max: 60, step: 0.5, fallback: 8, dependsOn: 'rockAngle', title: 'Time of one full rock, toward the audience and back. The hold fits a whole number of rocks.' },
  { key: 'rollAngle', label: 'Roll', unit: '°', min: 0, max: 45, step: 1, slider: true, fallback: 0, title: 'Leans the formation to the left and to the right, by this angle each way.' },
  { key: 'rollSeconds', label: 'Roll time', unit: 's', min: 1, max: 60, step: 0.5, fallback: 8, dependsOn: 'rollAngle', title: 'Time of one full roll, to one side and back. The hold fits a whole number of rolls.' },
  { key: 'animationSpeed', label: 'Animation speed', unit: '%', min: 0, max: 400, step: 1, slider: true, fallback: 100, dependsOn: 'animated', title: 'Speed of the animations of the SVG drawing: its moving parts, and its animated lights with the drawing colors. A share of their speed in the drawing. The hold fits a whole number of cycles of each animation. 0 stops them.' },
];

/** The patterns of a light chase. The first one turns the chase off. */
export const CHASE_PATTERNS = {
  off: 'Off',
  around: 'Around',
  rising: 'Rising',
  across: 'Across',
};

/**
 * How the drones of a formation get their colors. A gradient blends from the formation color
 * to the second color. Drawing colors are the colors of an SVG drawing.
 */
export const COLOR_PATTERNS = {
  solid: 'Solid',
  rising: 'Rising gradient',
  across: 'Across gradient',
  outward: 'Outward gradient',
  drawing: 'Drawing colors',
};

// The second color of a gradient, for a formation that does not give one.
const DEFAULT_SECOND_COLOR = '#ffffff';

/**
 * Fields of the light chase. The sidebar shows them only when the chase is on.
 * @type {NumberField[]}
 */
export const CHASE_FIELDS = [
  { key: 'chaseBands', label: 'Chase bands', unit: '', min: 1, max: 12, step: 1, integer: true, slider: true, fallback: 4 },
  { key: 'chaseSpeed', label: 'Chase speed', unit: 'laps/s', min: -2, max: 2, step: 0.05, slider: true, fallback: 0.5 },
];

/**
 * What the drone lights do in the flight to a formation, and in the landing. Blend keeps the
 * lights on and blends the colors. Dark turns the lights down for the flight. Glimmer makes
 * random twinkles. Starburst sends a flash across the fleet, and the lights fade like the
 * embers of a firework. Color wave sends rainbow bands across the fleet. Bands sends bright
 * bands in the drone colors across the fleet. Pulse makes the whole fleet breathe, beat, or
 * strobe. Dissolve changes each drone to its new color at its own moment, with a spark. Speed
 * glow makes each drone as bright as it is fast.
 */
export const FLIGHT_EFFECTS = {
  blend: 'Blend',
  dark: 'Dark',
  glimmer: 'Glimmer',
  starburst: 'Starburst',
  wave: 'Color wave',
  bands: 'Bands',
  pulse: 'Pulse',
  dissolve: 'Dissolve',
  speed: 'Speed glow',
};

/** The ways that the flash of a starburst travels, as the audience sees the fleet. */
export const BURST_DIRECTIONS = {
  out: 'Outward',
  in: 'Inward',
};

/** The ways that bands travel across the fleet, as the audience sees it. */
export const BAND_DIRECTIONS = {
  right: 'Left to right',
  left: 'Right to left',
  up: 'Rising',
  down: 'Falling',
  out: 'Outward',
  in: 'Inward',
  spin: 'Spin',
  together: 'All together',
};

/** The beats of a pulse. */
export const PULSE_STYLES = {
  breathe: 'Breathe',
  heartbeat: 'Heartbeat',
  strobe: 'Strobe',
};

/**
 * A setting of the flight lights that is a choice from a list, or a color.
 * @typedef {object} LightChoice
 * @property {string} key property name in the flight lights
 * @property {string} label
 * @property {Record<string, string> | null} options the values and their names; null for a color
 * @property {string} fallback value for a project file that does not have the setting
 * @property {string[]} effects the effects that use the setting
 * @property {string} title a longer explanation, for the tooltip
 */

/**
 * The settings of the flight lights that are a choice or a color. The sidebar shows each one
 * only for the effects that use it.
 * @type {LightChoice[]}
 */
export const FLIGHT_LIGHT_CHOICES = [
  {
    key: 'burstDirection',
    label: 'Direction',
    options: BURST_DIRECTIONS,
    fallback: 'out',
    effects: ['starburst'],
    title: 'Outward: the flash starts in the middle of the fleet and travels to its edge. Inward: it starts at the edge and closes in on the middle.',
  },
  {
    key: 'bandDirection',
    label: 'Direction',
    options: BAND_DIRECTIONS,
    fallback: 'right',
    effects: ['wave', 'bands'],
    title: 'The way that the bands travel, as the audience sees the fleet. Outward and inward make rings, spin makes spokes, and all together changes the whole fleet at once.',
  },
  {
    key: 'pulseStyle',
    label: 'Style',
    options: PULSE_STYLES,
    fallback: 'breathe',
    effects: ['pulse'],
    title: 'Breathe: the lights swell and fade smoothly. Heartbeat: two quick beats and a rest. Strobe: short flashes in the spark color.',
  },
  {
    key: 'sparkColor',
    label: 'Spark color',
    options: null,
    fallback: '#ffffff',
    effects: ['glimmer', 'starburst', 'pulse', 'dissolve', 'speed'],
    title: 'The color of the twinkles of a glimmer, the flash of a starburst, the flashes of a strobe, the sparks of a dissolve, and the fastest drones of a speed glow.',
  },
];

/**
 * The settings of the flight lights that are numbers. The sidebar shows each one only for
 * the effects that use it.
 * @type {NumberField[]}
 */
export const FLIGHT_LIGHT_FIELDS = [
  {
    key: 'darkLevel',
    label: 'Dark level',
    unit: '%',
    min: 0,
    max: 50,
    step: 1,
    slider: true,
    fallback: 0,
    effects: ['dark', 'glimmer', 'starburst', 'bands', 'pulse', 'speed'],
    title: 'The brightness of the lights in the flight, as a share of full brightness: in a dark flight, between twinkles, bands, and beats, after the embers of a starburst, and of a drone at rest in a speed glow. 0 turns them off.',
  },
  {
    key: 'twinkleRate',
    label: 'Twinkle rate',
    unit: '/s',
    min: 0.1,
    max: 6,
    step: 0.1,
    slider: true,
    fallback: 1.3,
    effects: ['glimmer'],
    title: 'How often each drone twinkles, per second. A slow rate with a warm spark color looks like fireflies.',
  },
  {
    key: 'flashTime',
    label: 'Flash time',
    unit: 's',
    min: 0.1,
    max: 3,
    step: 0.05,
    slider: true,
    fallback: 0.6,
    effects: ['starburst'],
    title: 'The time that the flash takes to cross the fleet.',
  },
  {
    key: 'emberTime',
    label: 'Ember time',
    unit: 's',
    min: 0.2,
    max: 5,
    step: 0.1,
    slider: true,
    fallback: 1,
    effects: ['starburst'],
    title: 'How long the embers glow after the flash. After about three times this time, they are dark.',
  },
  {
    key: 'bandCount',
    label: 'Bands',
    unit: '',
    min: 0.5,
    max: 8,
    step: 0.5,
    slider: true,
    fallback: 1.5,
    effects: ['wave', 'bands'],
    title: 'The number of bands across the fleet. Spin rounds it to a whole number of spokes.',
  },
  {
    key: 'bandSpeed',
    label: 'Band speed',
    unit: '/s',
    min: 0.05,
    max: 4,
    step: 0.05,
    slider: true,
    fallback: 0.5,
    effects: ['wave', 'bands'],
    title: 'The number of bands that pass one drone each second.',
  },
  {
    key: 'bandWidth',
    label: 'Band width',
    unit: '%',
    min: 5,
    max: 90,
    step: 1,
    slider: true,
    fallback: 30,
    effects: ['bands'],
    title: 'The share of the space from one band to the next that the band lights. Each band has a bright head and a tail that fades behind it.',
  },
  {
    key: 'pulseRate',
    label: 'Pulse rate',
    unit: '/min',
    min: 10,
    max: 300,
    step: 1,
    slider: true,
    fallback: 60,
    effects: ['pulse'],
    title: 'Beats per minute.',
  },
  {
    key: 'fadeTime',
    label: 'Fade time',
    unit: 's',
    min: 0.1,
    max: 5,
    step: 0.1,
    slider: true,
    fallback: 1,
    effects: ['dark', 'glimmer', 'starburst', 'wave', 'bands', 'pulse', 'speed'],
    title: 'How long the effect takes to come in at the start of the flight and to go out at its end. A short flight uses at most a quarter of its time for each.',
  },
];

/**
 * The flight lights of a formation or of the landing: the effect and all its settings. A
 * setting that the effect does not use keeps its value, so a change back to an effect finds
 * its settings again.
 * @typedef {object} FlightLights
 * @property {keyof typeof FLIGHT_EFFECTS} effect
 * @property {keyof typeof BURST_DIRECTIONS} burstDirection
 * @property {keyof typeof BAND_DIRECTIONS} bandDirection
 * @property {keyof typeof PULSE_STYLES} pulseStyle
 * @property {string} sparkColor the color of twinkles, flashes, and sparks, `#rrggbb`
 * @property {number} darkLevel brightness of the lights in the flight, percent of full brightness
 * @property {number} twinkleRate twinkles of each drone per second
 * @property {number} flashTime time for the flash of a starburst to cross the fleet, seconds
 * @property {number} emberTime time constant of the embers of a starburst, seconds
 * @property {number} bandCount number of bands across the fleet
 * @property {number} bandSpeed bands that pass one drone per second
 * @property {number} bandWidth the share of the space between two bands that a band lights, percent
 * @property {number} pulseRate beats per minute
 * @property {number} fadeTime time for the effect to come in and to go out, seconds
 */

/**
 * The flight lights that a new project, and a project file from before the flight lights, get:
 * Blend, with every setting at its fallback.
 * @returns {FlightLights}
 */
export function defaultFlightLights() {
  /** @type {Record<string, string | number | undefined>} */
  const lights = { effect: 'blend' };
  for (const { key, fallback } of [...FLIGHT_LIGHT_CHOICES, ...FLIGHT_LIGHT_FIELDS]) lights[key] = fallback;
  return /** @type {FlightLights} */ (lights);
}

/** @type {NumberField[]} */
export const VOLUME_FIELDS = [
  { key: 'size', label: 'Size', unit: 'm', min: 10, max: 1000, step: 1, slider: true },
  { key: 'x', label: 'Center X', unit: 'm', min: -500, max: 500, step: 1 },
  { key: 'y', label: 'Center Y', unit: 'm', min: -500, max: 500, step: 1 },
  { key: 'z', label: 'Floor height', unit: 'm', min: 0, max: 500, step: 1 },
];

export const MAX_DRONES = FLEET_FIELDS[0].max;
export const MAX_FORMATIONS = 20;

// A new formation gets the next color of this list.
const FORMATION_COLORS = ['#66ccff', '#ff5c8a', '#ffb347', '#7dff9b', '#c69bff', '#fff27a'];

export const PROJECT_APP = 'drone-show-sim';
// Version 2 adds the storyboard: more than one formation, and the landing.
export const PROJECT_VERSION = 2;
const READABLE_VERSIONS = [1, 2];
export const PROJECT_FILE_NAME = 'show.droneshow.json';

/**
 * @typedef {object} Fleet
 * @property {number} count
 * @property {number} maxHorizontalSpeed m/s
 * @property {number} maxClimbSpeed m/s
 * @property {number} maxDescentSpeed m/s
 * @property {number} maxAcceleration m/s²
 * @property {number} minSpacing smallest distance between two drones side by side, meters
 * @property {number} minVerticalSpacing smallest distance between two drones when one is
 *   straight above the other, meters
 * @property {number} gridSpacing meters
 * @property {number} hoverHeight height of the hover layer above the takeoff grid, meters; 0 for
 *   a takeoff and a landing straight from and to the grid
 * @property {number} rowDelay time between two rows of the takeoff grid when they lift off or land, seconds
 */

/**
 * The flight volume: a cube that the drones must stay inside.
 * A larger size grows the cube up and out from the middle of its floor.
 * @typedef {object} Volume
 * @property {number} size edge length, meters
 * @property {number} x center of the cube, meters
 * @property {number} y center of the cube, meters
 * @property {number} z height of the cube floor above the ground, meters
 */

/**
 * Where the shape of a formation comes from: a built-in shape, the text of an OBJ model,
 * or the text of an SVG drawing.
 * Treat a source as read-only: to change it, put a new object in its place.
 * The planner uses the object identity to know when it must sample the shape again.
 * @typedef {{type: 'builtin', shape: string}
 *   | {type: 'obj', fileName: string, upAxis: 'y' | 'z', text: string}
 *   | {type: 'svg', fileName: string, text: string}} Source
 */

/**
 * @typedef {object} Formation
 * @property {Source} source
 * @property {number} size largest extent, meters
 * @property {number} centerHeight meters above the ground
 * @property {number} yaw rotation about the vertical axis, degrees
 * @property {string} color light color, `#rrggbb`
 * @property {keyof typeof COLOR_PATTERNS} colorPattern how the drones get their colors; `drawing`
 *   only for an SVG drawing
 * @property {string} secondColor the color at the other end of a gradient, `#rrggbb`
 * @property {number} holdSeconds time that the drones hold the formation
 * @property {number} tiltForward fixed lean toward the audience, degrees; negative leans away
 * @property {number} tiltSide fixed lean to the right as the audience sees it, degrees; negative leans left
 * @property {number} turnRate how fast the formation turns about its own axis in its hold,
 *   degrees per second; positive is counterclockwise seen from above
 * @property {number} swayAngle largest angle of the sway each way, degrees; 0 for no sway
 * @property {number} swaySeconds asked time of one full sway, seconds
 * @property {number} rockAngle largest angle of the rock each way, degrees; 0 for no rock
 * @property {number} rockSeconds asked time of one full rock, seconds
 * @property {number} rollAngle largest angle of the roll each way, degrees; 0 for no roll
 * @property {number} rollSeconds asked time of one full roll, seconds
 * @property {number} animationSpeed speed of the animations of an SVG drawing, percent of their speed
 *   in the drawing; 0 stops them
 * @property {keyof typeof CHASE_PATTERNS} chase the pattern of the light chase in the hold
 * @property {number} chaseBands number of bright bands of the light chase
 * @property {number} chaseSpeed laps per second of the light chase; negative runs the other way
 * @property {FlightLights} flightLights what the lights do in the flight to this formation
 * @property {number} seed seed of the random sampler
 */

/**
 * @typedef {object} State
 * @property {Fleet} fleet
 * @property {Volume} volume
 * @property {Formation[]} formations the storyboard: the formations of the show, in order
 * @property {boolean} landAtEnd true when the show ends with a flight back to the takeoff grid
 * @property {boolean} spreadToPass true when the fleet spreads out before it crosses, in a
 *   transition where a direct flight brings drones too close
 * @property {FlightLights} landingLights what the lights do in the landing
 */

// A formation with no tilt and no motion in its hold.
const STILL = {
  tiltForward: 0,
  tiltSide: 0,
  turnRate: 0,
  swayAngle: 0,
  swaySeconds: 8,
  rockAngle: 0,
  rockSeconds: 8,
  rollAngle: 0,
  rollSeconds: 8,
  animationSpeed: 100,
};

/** @returns {State} */
export function defaultState() {
  return {
    fleet: {
      count: 100,
      maxHorizontalSpeed: 8,
      maxClimbSpeed: 3,
      maxDescentSpeed: 3,
      maxAcceleration: 4,
      minSpacing: 2,
      minVerticalSpacing: 3,
      gridSpacing: 3,
      hoverHeight: 10,
      rowDelay: 0.5,
    },
    volume: {
      size: 120,
      x: 0,
      y: 0,
      z: 0,
    },
    formations: [
      {
        ...STILL,
        source: { type: 'builtin', shape: 'sphere' },
        size: 40,
        centerHeight: 60,
        yaw: 0,
        color: FORMATION_COLORS[0],
        colorPattern: 'solid',
        secondColor: DEFAULT_SECOND_COLOR,
        holdSeconds: 10,
        turnRate: 6,
        chase: 'off',
        chaseBands: 4,
        chaseSpeed: 0.5,
        flightLights: defaultFlightLights(),
        seed: 1,
      },
      {
        ...STILL,
        source: { type: 'builtin', shape: 'heart' },
        size: 100,
        centerHeight: 60,
        yaw: 0,
        color: FORMATION_COLORS[1],
        colorPattern: 'solid',
        secondColor: DEFAULT_SECOND_COLOR,
        holdSeconds: 10,
        rockAngle: 5,
        chase: 'around',
        chaseBands: 5,
        chaseSpeed: 0.25,
        flightLights: defaultFlightLights(),
        seed: 1,
      },
      {
        ...STILL,
        source: { type: 'builtin', shape: 'torus' },
        size: 50,
        centerHeight: 60,
        yaw: 30,
        tiltForward: 20,
        color: FORMATION_COLORS[2],
        colorPattern: 'outward',
        secondColor: FORMATION_COLORS[1],
        holdSeconds: 10,
        turnRate: -6,
        chase: 'off',
        chaseBands: 4,
        chaseSpeed: 0.5,
        flightLights: defaultFlightLights(),
        seed: 1,
      },
    ],
    landAtEnd: true,
    spreadToPass: true,
    landingLights: defaultFlightLights(),
  };
}

/**
 * Name of the shape of a formation, for the storyboard and the messages: the label of a
 * built-in shape, or the file name of an imported shape.
 * @param {Formation} formation
 * @returns {string}
 */
export function shapeLabel({ source }) {
  return source.type === 'builtin' ? BUILTIN_SHAPES[source.shape].label : source.fileName;
}

/**
 * Makes the formation that the Add button puts after one formation of the storyboard.
 * The new formation keeps the size and place of that formation, so the next transition is short.
 * It gets the next built-in shape and the next color, so the two are easy to tell apart.
 * @param {Formation[]} formations the storyboard
 * @param {number} index the formation that the new one comes after
 * @returns {Formation}
 */
export function nextFormation(formations, index) {
  const before = formations[index];
  const shapes = Object.keys(BUILTIN_SHAPES);
  const shape = before.source.type === 'builtin' ? shapes.indexOf(before.source.shape) : -1;
  const color = FORMATION_COLORS.indexOf(before.color.toLowerCase());
  return {
    ...before,
    source: { type: 'builtin', shape: shapes[(shape + 1) % shapes.length] },
    color: FORMATION_COLORS[(color + 1) % FORMATION_COLORS.length],
  };
}

/**
 * The storyboard with a copy of one formation right after it. The copy shares the parts of
 * the formation that are objects. No change edits a state in place, so the two stay apart.
 * @param {Formation[]} formations the storyboard
 * @param {number} index the formation to copy
 * @returns {Formation[]} a new list
 */
export function duplicatedFormations(formations, index) {
  return formations.toSpliced(index + 1, 0, { ...formations[index] });
}

/**
 * The storyboard with one formation at a new place. The other formations keep their order.
 * @param {Formation[]} formations the storyboard
 * @param {number} from the place of the formation now
 * @param {number} to the place of the formation in the new storyboard
 * @returns {Formation[]} a new list
 */
export function reorderedFormations(formations, from, to) {
  return formations.toSpliced(from, 1).toSpliced(to, 0, formations[from]);
}

/**
 * Converts user input to a value that the field accepts.
 * @param {NumberField} field
 * @param {number} value
 * @returns {number | null} null when the input is not a number
 */
export function clampToField(field, value) {
  if (!Number.isFinite(value)) return null;
  const clamped = Math.min(field.max, Math.max(field.min, value));
  return field.integer ? Math.round(clamped) : clamped;
}

/**
 * @param {State} state
 * @returns {string} contents of a project file
 */
export function serializeProject(state) {
  return JSON.stringify({ app: PROJECT_APP, version: PROJECT_VERSION, ...state }, null, 2);
}

/**
 * Reads a project file. Checks every value, because the file comes from outside the app.
 * @param {string} text contents of a project file
 * @returns {State}
 * @throws {Error} with a message for the user when the file is not a valid project
 */
export function parseProject(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  if (!isObject(data) || data.app !== PROJECT_APP) {
    throw new Error('The file is not a drone show project.');
  }
  if (!READABLE_VERSIONS.includes(data.version)) {
    throw new Error(
      `The project file has version ${data.version}. This simulator reads versions 1 and 2.`,
    );
  }
  if (!isObject(data.fleet)) throw new Error('The project file has no fleet.');
  const count = Array.isArray(data.formations) ? data.formations.length : 0;
  if (count < 1 || count > MAX_FORMATIONS) {
    throw new Error(`The project file must have 1 to ${MAX_FORMATIONS} formations.`);
  }

  // A project file from before the flight volume existed has no volume. It gets the default one.
  let volume = defaultState().volume;
  if (data.volume !== undefined) {
    if (!isObject(data.volume)) throw new Error('The flight volume in the project file is not valid.');
    volume = /** @type {Volume} */ (readFields('volume', data.volume, VOLUME_FIELDS));
  }

  // A project file from before the storyboard existed has no landing.
  if (data.landAtEnd !== undefined && typeof data.landAtEnd !== 'boolean') {
    throw new Error('landAtEnd must be true or false.');
  }
  // A project file from before the spread existed gets it. The spread only changes a
  // transition that is not safe without it.
  if (data.spreadToPass !== undefined && typeof data.spreadToPass !== 'boolean') {
    throw new Error('spreadToPass must be true or false.');
  }

  // A project file from before the flight lights existed keeps the lights on.
  const landingLights = readFlightLights('the show', 'landingLights', data.landingLights, data.landingDarkLevel);

  // A project file from before the vertical spacing existed has one spacing in all directions.
  const fleet = { minVerticalSpacing: data.fleet.minSpacing, ...data.fleet };
  return {
    fleet: /** @type {Fleet} */ (readFields('fleet', fleet, FLEET_FIELDS)),
    volume,
    formations: data.formations.map(readFormation),
    landAtEnd: data.landAtEnd === true,
    spreadToPass: data.spreadToPass !== false,
    landingLights,
  };
}

/**
 * Reads the flight lights of a formation or of the landing. A setting that is not in the file
 * gets its fallback. A project file from milestones 26 to 29 has only the name of the effect,
 * with the dark level in a property beside it.
 * @param {string} name name of the owner, for error messages
 * @param {string} key property name in the project file
 * @param {unknown} value
 * @param {unknown} oldDarkLevel the dark level beside the name of the effect, in an older file
 * @returns {FlightLights}
 */
function readFlightLights(name, key, value, oldDarkLevel) {
  const saved = value === undefined || typeof value === 'string' ? { effect: value, darkLevel: oldDarkLevel } : value;
  const where = `${name}, ${key}`;
  if (!isObject(saved)) throw new Error(`${name}: ${key} is not valid.`);
  const effect = saved.effect ?? 'blend';
  if (typeof effect !== 'string' || !Object.hasOwn(FLIGHT_EFFECTS, effect)) {
    throw new Error(`${where}: effect must be one of ${Object.keys(FLIGHT_EFFECTS).join(', ')}.`);
  }
  /** @type {Record<string, string>} */
  const choices = {};
  for (const { key: setting, options, fallback } of FLIGHT_LIGHT_CHOICES) {
    const choice = saved[setting] ?? fallback;
    if (options === null) {
      if (!isHexColor(choice)) throw new Error(`${where}: ${setting} must be a color such as #66ccff.`);
    } else if (typeof choice !== 'string' || !Object.hasOwn(options, choice)) {
      throw new Error(`${where}: ${setting} must be one of ${Object.keys(options).join(', ')}.`);
    }
    choices[setting] = choice;
  }
  // An older file can hold null for a dark level that it did not have.
  const numbers = { ...saved, darkLevel: saved.darkLevel ?? undefined };
  return /** @type {FlightLights} */ ({ effect, ...choices, ...readFields(where, numbers, FLIGHT_LIGHT_FIELDS) });
}

/**
 * @param {unknown} saved
 * @param {number} index place in the storyboard
 * @returns {Formation}
 */
function readFormation(saved, index) {
  const name = `formation ${index + 1}`;
  if (!isObject(saved)) throw new Error(`${name} is not valid.`);
  if (!isHexColor(saved.color)) throw new Error(`${name}: color must be a color such as #66ccff.`);
  // A project file from before color patterns existed has one color per formation.
  const secondColor = saved.secondColor ?? DEFAULT_SECOND_COLOR;
  if (!isHexColor(secondColor)) throw new Error(`${name}: secondColor must be a color such as #66ccff.`);
  let colorPattern = saved.colorPattern ?? 'solid';
  if (!Object.hasOwn(COLOR_PATTERNS, colorPattern)) {
    throw new Error(`${name}: colorPattern must be one of ${Object.keys(COLOR_PATTERNS).join(', ')}.`);
  }
  if (!Number.isInteger(saved.seed)) throw new Error(`${name}: seed must be a whole number.`);
  // A project file from before the light chase existed has no chase.
  const chase = saved.chase ?? 'off';
  if (!Object.hasOwn(CHASE_PATTERNS, chase)) {
    throw new Error(`${name}: chase must be one of ${Object.keys(CHASE_PATTERNS).join(', ')}.`);
  }
  // A project file from before the flight lights existed keeps the lights on.
  const flightLights = readFlightLights(name, 'flightLights', saved.flightLights, saved.darkLevel);
  const source = readSource(name, saved.source);
  // Only an SVG drawing has colors of its own.
  if (colorPattern === 'drawing' && source.type !== 'svg') colorPattern = 'solid';
  return /** @type {Formation} */ ({
    ...readFields(name, saved, FORMATION_FIELDS),
    // Milestone 47 named the animation speed the part speed.
    ...readFields(name, { animationSpeed: saved.partSpeed, ...saved }, MOTION_FIELDS),
    ...readFields(name, saved, CHASE_FIELDS),
    source,
    color: saved.color,
    colorPattern,
    secondColor,
    chase,
    flightLights,
    seed: saved.seed,
  });
}

/**
 * @param {unknown} value
 * @returns {boolean} true for a color such as `#66ccff`
 */
function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads one number per field and checks its range.
 * @param {string} name name of the object, for error messages
 * @param {Record<string, any>} data
 * @param {NumberField[]} fields
 * @returns {Record<string, number>}
 */
function readFields(name, data, fields) {
  /** @type {Record<string, number>} */
  const values = {};
  for (const field of fields) {
    const value = data[field.key] ?? field.fallback;
    const valid =
      typeof value === 'number' &&
      value >= field.min &&
      value <= field.max &&
      (!field.integer || Number.isInteger(value));
    if (!valid) {
      const kind = field.integer ? 'a whole number' : 'a number';
      throw new Error(`${name}: ${field.key} must be ${kind} from ${field.min} to ${field.max}.`);
    }
    values[field.key] = value;
  }
  return values;
}

/**
 * @param {string} name name of the formation, for error messages
 * @param {unknown} source
 * @returns {Source}
 */
function readSource(name, source) {
  if (isObject(source) && source.type === 'builtin') {
    if (!Object.hasOwn(BUILTIN_SHAPES, source.shape)) {
      throw new Error(`${name}: the shape "${source.shape}" is unknown.`);
    }
    return { type: 'builtin', shape: source.shape };
  }
  if (isObject(source) && source.type === 'obj') {
    const valid =
      typeof source.fileName === 'string' &&
      typeof source.text === 'string' &&
      (source.upAxis === 'y' || source.upAxis === 'z');
    if (!valid) throw new Error(`${name}: the OBJ model is not complete.`);
    return { type: 'obj', fileName: source.fileName, upAxis: source.upAxis, text: source.text };
  }
  if (isObject(source) && source.type === 'svg') {
    if (typeof source.fileName !== 'string' || typeof source.text !== 'string') {
      throw new Error(`${name}: the SVG drawing is not complete.`);
    }
    return { type: 'svg', fileName: source.fileName, text: source.text };
  }
  throw new Error(`${name}: source must be a built-in shape, an OBJ model, or an SVG drawing.`);
}
