// Sawah Sprint: the race itself. Holds every kart, the item boxes, the
// hazards, the clock and the standings, and steps the whole race forward one
// fixed tick at a time. Screens live in render.js; this file only knows the
// race: grid, countdown, racing, finished.

import { RACE, RACERS } from './config.js';
import { makeRandom } from './random.js';
import { gridSlot, advanceDistance, TRACK_LENGTH, decorate } from './track.js';
import { makeKart, stepKart } from './kart.js';
import { makeItemBoxes, collectBoxes, stepHazards, useItem } from './items.js';
import { makeDriver, stepDriver } from './racers.js';
import { surfaceAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSED = 'paused';

export function makeRace(seed) {
  const random = makeRandom(seed);
  const karts = [];
  const drivers = [];
  const lanes = [-34, 34, -20, 20, -44, 44, -10, 10];
  RACERS.forEach((racer, i) => {
    const row = Math.floor(i / 2);
    const column = i % 2;
    const kart = makeKart(racer, gridSlot(row, column), random);
    kart.distance = -70 - row * 78;
    karts.push(kart);
    if (!racer.player) drivers.push(makeDriver(kart, lanes[i], random));
  });
  return {
    seed,
    random,
    karts,
    drivers,
    player: karts.find((k) => k.player),
    boxes: makeItemBoxes(),
    oils: [],
    rockets: [],
    particles: [],
    events: [],
    screen: SCREEN_TITLE,
    countdown: RACE.countdownSeconds,
    time: 0,
    lap: 1,
    message: null,
    messageTimer: 0,
    bestLap: null,
    lapStart: 0,
    results: [],
    resultsTimer: 0,
    decoration: decorate(makeRandom(20261222)),
    shotMode: false,
    finishedCount: 0,
  };
}

/** Start the countdown from the title screen. */
export function startRace(race) {
  race.screen = SCREEN_COUNTDOWN;
  race.countdown = RACE.countdownSeconds;
  race.time = 0;
  race.lapStart = 0;
}

/** The player's input for this tick: throttle, steer, drift, use-item. */
export function applyPlayerInput(race, input) {
  const kart = race.player;
  if (race.screen !== SCREEN_RACE || kart.finished) {
    kart.throttle = 0;
    kart.steer = 0;
    kart.drifting = false;
    return;
  }
  kart.throttle = input.up ? 1 : input.down ? -1 : 0;
  kart.steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  kart.drifting = input.drift && Math.abs(kart.speed) > 60 && kart.steer !== 0;
  if (input.useItem) {
    const event = useItem(kart, race);
    if (event) race.events.push(event);
    input.useItem = false;
  }
}

/** Standings by continuous distance, best first. Returns a Map kart->place. */
export function standings(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  const places = new Map();
  order.forEach((kart, i) => places.set(kart, i + 1));
  return { order, places };
}

function announce(race, text, seconds = 2) {
  race.message = text;
  race.messageTimer = seconds;
}

function burst(race, x, y, colour, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = race.random() * Math.PI * 2;
    const v = speed * (0.4 + race.random() * 0.8);
    race.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + race.random() * 0.4, max: 0.9, colour, size: 2 + race.random() * 3 });
  }
}

function stepParticles(race, dt) {
  for (const p of race.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

/** One fixed tick (dt seconds) of the race. */
export function stepRace(race, dt) {
  if (race.messageTimer > 0) race.messageTimer -= dt;
  stepParticles(race, dt);

  if (race.screen === SCREEN_COUNTDOWN) {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (before !== after && after > 0) race.events.push({ type: 'beep', kart: race.player });
    if (race.countdown <= 0) {
      race.screen = SCREEN_RACE;
      race.events.push({ type: 'go', kart: race.player });
      announce(race, 'GO!', 1.2);
    }
    return;
  }
  if (race.screen !== SCREEN_RACE) return;

  race.time += dt;
  const { places } = standings(race);

  // Karts.
  for (const kart of race.karts) {
    const surface = surfaceAt(kart.x, kart.y, kart.nearIndex);
    stepKart(kart, dt, surface);
    const adv = advanceDistance(kart.x, kart.y, kart.distance, kart.nearIndex);
    kart.distance = adv.distance;
    kart.nearIndex = adv.index;
    const lap = Math.floor(kart.distance / TRACK_LENGTH) + 1;
    if (kart.player && lap > race.lap && lap <= RACE.laps) {
      race.lap = lap;
      const lapTime = race.time - race.lapStart;
      race.lapStart = race.time;
      if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
      announce(race, lap === RACE.laps ? 'PUTARAN TERAKHIR!' : `PUTARAN ${lap}/${RACE.laps}`, 2);
      race.events.push({ type: 'lap', kart });
    }
    if (!kart.finished && kart.distance >= RACE.laps * TRACK_LENGTH) {
      kart.finished = true;
      kart.finishTime = race.time;
      race.finishedCount += 1;
      burst(race, kart.x, kart.y, '#ffd166', 40, 260);
      if (kart.player) {
        announce(race, places.get(kart) === 1 ? 'MENANG! KAMU JUARA 1!' : `FINIS ${places.get(kart)}!`, 3);
        race.events.push({ type: 'finish', kart });
      }
    }
    // Off-track dust and boost flames.
    if (kart.offTrack && Math.abs(kart.speed) > 80 && race.random() < 0.5) {
      race.particles.push({ x: kart.x, y: kart.y, vx: (race.random() - 0.5) * 60, vy: (race.random() - 0.5) * 60, life: 0.5, max: 0.5, colour: '#c9b18a', size: 3 + race.random() * 3 });
    }
    if ((kart.boostTimer > 0 || kart.miniTurboTimer > 0) && race.random() < 0.8) {
      const bx = kart.x - Math.cos(kart.angle) * 26;
      const by = kart.y - Math.sin(kart.angle) * 26;
      race.particles.push({ x: bx, y: by, vx: -Math.cos(kart.angle) * 120, vy: -Math.sin(kart.angle) * 120, life: 0.3, max: 0.3, colour: race.random() < 0.5 ? '#ff9f1c' : '#ffd166', size: 3 + race.random() * 4 });
    }
  }

  // AI drivers.
  for (const driver of race.drivers) stepDriver(driver, race, dt, race.random);

  // Items and hazards.
  const got = collectBoxes(race.boxes, race.karts, race.random, places, dt, race.time);
  if (got) race.events.push({ type: 'pickup', kart: got.kart, kind: got.kind });
  for (const event of stepHazards(race, race.karts, dt)) race.events.push(event);

  // Everyone home: results.
  if (race.player.finished) {
    race.resultsTimer += dt;
    if (race.finishedCount === race.karts.length || race.resultsTimer > RACE.resultsHoldSeconds) {
      const { order } = standings(race);
      race.results = order;
      race.screen = SCREEN_RESULTS;
    }
  }
}
