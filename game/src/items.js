// Sawah Sprint: item boxes and the four items. Boxes sit on the track and
// respawn; driving over one hands the kart an item, weighted by race
// position so a kart at the back gets the comeback tools more often.
//   Cabai Turbo — a boost that reads: flames, speed lines, HUD flash.
//   Minyak — an oil slick that spins the next kart over it exactly once.
//   Tameng Bambu — a shield that eats one hit.
//   Petasan — a rocket that chases the kart ahead and spins it once.

import { ITEMS } from './config.js';
import { weightedPick } from './random.js';
import { pointAt, TRACK_LENGTH } from './track.js';
import { hitKart } from './kart.js';

// Six boxes around the loop, just off the racing line so reaching for one
// costs a little line — the risk/reward of every item box.
const BOX_SPOTS = [0.06, 0.22, 0.38, 0.55, 0.71, 0.88].map((f) => f * TRACK_LENGTH);

export const ITEM_KINDS = {
  boost: { name: 'Cabai Turbo', colour: '#e5484d', glyph: '🌶' },
  oil: { name: 'Minyak', colour: '#1a1a1a', glyph: '🛢' },
  shield: { name: 'Tameng Bambu', colour: '#27ae60', glyph: '🛡' },
  rocket: { name: 'Petasan', colour: '#f2994a', glyph: '🚀' },
};

export function makeItemBoxes() {
  return BOX_SPOTS.map((s, i) => {
    const p = pointAt(s);
    const lateral = i % 2 === 0 ? -30 : 30;
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    return { x: p.x + nx * lateral, y: p.y + ny * lateral, active: true, timer: 0, seed: i * 1.7 };
  });
}

/** Roll an item for a kart in `place` (1 = leader) out of `total` karts. */
export function rollItem(random, place, total) {
  const back = (place - 1) / Math.max(1, total - 1);
  return weightedPick(random, [
    ['boost', 3 + back * 1],
    ['oil', 2.5],
    ['shield', 2 + (1 - back) * 1.5],
    ['rocket', 1 + back * 4],
  ]);
}

/** Karts driving over a live box collect it. Returns the kart that got one. */
export function collectBoxes(boxes, karts, random, places, dt, time) {
  for (const box of boxes) {
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < 34 * 34) {
        box.active = false;
        box.timer = ITEMS.boxRespawnSeconds;
        kart.item = rollItem(random, places.get(kart) ?? 4, karts.length);
        return { kart, kind: kart.item, time };
      }
    }
  }
  return null;
}

/** Use the kart's held item. Returns an event for sound/particles. */
export function useItem(kart, state) {
  if (!kart.item) return null;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kart.boostTimer = ITEMS.boostSeconds;
    return { type: 'boost', kart };
  }
  if (kind === 'shield') {
    kart.shieldTimer = ITEMS.shieldSeconds;
    return { type: 'shield', kart };
  }
  if (kind === 'oil') {
    state.oils.push({ x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30, life: ITEMS.oilLifeSeconds });
    return { type: 'oil', kart };
  }
  // Rocket: a firework that chases the nearest kart ahead of this one.
  state.rockets.push({
    x: kart.x + Math.cos(kart.angle) * 40,
    y: kart.y + Math.sin(kart.angle) * 40,
    angle: kart.angle,
    speed: ITEMS.rocketSpeed,
    owner: kart,
    travelled: 0,
  });
  return { type: 'rocket', kart };
}

/** Step rockets and oil slicks; returns hit events for the race to announce. */
export function stepHazards(state, karts, dt) {
  const events = [];
  for (const oil of state.oils) oil.life -= dt;
  state.oils = state.oils.filter((o) => o.life > 0);
  for (const rocket of state.rockets) {
    // Home a little toward the nearest other kart ahead.
    let best = null;
    let bestD = 500 * 500;
    for (const kart of karts) {
      if (kart === rocket.owner || kart.finished) continue;
      const dx = kart.x - rocket.x;
      const dy = kart.y - rocket.y;
      const d = dx * dx + dy * dy;
      const ahead = dx * Math.cos(rocket.angle) + dy * Math.sin(rocket.angle) > 0;
      if (ahead && d < bestD) {
        bestD = d;
        best = kart;
      }
    }
    if (best) {
      const want = Math.atan2(best.y - rocket.y, best.x - rocket.x);
      let diff = want - rocket.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rocket.angle += Math.max(-ITEMS.rocketTurn * dt, Math.min(ITEMS.rocketTurn * dt, diff));
    }
    rocket.x += Math.cos(rocket.angle) * rocket.speed * dt;
    rocket.y += Math.sin(rocket.angle) * rocket.speed * dt;
    rocket.travelled += rocket.speed * dt;
    rocket.dead = rocket.travelled > ITEMS.rocketRange;
    for (const kart of karts) {
      if (kart === rocket.owner || kart.finished || rocket.dead) continue;
      const dx = kart.x - rocket.x;
      const dy = kart.y - rocket.y;
      if (dx * dx + dy * dy < 36 * 36) {
        rocket.dead = true;
        const result = hitKart(kart);
        events.push({ type: result === 'blocked' ? 'shield-block' : 'rocket-hit', kart, by: rocket.owner });
      }
    }
  }
  state.rockets = state.rockets.filter((r) => !r.dead);
  // Oil slicks spin a kart exactly once.
  for (const oil of state.oils) {
    for (const kart of karts) {
      if (kart.finished || kart.spinTimer > 0) continue;
      const dx = kart.x - oil.x;
      const dy = kart.y - oil.y;
      if (dx * dx + dy * dy < 30 * 30) {
        const result = hitKart(kart);
        if (result === 'spun') {
          oil.life = 0;
          events.push({ type: 'oil-hit', kart });
        }
      }
    }
  }
  state.oils = state.oils.filter((o) => o.life > 0);
  return events;
}
