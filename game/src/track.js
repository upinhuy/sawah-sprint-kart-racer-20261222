// Sawah Sprint: the circuit. A closed loop sampled from a Catmull-Rom spline
// through original control points, plus one dirt shortcut that cuts the
// infield from the right side to the left side. Progress is a distance along
// the loop; karts on the shortcut earn the progress between its two ends,
// which is the reward for finding it.

import { WORLD } from './config.js';
import { clamp } from './random.js';

// Control points of "Sirkuit Sawah Senja", clockwise from the finish line.
const CONTROL = [
  [450, 1500], [1200, 1520], [2000, 1500], [2320, 1280], [2180, 1050],
  [2340, 820], [2200, 520], [1700, 360], [1000, 340], [520, 420],
  [320, 700], [380, 1050], [420, 1300],
];

export const TRACK_HALF_WIDTH = 62;
export const SHORTCUT_HALF_WIDTH = 46;
const SAMPLE_STEP = 8;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleLoop() {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let j = 0; j < steps; j += 1) {
      points.push(catmullRom(p0, p1, p2, p3, j / steps));
    }
  }
  const samples = [];
  let s = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x, y] = points[i];
    const [nx, ny] = points[(i + 1) % points.length];
    const angle = Math.atan2(ny - y, nx - x);
    if (i > 0) s += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    samples.push({ x, y, angle, s });
  }
  const total = s + Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]);
  return { samples, total };
}

const { samples, total } = sampleLoop();
export const TRACK_LENGTH = total;
export const SAMPLES = samples;

function nearestSampleIndex(x, y, nearIndex) {
  let best = nearIndex;
  let bestD = Infinity;
  const window = 48;
  for (let k = -window; k <= window; k += 1) {
    const i = (nearIndex + k + samples.length) % samples.length;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** The shortcut's ends, as loop samples nearest two infield points. */
function findShortcutEnds() {
  const a = nearestSampleIndex(2180, 1050, 0);
  const b = nearestSampleIndex(380, 1050, 0);
  return { a, b, ax: samples[a].x, ay: samples[a].y, bx: samples[b].x, by: samples[b].y };
}

export const SHORTCUT = findShortcutEnds();
export const SHORTCUT_S_A = samples[SHORTCUT.a].s;
export const SHORTCUT_S_B = samples[SHORTCUT.b].s;

/** Interpolated centreline point at distance `s` along the loop. */
export function pointAt(s) {
  const wrapped = ((s % total) + total) % total;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const span = (b.s - a.s + total) % total || 1;
  const t = clamp((wrapped - a.s + total) % total / span, 0, 1);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle,
    index: lo,
  };
}

/** Where a kart sits: on the loop, on the dirt shortcut, or off in the sawah. */
export function surfaceAt(x, y, nearIndex) {
  const i = nearestSampleIndex(x, y, nearIndex);
  const dx = samples[i].x - x;
  const dy = samples[i].y - y;
  const distLoop = Math.hypot(dx, dy);
  if (distLoop <= TRACK_HALF_WIDTH) return { kind: 'track', index: i, dist: distLoop };
  const sc = SHORTCUT;
  const vx = sc.bx - sc.ax;
  const vy = sc.by - sc.ay;
  const len2 = vx * vx + vy * vy;
  const t = clamp(((x - sc.ax) * vx + (y - sc.ay) * vy) / len2, 0, 1);
  const px = sc.ax + vx * t;
  const py = sc.ay + vy * t;
  const distCut = Math.hypot(px - x, py - y);
  if (distCut <= SHORTCUT_HALF_WIDTH) return { kind: 'dirt', index: i, dist: distCut, cutT: t };
  return { kind: 'grass', index: i, dist: distLoop };
}

/**
 * Advance a kart's race distance from its position. Returns the new
 * continuous distance (never jumps backwards more than a nudge) and the
 * route it is on. `distance` is the kart's previous continuous distance.
 */
export function advanceDistance(x, y, distance, nearIndex) {
  const surf = surfaceAt(x, y, nearIndex);
  if (surf.kind === 'dirt' && surf.cutT !== undefined) {
    const cutDistance = SHORTCUT_S_A + surf.cutT * (SHORTCUT_S_B - SHORTCUT_S_A);
    const lapBase = Math.floor(distance / total) * total;
    let target = lapBase + cutDistance;
    if (target < distance - total / 2) target += total;
    if (target > distance && target - distance < (SHORTCUT_S_B - SHORTCUT_S_A) + 200) {
      return { distance: Math.max(distance, target), index: surf.index, route: 'dirt' };
    }
  }
  const lapBase = Math.floor(distance / total) * total;
  const local = ((distance - lapBase) % total + total) % total;
  const near = Math.round((local / total) * samples.length) % samples.length;
  const i = nearestSampleIndex(x, y, near);
  let s = samples[i].s;
  let target = lapBase + s;
  if (target < distance - total / 2) target += total;
  if (target < distance - 300) target = distance;
  if (target > distance + 400) target = distance + 400;
  return { distance: Math.max(distance, target), index: i, route: surf.kind === 'dirt' ? 'dirt' : 'track' };
}

/** Starting grid slots: 2 columns x 4 rows behind the finish line. */
export function gridSlot(row, column) {
  const back = 70 + row * 78;
  const p = pointAt(-back);
  const lateral = column === 0 ? -42 : 42;
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return { x: p.x + nx * lateral, y: p.y + ny * lateral, angle: p.angle };
}

/** Deterministic rice-paddy, tree and house decoration, kept off the track. */
export function decorate(random) {
  const paddies = [];
  const trees = [];
  const houses = [];
  for (let i = 0; i < 46; i += 1) {
    const x = 80 + random() * (WORLD.width - 160);
    const y = 80 + random() * (WORLD.height - 160);
    const surf = surfaceAt(x, y, 0);
    if (surf.dist < 150) continue;
    paddies.push({ x, y, w: 120 + random() * 180, h: 70 + random() * 110, water: random() < 0.45, rot: (random() - 0.5) * 0.3 });
  }
  for (let i = 0; i < 60; i += 1) {
    const x = 60 + random() * (WORLD.width - 120);
    const y = 60 + random() * (WORLD.height - 120);
    const surf = surfaceAt(x, y, 0);
    if (surf.dist < 120) continue;
    trees.push({ x, y, r: 12 + random() * 10 });
  }
  const houseSpots = [[150, 150], [2450, 150], [150, 1650], [2450, 1650], [1300, 900]];
  for (const [x, y] of houseSpots) {
    houses.push({ x: x + (random() - 0.5) * 60, y: y + (random() - 0.5) * 60, w: 90, h: 64, roof: ['#b3402e', '#2e6db3', '#7a4a21'][Math.floor(random() * 3)] });
  }
  return { paddies, trees, houses };
}
