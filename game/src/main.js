// Sawah Sprint — Balapan Kart Kampung: the entry point. Wires the race, the
// renderer, the input and the sound together, runs a fixed-step loop, and
// stages the deterministic ?shot= scenes the screenshots are taken from.
// Nothing here loads over the network: the whole game is static files.

import { makeRace, startRace, stepRace, applyPlayerInput, SCREEN_TITLE, SCREEN_RESULTS, SCREEN_PAUSED, SCREEN_RACE, SCREEN_COUNTDOWN } from './race.js';
import { render } from './render.js';
import { makeInput, bindInput, buttonAt } from './input.js';
import { makeAudio, ensureAudio, updateEngine, playEvent } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? Date.now() % 100000) || 7;

let race = shotName ? stageShot(shotName, seed) : makeRace(seed);
const input = makeInput();
const audio = makeAudio();
race.muted = false;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function view() {
  return { w: window.innerWidth, h: window.innerHeight };
}

function restart() {
  race = makeRace(Date.now() % 100000);
  race.muted = audio.muted;
  startRace(race);
  status.textContent = 'Balapan dimulai. Putaran 1 dari 3.';
}

function clickButton(id) {
  ensureAudio(audio);
  if (id === 'start') {
    startRace(race);
    status.textContent = 'Balapan dimulai. Putaran 1 dari 3.';
  } else if (id === 'again') {
    restart();
  } else if (id === 'pause') {
    if (race.screen === SCREEN_RACE || race.screen === SCREEN_COUNTDOWN) race.screen = SCREEN_PAUSED;
    else if (race.screen === SCREEN_PAUSED) race.screen = SCREEN_RACE;
  } else if (id === 'mute') {
    audio.muted = !audio.muted;
    race.muted = audio.muted;
  }
}

bindInput(input, canvas, (code) => {
  if (code === 'Enter' && race.screen === SCREEN_TITLE) clickButton('start');
  else if (code === 'KeyP') clickButton('pause');
  else if (code === 'KeyM') clickButton('mute');
  else if (code === 'KeyR' && race.screen === SCREEN_RESULTS) clickButton('again');
  else if (code === 'Space' || code.startsWith('Arrow')) ensureAudio(audio);
}, (x, y) => {
  clickButton(buttonAt(race.buttons, x, y));
});

// Screenshot scenes render frozen: the staged frame is the screenshot.
if (shotName) {
  render(ctx, race, view());
  window.__shotReady = true;
} else {
  const STEP = 1 / 60;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      applyPlayerInput(race, input);
      stepRace(race, STEP);
      for (const event of race.events) playEvent(audio, event);
      race.events.length = 0;
    }
    updateEngine(audio, race.player.speed, race.player.boostTimer > 0 || race.player.miniTurboTimer > 0);
    render(ctx, race, view());
    if (race.screen === SCREEN_RACE) {
      status.textContent = `Putaran ${race.lap} dari 3.`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
