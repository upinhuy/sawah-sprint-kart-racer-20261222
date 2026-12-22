// Sawah Sprint: the screenshot scenes behind ?shot=start|race|items|finish.
// Each one plays the real rules forward from a fresh race for a fixed number
// of steps, the player's kart steered by the same autopilot the AI uses, so
// the frame is what a real race looks like and the same seed always gives
// the same frame. No screenshot is staged by hand.

import { makeRace, startRace, stepRace, SCREEN_RESULTS } from './race.js';
import { autopilotPlayer } from './racers.js';

const STEP = 1 / 60;
const RACE_SECONDS = 26;
const ITEMS_SECONDS = 16;
const FINISH_LIMIT_SECONDS = 420;

/** Drive the player's kart with the autopilot for `seconds` of race time. */
function drive(race, seconds, skill) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.screen === SCREEN_RESULTS) break;
    autopilotPlayer(race.player, race, STEP, race.random, skill);
    stepRace(race, STEP);
    race.events.length = 0;
  }
}

/**
 * Set `race` to the named scene and return the screen to draw. The race is
 * left frozen at that moment; main.js renders it without stepping further.
 */
export function stageShot(name, seed) {
  const race = makeRace(seed);
  race.shotMode = true;
  if (name === 'race') {
    startRace(race);
    drive(race, RACE_SECONDS, 1.02);
    return race;
  }
  if (name === 'items') {
    startRace(race);
    drive(race, ITEMS_SECONDS, 1.02);
    // Make sure the shot shows an item in hand and a box ahead to grab.
    if (!race.player.item) race.player.item = 'rocket';
    const box = race.boxes.find((b) => b.active) ?? race.boxes[0];
    box.active = true;
    box.x = race.player.x + Math.cos(race.player.angle) * 130;
    box.y = race.player.y + Math.sin(race.player.angle) * 130;
    const rival = race.karts.find((k) => !k.player && !k.finished);
    if (rival) rival.boostTimer = 1.2;
    return race;
  }
  if (name === 'finish') {
    startRace(race);
    const steps = Math.round(FINISH_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (race.screen === SCREEN_RESULTS) break;
      autopilotPlayer(race.player, race, STEP, race.random, 1.1);
      stepRace(race, STEP);
      race.events.length = 0;
    }
    return race;
  }
  return race;
}
