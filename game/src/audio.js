// Sawah Sprint: all sound is synthesised with WebAudio — no audio files, no
// network. The engine hum follows the player's speed; pickups, boosts, hits
// and the finish fanfare are short oscillator and noise gestures.

export function makeAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    muted: false,
    started: false,
  };
}

/** Call from a user gesture (click / key) so the browser allows audio. */
export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 60;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engine.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engine.start();
    audio.started = true;
  } catch {
    audio.started = false;
  }
}

function blip(audio, freqA, freqB, seconds, type = 'square', volume = 0.12) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.setValueAtTime(freqB, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

function noiseBurst(audio, seconds, volume = 0.15, filterFreq = 1200) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * seconds);
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = audio.ctx.createBufferSource();
  source.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  source.start(t);
}

/** Engine hum follows speed; call every frame. */
export function updateEngine(audio, speed, boosting) {
  if (!audio.ctx || !audio.engineGain) return;
  const target = audio.muted ? 0 : 0.02 + Math.min(0.06, Math.abs(speed) / 345 * 0.06) + (boosting ? 0.02 : 0);
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.1);
  audio.engine.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.28 + (boosting ? 40 : 0), audio.ctx.currentTime, 0.1);
}

/** Play one race event's sound. */
export function playEvent(audio, event) {
  if (!audio.ctx || audio.muted || !event) return;
  switch (event.type) {
    case 'beep':
      blip(audio, 440, 440, 0.12, 'square', 0.1);
      break;
    case 'go':
      blip(audio, 660, 990, 0.35, 'square', 0.14);
      break;
    case 'pickup':
      blip(audio, 880, 1320, 0.12, 'sine', 0.14);
      break;
    case 'boost':
      noiseBurst(audio, 0.5, 0.2, 900);
      break;
    case 'rocket':
      noiseBurst(audio, 0.4, 0.16, 2400);
      break;
    case 'rocket-hit':
    case 'oil-hit':
      blip(audio, 180, 60, 0.3, 'sawtooth', 0.18);
      noiseBurst(audio, 0.25, 0.12, 500);
      break;
    case 'shield-block':
      blip(audio, 520, 780, 0.15, 'triangle', 0.14);
      break;
    case 'lap':
      blip(audio, 660, 660, 0.1, 'square', 0.1);
      setTimeout(() => blip(audio, 880, 880, 0.14, 'square', 0.1), 120);
      break;
    case 'finish':
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(audio, f, f, 0.22, 'triangle', 0.14), i * 140));
      break;
    default:
      break;
  }
}
