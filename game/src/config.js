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
  pushCooldown: 1.25,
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

// Palette: a cold glacial river under a low amber sun. Deep teal-black water,
// luminous cyan foam, warm gold light on every crest, and one hot orange raft.
// The warm/cool split is the signature: find the orange, read the danger in gold.
export const C = {
  night: '#04131c',
  waterDeep: '#062b3a',
  waterMid: '#0b4f63',
  waterGlow: '#1a9aad',
  waterLight: '#2fb3bd',
  waterEdge: '#041f2b',
  foam: '#f2feff',
  foamSoft: 'rgba(214, 251, 255, 0.6)',
  sun: '#ffc46b',
  sunHot: '#ff9f43',
  sunGlow: 'rgba(255, 174, 84, 0.16)',
  cliffDark: '#1d2420',
  cliff: '#3b4034',
  cliffLight: '#666952',
  cliffWarm: '#8a7a55',
  moss: '#335c3d',
  mossLight: '#578a51',
  treeDark: '#152f26',
  tree: '#2a5238',
  treeLight: '#3f7046',
  rock: '#6b665c',
  rockLight: '#b0a68f',
  rockDark: '#33342e',
  rockMoss: '#4c6b3d',
  log: '#7a5433',
  logLight: '#c08a4a',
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
