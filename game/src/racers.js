// Sawah Sprint: the AI drivers. Each one chases a point ahead on the racing
// line (the centreline, offset to its own lane), brakes for sharp corners,
// drifts the long sweeper, and uses its item when the moment is right. A
// light rubber band keeps the pack together so items can still create
// comebacks — the leader never runs away, the back never falls off.

import { KART } from './config.js';
import { clamp } from './random.js';
import { pointAt, TRACK_LENGTH } from './track.js';
import { steerToward } from './kart.js';
import { useItem } from './items.js';

const LOOKAHEAD = 150;

export function makeDriver(kart, lane, random) {
  return {
    kart,
    lane, // lateral offset from the centreline, px
    skill: 0.92 + random() * 0.12, // top speed as a share of the kart's max
    useTimer: 1 + random() * 2,
    driftTimer: 0,
  };
}

/** Drive one AI kart for `dt`. `race` carries the shared item state. */
export function stepDriver(driver, race, dt, random) {
  const kart = driver.kart;
  if (kart.finished) {
    kart.throttle = 0.4;
    kart.steer = 0;
    kart.drifting = false;
    return;
  }
  const lapDistance = ((kart.distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const ahead = pointAt(lapDistance + LOOKAHEAD);
  const nx = Math.cos(ahead.angle + Math.PI / 2);
  const ny = Math.sin(ahead.angle + Math.PI / 2);
  const tx = ahead.x + nx * driver.lane;
  const ty = ahead.y + ny * driver.lane;

  // Rubber band: a kart far behind the player gets a little pace, a kart far
  // ahead loses a little, so the race stays a race.
  const player = race.karts.find((k) => k.player);
  const gap = player ? player.distance - kart.distance : 0;
  const band = clamp(gap / 6000, -0.06, 0.05);
  const targetSpeed = KART.maxSpeed * driver.skill * (1 + band);

  const { throttle, steer } = steerToward(kart, tx, ty, targetSpeed);
  kart.throttle = throttle;
  kart.steer = steer;

  // Drift the long sweeper: hold a drift while the corner ahead is sharp and
  // the kart is quick, then let the mini-turbo fire on release.
  const corner = pointAt(lapDistance + 260);
  const turn = Math.abs(((corner.angle - ahead.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const wantDrift = turn > 0.55 && Math.abs(kart.speed) > 200 && Math.abs(steer) > 0.55;
  if (wantDrift && !kart.drifting) driver.driftTimer = 0.5 + random() * 0.5;
  if (wantDrift && driver.driftTimer > 0) {
    kart.drifting = true;
    driver.driftTimer -= dt;
  } else {
    kart.drifting = false;
  }

  // Use the held item when it helps.
  driver.useTimer -= dt;
  if (kart.item && driver.useTimer <= 0) {
    let use = false;
    if (kart.item === 'boost') use = turn < 0.35 && Math.abs(steer) < 0.4;
    else if (kart.item === 'rocket') use = race.karts.some((k) => k !== kart && !k.finished && k.distance > kart.distance && k.distance - kart.distance < 520);
    else if (kart.item === 'oil') use = race.karts.some((k) => k !== kart && k.distance < kart.distance && kart.distance - k.distance < 320);
    else if (kart.item === 'shield') use = race.rockets.some((r) => r.owner !== kart);
    if (use) {
      const event = useItem(kart, race);
      if (event) race.events.push(event);
      driver.useTimer = 1.5 + random() * 2.5;
    } else if (kart.item === 'boost' || kart.item === 'shield') {
      driver.useTimer = 0.8;
    } else {
      driver.useTimer = 0.5 + random();
    }
  }

  // Stay out of oil the driver can see.
  for (const oil of race.oils) {
    const dx = oil.x - kart.x;
    const dy = oil.y - kart.y;
    const aheadDist = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (aheadDist > 0 && aheadDist < 130 && Math.abs(dx * Math.sin(kart.angle) - dy * Math.cos(kart.angle)) < 60) {
      kart.steer = clamp(kart.steer + (dx * Math.sin(kart.angle) - dy * Math.cos(kart.angle) > 0 ? -0.7 : 0.7), -1, 1);
    }
  }
}

/** The autopilot that drives the player's kart in the ?shot= scenes. */
export function autopilotPlayer(kart, race, dt, random, skill = 1.04) {
  const driver = { kart, lane: 0, skill, useTimer: 0, driftTimer: 0 };
  stepDriver(driver, race, dt, random);
  return driver;
}
