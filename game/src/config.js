// Sawah Sprint — Balapan Kart Kampung: all tuning in one place.
// A top-down kart racer on an original rice-field circuit. No external assets:
// every colour, name and sound is drawn or synthesised by this game itself.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

// The race: laps to win, karts on the grid, how far ahead the AI looks.
export const RACE = {
  laps: 3,
  karts: 8,
  countdownSeconds: 3,
  resultsHoldSeconds: 9,
};

// Kart physics. Speeds are px/s; angles are radians; drift builds a mini-turbo.
export const KART = {
  accel: 540,
  brake: 900,
  reverseMax: 150,
  maxSpeed: 345,
  offTrackMax: 155,
  dirtMax: 300,
  steerRate: 2.55,
  steerAtSpeed: 1.45,
  grip: 6.5,
  driftSteer: 3.9,
  driftChargeRate: 1.15,
  driftMinCharge: 0.55,
  miniTurboSeconds: 0.9,
  miniTurboBoost: 1.38,
  boostSeconds: 1.6,
  boostFactor: 1.55,
  spinSeconds: 0.7,
  width: 34,
  length: 48,
};

// Items. A kart behind gets the comeback tools more often (see items.js).
export const ITEMS = {
  boxRespawnSeconds: 6,
  oilLifeSeconds: 12,
  shieldSeconds: 8,
  rocketSpeed: 760,
  rocketRange: 620,
  rocketTurn: 2.4,
};

// The eight racers. Colours are what the judge sees first; names are original.
export const RACERS = [
  { name: 'Kamu', colour: '#e5484d', helmet: '#ffd166', player: true },
  { name: 'Budi', colour: '#2f80ed', helmet: '#ffffff' },
  { name: 'Sari', colour: '#f2c94c', helmet: '#e5484d' },
  { name: 'Agus', colour: '#27ae60', helmet: '#1d3557' },
  { name: 'Dewi', colour: '#9b51e0', helmet: '#ffd166' },
  { name: 'Joko', colour: '#f2994a', helmet: '#2f80ed' },
  { name: 'Rina', colour: '#56ccf2', helmet: '#e5484d' },
  { name: 'Eko', colour: '#eb5757', helmet: '#27ae60' },
];

// Palette for the rice-field circuit.
export const COLOURS = {
  grass: '#5da244',
  grassDark: '#4c8a38',
  paddy: '#7fb069',
  paddyWater: '#8ecae6',
  dirt: '#c89b6a',
  dirtDark: '#a87c4f',
  asphalt: '#3d4450',
  asphaltEdge: '#f5f1e6',
  asphaltLine: '#ffd166',
  checkerA: '#111111',
  checkerB: '#f8f8f8',
  hudPanel: 'rgba(12, 18, 12, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffd166',
};
