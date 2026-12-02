// RAPID RUSH — tuning, palette and the named rapids.
// One logical screen, always drawn at 1280x720 and scaled by the canvas.

export const W = 1280;
export const H = 720;

// The raft rides this far above the bottom edge, where the river flows in from
// the top of the screen.
export const RAFT_Y = 560;

// The river runs between these two water lines; outside them are cliffs.
export const RIVER_LEFT = 148;
export const RIVER_RIGHT = 1132;
export const RIVER_MID = (RIVER_LEFT + RIVER_RIGHT) / 2;

// The fast centre current is this wide either side of the middle.
export const CENTER_HALF = 176;

// A rapid runs this many world pixels before the next one begins.
export const RAPID_LENGTH = 2500;

// Play tuning, in pixels and seconds.
export const TUNING = {
  steerAccel: 2100,
  steerMax: 620,
  steerDrag: 5.2,
  raftHalfW: 42,
  raftHalfH: 24,
  hitGrace: 1.15,
  jumpTime: 0.46,
  magnetTime: 8,
  paddleTime: 7,
  startLives: 3,
  maxLives: 5,
  scoreRate: 9.5,
  nearMissPoints: 20,
  rapidClearPoints: 500,
  cratePoints: 100,
  fishPoints: 500,
  bigAirPoints: 60,
  spawnInterval: 0.92,
  speedPerRapid: 34,
  speedPerCenter: 0.22,
};

// Every rapid brings one more kind of hazard, and a little more speed.
// The list repeats from the fifth onward, tougher each time.
export const RAPIDS = [
  {
    n: 1,
    name: 'GENTLE DRIFT',
    speed: 152,
    spawn: { rock: 1.0 },
    interval: 1.18,
  },
  {
    n: 2,
    name: 'BOULDER GARDEN',
    speed: 180,
    spawn: { rock: 1.15, log: 0.42 },
    interval: 1.02,
  },
  {
    n: 3,
    name: 'WIDOWMAKER',
    speed: 208,
    spawn: { rock: 1.25, log: 0.5, whirl: 0.3 },
    interval: 0.88,
  },
  {
    n: 4,
    name: "DEVIL'S STAIRCASE",
    speed: 238,
    spawn: { rock: 1.35, log: 0.58, whirl: 0.36, fall: 0.44 },
    interval: 0.8,
  },
  {
    n: 5,
    name: 'THE MAW',
    speed: 268,
    spawn: { rock: 1.55, log: 0.7, whirl: 0.5, fall: 0.5 },
    interval: 0.72,
  },
];

// Palette: cold teal water, white foam, grey-brown rock, a hot orange raft.
export const C = {
  night: '#071d24',
  waterDeep: '#0b4d5c',
  waterMid: '#106b78',
  waterGlow: '#1d929b',
  waterEdge: '#0a3d49',
  foam: '#f2fdff',
  foamSoft: 'rgba(226, 252, 255, 0.6)',
  cliffDark: '#2c2a24',
  cliff: '#4a4438',
  cliffLight: '#6b6350',
  moss: '#37603f',
  mossLight: '#4d7d4c',
  treeDark: '#1c3b2c',
  tree: '#2d5a3b',
  rock: '#6e6659',
  rockLight: '#a29a8a',
  rockDark: '#3f3b33',
  log: '#7a5433',
  logLight: '#a3743f',
  crate: '#ffcf4a',
  crateDark: '#a97a10',
  fish: '#ffd76b',
  fishFin: '#ff8f2e',
  whirl: '#9fdfe6',
  fall: '#d8fbff',
  raft: '#ff7a1a',
  raftDark: '#b3470a',
  raftLight: '#ffb35c',
  buoy: '#ff5b4d',
  magnet: '#ff4fa3',
  paddle: '#7ef0a4',
  vest: '#59c8ff',
  accent: '#ffd23f',
  danger: '#ff3b45',
  ink: '#04161c',
  white: '#ffffff',
};
