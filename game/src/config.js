// config.js — every tunable number for Emberfall Vale in one place.

export const WORLD = {
  width: 3600,          // world units, west to east
  height: 3600,         // world units, north to south
  tile: 30,             // terrain painting cell
  seed: 20261224,
};

export const CAMERA = {
  zoomOnFoot: 0.62,
  zoomDriving: 0.46,
  zoomMapShot: 0.62,
  squash: 0.84,         // oblique projection: north-south is foreshortened
  lookAhead: 90,
  smoothing: 4.2,
};

export const PLAYER = {
  radius: 16,
  walkSpeed: 235,
  sprintSpeed: 360,
  accel: 1500,
  friction: 7.5,
  staminaMax: 100,
  healthMax: 100,
  swimSpeed: 120,
};

export const CART = {
  radius: 34,
  maxSpeed: 640,
  reverseSpeed: 190,
  accel: 430,
  brake: 760,
  grip: 3.4,            // lateral velocity kept per second (drift feel)
  steerRate: 2.35,
};

export const DAY = {
  lengthSeconds: 420,   // one full day-night cycle
  startHour: 9.4,
};

export const COLORS = {
  ink: '#1c2430',
  parchment: '#f3e5c3',
  parchmentDark: '#d9c08d',
  gold: '#e8b64c',
  ember: '#ff8a3d',
  teal: '#2e7f86',
  panel: 'rgba(18,24,34,0.82)',
  panelEdge: 'rgba(232,182,76,0.55)',
};

export const SAVE_KEY = 'emberfall-vale-save-v1';
