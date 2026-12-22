// Sawah Sprint: one kart's physics. Steering, acceleration, drifting with a
// mini-turbo on release, boost flames, and a spin that turns the kart exactly
// once (0.7 s, no steering) when a rocket or an oil slick catches it.

import { KART } from './config.js';
import { angleDifference, clamp } from './random.js';

export function makeKart(racer, slot) {
  return {
    name: racer.name,
    colour: racer.colour,
    helmet: racer.helmet,
    player: !!racer.player,
    x: slot.x,
    y: slot.y,
    angle: slot.angle,
    speed: 0,
    // Race progress: continuous distance along the loop (shortcut included).
    distance: -70,
    nearIndex: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    // Controls, set each step by the player or the AI.
    throttle: 0, // -1 brake/reverse .. 1 full throttle
    steer: 0, // -1 left .. 1 right
    drifting: false,
    driftCharge: 0,
    driftSide: 0,
    // Timers.
    boostTimer: 0,
    miniTurboTimer: 0,
    spinTimer: 0,
    shieldTimer: 0,
    item: null,
    // Presentation.
    offTrack: false,
    onDirt: false,
    slipAngle: 0,
    spinStart: 0,
  };
}

/**
 * Step one kart for `dt` seconds. `surface` comes from track.surfaceAt so
 * the caller can reuse it for particles. Returns nothing; mutates the kart.
 */
export function stepKart(kart, dt, surface) {
  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.angle += (Math.PI * 2 / KART.spinSeconds) * dt;
    kart.speed = Math.max(0, kart.speed - 500 * dt);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    kart.slipAngle = 0;
    return;
  }

  const onDirt = surface.kind === 'dirt';
  const offTrack = surface.kind === 'grass';
  kart.offTrack = offTrack;
  kart.onDirt = onDirt;

  let maxSpeed = KART.maxSpeed;
  if (offTrack) maxSpeed = KART.offTrackMax;
  else if (onDirt) maxSpeed = KART.dirtMax;
  if (kart.boostTimer > 0) {
    kart.boostTimer -= dt;
    maxSpeed *= KART.boostFactor;
  }
  if (kart.miniTurboTimer > 0) {
    kart.miniTurboTimer -= dt;
    maxSpeed *= KART.miniTurboBoost;
  }

  // Acceleration.
  if (kart.throttle > 0) kart.speed += KART.accel * kart.throttle * dt;
  else if (kart.throttle < 0) {
    if (kart.speed > 5) kart.speed -= KART.brake * dt;
    else kart.speed = Math.max(-KART.reverseMax, kart.speed + KART.accel * 0.6 * dt);
  } else {
    kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), 260 * dt);
  }
  if (kart.speed > maxSpeed) kart.speed = Math.max(maxSpeed, kart.speed - 900 * dt);
  if (kart.speed < -KART.reverseMax) kart.speed = -KART.reverseMax;

  // Steering: sharper when slow, calmer at full speed; drift turns harder
  // and slides the tail out, charging the mini-turbo.
  const speedFactor = clamp(Math.abs(kart.speed) / KART.maxSpeed, 0, 1);
  let steerRate = KART.steerRate - (KART.steerRate - KART.steerAtSpeed) * speedFactor;
  if (kart.drifting && Math.abs(kart.speed) > 60) {
    steerRate = KART.driftSteer;
    kart.driftCharge = Math.min(1, kart.driftCharge + KART.driftChargeRate * dt);
    kart.driftSide = Math.sign(kart.steer) || kart.driftSide || 1;
    kart.slipAngle += (kart.driftSide * 0.55 - kart.slipAngle) * Math.min(1, 8 * dt);
  } else {
    if (kart.drifting && kart.driftCharge >= KART.driftMinCharge) {
      kart.miniTurboTimer = KART.miniTurboSeconds;
    }
    kart.driftCharge = 0;
    kart.slipAngle += (0 - kart.slipAngle) * Math.min(1, 10 * dt);
  }
  const direction = kart.speed >= 0 ? 1 : -1;
  kart.angle += kart.steer * steerRate * direction * dt * (kart.drifting ? 1 : 1);
  kart.x += Math.cos(kart.angle + kart.slipAngle * 0.35) * kart.speed * dt;
  kart.y += Math.sin(kart.angle + kart.slipAngle * 0.35) * kart.speed * dt;

  // Stay inside the world.
  kart.x = clamp(kart.x, 40, 2560);
  kart.y = clamp(kart.y, 40, 1760);
}

/** Spin the kart exactly once, unless its bamboo shield eats the hit. */
export function hitKart(kart) {
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    return 'blocked';
  }
  if (kart.spinTimer > 0) return 'spinning';
  kart.spinTimer = KART.spinSeconds;
  kart.spinStart = kart.angle;
  kart.driftCharge = 0;
  kart.drifting = false;
  return 'spun';
}

/** Steer toward a target point: returns {throttle, steer} for an AI driver. */
export function steerToward(kart, tx, ty, targetSpeed) {
  const dx = tx - kart.x;
  const dy = ty - kart.y;
  const want = Math.atan2(dy, dx);
  const diff = angleDifference(kart.angle, want);
  const steer = clamp(diff * 2.2, -1, 1);
  let throttle = 1;
  if (Math.abs(diff) > 1.9) throttle = 0.2;
  else if (Math.abs(diff) > 1.2) throttle = 0.45;
  if (kart.speed > targetSpeed) throttle = Math.min(throttle, 0.25);
  return { throttle, steer };
}
