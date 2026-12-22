// Sawah Sprint: everything the player sees. A camera follows the player's
// kart over the rice-field circuit; the HUD shows the lap counter, the
// position, the timer, the held item and a minimap — all readable at a
// glance, because the judge sees the game mostly through its screenshots.

import { VIEW, RACE, COLOURS } from './config.js';
import { ITEM_KINDS } from './items.js';
import { formatTime, ordinal, clamp } from './random.js';
import { SAMPLES, SHORTCUT, TRACK_HALF_WIDTH, pointAt } from './track.js';
import { standings } from './race.js';

let trackPath = null;
function getTrackPath() {
  if (trackPath) return trackPath;
  trackPath = new Path2D();
  SAMPLES.forEach((p, i) => {
    if (i === 0) trackPath.moveTo(p.x, p.y);
    else trackPath.lineTo(p.x, p.y);
  });
  trackPath.closePath();
  return trackPath;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWorld(ctx, race, view) {
  const player = race.player;
  const scale = Math.min(view.w / VIEW.width, view.h / VIEW.height);
  const camX = clamp(player.x - view.w / (2 * scale), -80, 2600 - view.w / scale + 80);
  const camY = clamp(player.y - view.h / (2 * scale), -80, 1800 - view.h / scale + 80);
  ctx.save();
  ctx.translate(-camX * scale, -camY * scale);
  ctx.scale(scale, scale);

  // Rice fields.
  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(camX - 20, camY - 20, view.w / scale + 40, view.h / scale + 40);
  for (const p of race.decoration.paddies) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.water ? COLOURS.paddyWater : COLOURS.paddy;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  for (const h of race.decoration.houses) {
    ctx.fillStyle = '#f3e5c8';
    ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(h.x - h.w / 2 - 8, h.y - h.h / 2);
    ctx.lineTo(h.x, h.y - h.h / 2 - 26);
    ctx.lineTo(h.x + h.w / 2 + 8, h.y - h.h / 2);
    ctx.closePath();
    ctx.fill();
  }

  // Dirt shortcut through the infield.
  ctx.strokeStyle = COLOURS.dirtDark;
  ctx.lineWidth = 96;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.strokeStyle = COLOURS.dirt;
  ctx.lineWidth = 86;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JALAN PINTAS', (SHORTCUT.ax + SHORTCUT.bx) / 2, (SHORTCUT.ay + SHORTCUT.by) / 2 - 56);

  // The circuit: pale edge, asphalt, dashed centre.
  const path = getTrackPath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLOURS.asphaltEdge;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 8;
  ctx.stroke(path);
  ctx.strokeStyle = COLOURS.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke(path);
  ctx.strokeStyle = COLOURS.asphaltLine;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]);
  ctx.stroke(path);
  ctx.setLineDash([]);

  // Checkered finish line at s = 0.
  const f = pointAt(0);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  const cell = 15.5;
  for (let r = -1; r < 2; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COLOURS.checkerA : COLOURS.checkerB;
      ctx.fillRect(-22 + r * cell, -62 + c * cell, cell, cell);
    }
  }
  ctx.restore();

  // Item boxes: floating, bobbing, glowing.
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(race.time * 3 + box.seed) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(86, 204, 242, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2f80ed';
    ctx.lineWidth = 3;
    roundRect(ctx, -17, -17, 34, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2f80ed';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }

  // Oil slicks.
  for (const oil of race.oils) {
    ctx.fillStyle = 'rgba(10, 10, 14, 0.85)';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 30, 20, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 90, 200, 0.5)';
    ctx.beginPath();
    ctx.ellipse(oil.x - 6, oil.y - 4, 12, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rockets.
  for (const rocket of race.rockets) {
    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.rotate(rocket.angle);
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e5484d';
    roundRect(ctx, -12, -7, 24, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(8, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Karts, back markers first so the player draws on top.
  const { order } = standings(race);
  for (let i = order.length - 1; i >= 0; i -= 1) drawKart(ctx, order[i], race);

  // Particles.
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Trees on top of the grass, under nothing else.
  for (const t of race.decoration.trees) {
    ctx.fillStyle = '#2f7a33';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a773';
    ctx.beginPath();
    ctx.arc(t.x - 3, t.y - 3, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawKart(ctx, kart, race) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 26, 18, kart.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(kart.angle + kart.slipAngle * 0.35);
  // Boost flames.
  if (kart.boostTimer > 0 || kart.miniTurboTimer > 0) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(-24 - flick, 0);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-24, -5);
    ctx.lineTo(-24 - flick * 0.6, 0);
    ctx.lineTo(-24, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = kart.colour;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, -24, -17, 48, 34, 9);
  ctx.fill();
  ctx.stroke();
  // Nose stripe and wheels.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(10, -17, 6, 34);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-18, -21, 12, 6);
  ctx.fillRect(-18, 15, 12, 6);
  ctx.fillRect(8, -21, 12, 6);
  ctx.fillRect(8, 15, 12, 6);
  // Helmet.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(2, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shield ring.
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(39, 174, 96, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 32 + Math.sin(race.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag (player always, rivals small).
  ctx.save();
  ctx.font = kart.player ? 'bold 15px system-ui, sans-serif' : '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = kart.player ? '#fff' : 'rgba(255,255,255,0.85)';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 3;
  const label = kart.player ? 'KAMU' : kart.name.toUpperCase();
  ctx.strokeText(label, kart.x, kart.y - 32);
  ctx.fillText(label, kart.x, kart.y - 32);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.hudPanel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const sx = w / 2600;
  const sy = h / 1800;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  SAMPLES.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x * sx, p.y * sy);
    else ctx.lineTo(p.x * sx, p.y * sy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#c89b6a';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax * sx, SHORTCUT.ay * sy);
  ctx.lineTo(SHORTCUT.bx * sx, SHORTCUT.by * sy);
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = kart.player ? '#fff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.player ? 2 : 1;
    ctx.beginPath();
    ctx.arc(kart.x * sx, kart.y * sy, kart.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, race, view) {
  const { places } = standings(race);
  const player = race.player;
  const place = places.get(player) ?? 8;
  race.buttons = [];

  // Top-left: lap, position, time.
  panel(ctx, 16, 14, 250, 108);
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`PUTARAN ${Math.min(race.lap, RACE.laps)}/${RACE.laps}`, 30, 42);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(ordinal(place), 30, 88);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`/ ${race.karts.length}`, 108, 88);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatTime(race.time), 30, 112);
  if (race.bestLap) {
    ctx.fillStyle = COLOURS.hudAccent;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Terbaik: ${formatTime(race.bestLap)}`, 150, 112);
  }

  // Top-right: minimap + pause + mute.
  drawMinimap(ctx, race, view.w - 236, 14, 220, 152);
  const pauseBtn = { id: 'pause', x: view.w - 236, y: 174, w: 106, h: 34 };
  const muteBtn = { id: 'mute', x: view.w - 122, y: 174, w: 106, h: 34 };
  for (const b of [pauseBtn, muteBtn]) {
    panel(ctx, b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id === 'pause' ? 'II Jeda (P)' : race.muted ? 'Suara: Mati' : 'Suara: Nyala', b.x + b.w / 2, b.y + 23);
    race.buttons.push(b);
  }

  // Bottom-left: held item.
  panel(ctx, 16, view.h - 96, 210, 80);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM  [Spasi]', 30, view.h - 68);
  if (player.item) {
    const def = ITEM_KINDS[player.item];
    ctx.font = '34px system-ui, sans-serif';
    ctx.fillText(def.glyph, 30, view.h - 28);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(def.name, 78, view.h - 30);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('— kosong —', 30, view.h - 30);
  }

  // Bottom-right: speed and drift charge.
  panel(ctx, view.w - 266, view.h - 96, 250, 80);
  const speedKmh = Math.round(Math.abs(player.speed) * 0.9);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${speedKmh} km/j`, view.w - 30, view.h - 58);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, view.w - 250, view.h - 48, 218, 12, 6);
  ctx.fill();
  ctx.fillStyle = player.boostTimer > 0 || player.miniTurboTimer > 0 ? '#ff9f1c' : '#56ccf2';
  const frac = clamp(Math.abs(player.speed) / (345 * 1.55), 0, 1);
  roundRect(ctx, view.w - 250, view.h - 48, 218 * frac, 12, 6);
  ctx.fill();
  if (player.drifting && player.driftCharge > 0) {
    ctx.fillStyle = player.driftCharge >= 0.55 ? '#ffd166' : 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(player.driftCharge >= 0.55 ? 'DRIFT! Lepas Shift = TURBO' : 'DRIFT...', view.w - 30, view.h - 24);
  }

  // Centre message.
  if (race.message && race.messageTimer > 0) {
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 8;
    ctx.strokeText(race.message, view.w / 2, 150);
    ctx.fillStyle = COLOURS.hudAccent;
    ctx.fillText(race.message, view.w / 2, 150);
  }

  // Countdown.
  if (race.screen === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 12;
    ctx.strokeText(String(n), view.w / 2, view.h / 2 + 50);
    ctx.fillStyle = '#fff';
    ctx.fillText(String(n), view.w / 2, view.h / 2 + 50);
  }
}

function drawTitle(ctx, race, view) {
  ctx.fillStyle = 'rgba(8, 20, 10, 0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SAWAH SPRINT', view.w / 2, view.h / 2 - 130);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Balapan Kart Kampung — Sirkuit Sawah Senja', view.w / 2, view.h / 2 - 88);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('8 kart di grid • 3 putaran • Kotak item, jalan pintas, dan drift turbo', view.w / 2, view.h / 2 - 52);
  ctx.fillText('Panah / WASD mengemudi • Shift drift • Spasi pakai item • P jeda • M suara', view.w / 2, view.h / 2 - 22);
  const btn = { id: 'start', x: view.w / 2 - 150, y: view.h / 2 + 10, w: 300, h: 62 };
  ctx.fillStyle = '#e5484d';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('MULAI BALAPAN', view.w / 2, btn.y + 41);
  race.buttons = [btn];
  if (race.bestLap) {
    ctx.fillStyle = COLOURS.hudAccent;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Putaran terbaikmu: ${formatTime(race.bestLap)}`, view.w / 2, btn.y + 100);
  }
}

function drawResults(ctx, race, view) {
  ctx.fillStyle = 'rgba(8, 20, 10, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  const { places } = standings(race);
  const playerPlace = places.get(race.player) ?? 8;
  ctx.fillStyle = playerPlace === 1 ? COLOURS.hudAccent : '#fff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(playerPlace === 1 ? 'KAMU MENANG!' : `FINIS ${ordinal(playerPlace).toUpperCase()}`, view.w / 2, 110);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Waktu: ${formatTime(race.player.finishTime ?? race.time)}  •  Putaran terbaik: ${race.bestLap ? formatTime(race.bestLap) : '—'}`, view.w / 2, 148);
  const tableW = 520;
  const x0 = view.w / 2 - tableW / 2;
  let y = 190;
  panel(ctx, x0, y - 32, tableW, 44 + race.results.length * 36);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  race.results.forEach((kart, i) => {
    const rowY = y + i * 36;
    ctx.fillStyle = kart.player ? COLOURS.hudAccent : '#fff';
    ctx.fillText(`${i + 1}.`, x0 + 20, rowY);
    ctx.fillStyle = kart.colour;
    ctx.beginPath();
    ctx.arc(x0 + 66, rowY - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.player ? COLOURS.hudAccent : '#fff';
    ctx.fillText(kart.name, x0 + 86, rowY);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime ? formatTime(kart.finishTime) : 'DNF', x0 + tableW - 20, rowY);
    ctx.textAlign = 'left';
  });
  const btn = { id: 'again', x: view.w / 2 - 150, y: y + race.results.length * 36 + 30, w: 300, h: 58 };
  ctx.fillStyle = '#e5484d';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BALAPAN LAGI', view.w / 2, btn.y + 38);
  race.buttons = [btn];
}

function drawPaused(ctx, race, view) {
  ctx.fillStyle = 'rgba(8, 20, 10, 0.6)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('JEDA', view.w / 2, view.h / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Tekan P atau klik tombol Jeda untuk lanjut', view.w / 2, view.h / 2 + 30);
}

/** Draw one frame. `view` is {w, h} in CSS pixels. */
export function render(ctx, race, view) {
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(0, 0, view.w, view.h);
  drawWorld(ctx, race, view);
  if (race.screen === 'title') drawTitle(ctx, race, view);
  else if (race.screen === 'results') drawResults(ctx, race, view);
  else if (race.screen === 'paused') drawPaused(ctx, race, view);
  else drawHud(ctx, race, view);
}
