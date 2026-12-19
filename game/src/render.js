// Sky Courier — everything the player sees: the scene, the HUD, the screens.
// One job: turn the game state into a picture, every frame.

import { CANVAS_W, CANVAS_H, FOCAL, COLORS, GAME_NAME, GAME_TAGLINE } from './config.js';
import { drawSky, drawSea, drawTerrainStrips, drawRunway, drawRing, project } from './terrain.js';
import { drawPlane, drawPlaneShadow } from './plane.js';
import { nextRing, ringsRemaining, objectiveText } from './missions.js';

/** The camera sits at the plane, looking where its nose points. */
export function cameraFor(plane) {
  return {
    x: plane.x,
    y: plane.y + 8,
    z: plane.z,
    heading: plane.heading,
    pitch: plane.pitch * 0.85,
    roll: plane.roll,
  };
}

/** Draw the world from the chase camera: sky, sea, land, strip, rings, plane. */
export function drawScene(ctx, game, time) {
  const cam = cameraFor(game.plane);
  drawSky(ctx, cam, game.terrain, time);
  drawSea(ctx, cam, time);
  drawTerrainStrips(ctx, cam, game.terrain);
  drawRunway(ctx, cam, game.mission.runway);
  drawRunway(ctx, cam, game.mission.home);
  const ring = nextRing(game.mission);
  for (const r of game.mission.rings) {
    drawRing(ctx, cam, r, time, r === ring);
  }
  drawPlaneShadow(ctx, cam, game.plane, game.terrain);
  drawPlane(ctx, game.plane);
  // A soft vignette keeps the edges calm and the centre readable.
  const v = ctx.createRadialGradient(
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.45,
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.95,
  );
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,20,40,0.22)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = color || COLORS.hudText;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** The full instrument panel: altitude, speed, heading, fuel, throttle. */
export function drawHud(ctx, game) {
  const p = game.plane;
  const m = game.mission;
  ctx.save();

  // Top-left: altitude and speed, the two numbers a pilot watches most.
  panel(ctx, 16, 14, 210, 96);
  label(ctx, 'ALTITUDE', 30, 38, 12, '#9fc4de');
  label(ctx, `${Math.max(0, Math.round(p.y))} ft`, 30, 68, 26);
  label(ctx, 'SPEED', 30, 96, 12, '#9fc4de');
  label(ctx, `${Math.round(p.speed)} kt`, 130, 68, 26);
  const vs = p.vspeed >= 0 ? `+${Math.round(p.vspeed)}` : `${Math.round(p.vspeed)}`;
  label(ctx, `V/S ${vs} ft/s`, 130, 96, 12, p.vspeed < -18 ? COLORS.hudRed : '#9fc4de');

  // Top-centre: the compass, a strip of the horizon's directions.
  drawCompass(ctx, p.heading);

  // Top-right: score, time and rings left.
  panel(ctx, CANVAS_W - 226, 14, 210, 96);
  label(ctx, 'SCORE', CANVAS_W - 212, 38, 12, '#9fc4de');
  label(ctx, `${game.totalScore}`, CANVAS_W - 212, 68, 26);
  label(ctx, `TIME ${fmtTime(m.time)}`, CANVAS_W - 30, 38, 12, '#9fc4de', 'right');
  label(ctx, `RINGS ${ringsRemaining(m)}`, CANVAS_W - 30, 68, 26, COLORS.hudAmber, 'right');
  label(ctx, m.name.toUpperCase(), CANVAS_W - 30, 96, 12, '#9fc4de', 'right');

  // Objective line, centred under the compass.
  const obj = objectiveText(m, p);
  ctx.font = 'bold 17px sans-serif';
  const ow = ctx.measureText(obj).width;
  panel(ctx, CANVAS_W / 2 - ow / 2 - 16, 118, ow + 32, 34);
  label(ctx, obj, CANVAS_W / 2, 141, 17, COLORS.hudText, 'center');

  // Bottom-left: artificial horizon, fuel and throttle.
  drawArtificialHorizon(ctx, p);
  drawFuelThrottle(ctx, p);

  // Bottom-right: wind and the next ring's bearing.
  drawWind(ctx, game);

  // A flashing low-fuel warning when the tank runs dry-ish.
  if (p.fuel < 25 && game.mode === 'flying') {
    const blink = Math.floor(game.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.hudRed;
      ctx.fillText('LOW FUEL — LAND SOON', CANVAS_W / 2, CANVAS_H - 24);
    }
  }

  // Transient banner messages: ring flown, sortie complete, and so on.
  if (game.message && game.messageTimer > 0) {
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8, 22, 38, 0.55)';
    const mw = ctx.measureText(game.message).width;
    ctx.fillRect(CANVAS_W / 2 - mw / 2 - 18, 168, mw + 36, 46);
    ctx.fillStyle = COLORS.hudAmber;
    ctx.fillText(game.message, CANVAS_W / 2, 200);
  }
  ctx.restore();
}

function fmtTime(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A scrolling compass strip: N, E, S, W and degrees, centred on heading. */
function drawCompass(ctx, heading) {
  const cx = CANVAS_W / 2;
  panel(ctx, cx - 190, 14, 380, 56);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 190, 14, 380, 56);
  ctx.clip();
  const deg = ((heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (let d = -180; d <= 180; d += 15) {
    const a = deg + d;
    const norm = ((a % 360) + 360) % 360;
    const x = cx + (d / 90) * 150;
    const major = norm % 90 === 0;
    const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm];
    ctx.strokeStyle = major ? COLORS.hudText : 'rgba(234,246,255,0.4)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, major ? 58 : 52);
    ctx.stroke();
    if (card) {
      ctx.fillStyle = COLORS.hudAmber;
      ctx.fillText(card, x, 36);
    } else if (norm % 45 === 0) {
      ctx.fillStyle = '#9fc4de';
      ctx.font = '11px sans-serif';
      ctx.fillText(`${norm}°`, x, 34);
      ctx.font = 'bold 15px sans-serif';
    }
  }
  ctx.restore();
  // The lubber line: the heading the nose actually points at.
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx, 62);
  ctx.lineTo(cx - 6, 70);
  ctx.lineTo(cx + 6, 70);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${Math.round(deg)}°`, cx, 88, 13, COLORS.hudText, 'center');
}

// ---------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------

/** The artificial horizon: sky above, ground below, rolling with the wings. */
function drawArtificialHorizon(ctx, p) {
  const cx = 78;
  const cy = CANVAS_H - 78;
  const r = 56;
  panel(ctx, cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2 + 22);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll);
  ctx.translate(0, p.pitch * 120);
  ctx.fillStyle = '#4a90c4';
  ctx.fillRect(-r - 4, -r - 4, (r + 4) * 2, r + 4);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r - 4, 0, (r + 4) * 2, r + 4);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  // The fixed wings of the gauge never roll; the world rolls behind them.
  ctx.strokeStyle = COLORS.hudAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 10, cy);
  ctx.moveTo(cx + 10, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  label(ctx, 'ATTITUDE', cx, cy + r + 30, 11, '#9fc4de', 'center');
}

/** Fuel and throttle bars, side by side under the horizon gauge. */
function drawFuelThrottle(ctx, p) {
  const x = 170;
  const y = CANVAS_H - 122;
  label(ctx, 'FUEL', x, y, 12, '#9fc4de');
  bar(ctx, x, y + 8, 150, 14, p.fuel / 100, p.fuel < 25 ? COLORS.hudRed : COLORS.hudGreen);
  label(ctx, `${Math.round(p.fuel)}%`, x + 158, y + 21, 13, COLORS.hudText);
  label(ctx, 'THROTTLE', x, y + 40, 12, '#9fc4de');
  bar(ctx, x, y + 48, 150, 14, p.throttle / 100, COLORS.hudAmber);
  label(ctx, `${Math.round(p.throttle)}%`, x + 158, y + 61, 13, COLORS.hudText);
}

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * frac), h, 5);
  ctx.fill();
}

/** Wind readout: strength and the direction it pushes the plane. */
function drawWind(ctx, game) {
  const x = CANVAS_W - 226;
  const y = CANVAS_H - 96;
  panel(ctx, x, y, 210, 82);
  label(ctx, 'WIND', x + 14, y + 24, 12, '#9fc4de');
  const w = game.windNow;
  const dir = w > 2 ? 'pushing right →' : w < -2 ? '← pushing left' : 'calm';
  label(ctx, `${Math.abs(Math.round(w))} ft/s ${dir}`, x + 14, y + 48, 15);
  label(ctx, game.mission.name, x + 14, y + 70, 12, '#9fc4de');
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

/** A centred button; returns its rectangle for click handling. */
function button(ctx, text, cx, y, w, h, hot) {
  const x = cx - w / 2;
  ctx.fillStyle = hot ? '#ffcf3d' : 'rgba(8, 22, 38, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = hot ? '#fff3b0' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hot ? '#20242a' : COLORS.hudText;
  ctx.fillText(text, cx, y + h / 2 + 7);
  return { x, y, w, h };
}

/**
 * The title screen: the game over a living sky, with its name and buttons.
 * Returns the button rectangles so input can answer clicks.
 */
export function drawTitle(ctx, game, time, muted) {
  drawScene(ctx, game, time);
  ctx.fillStyle = 'rgba(6, 18, 32, 0.42)';
  ctx.fillRect(0, 0, CANVAS_W, 300);
  ctx.fillRect(0, CANVAS_H - 190, CANVAS_W, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8d6';
  ctx.font = 'bold 74px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.fillText(GAME_NAME, CANVAS_W / 2, 108);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '22px sans-serif';
  ctx.fillText(GAME_TAGLINE, CANVAS_W / 2, 148);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cfe8f2';
  ctx.fillText('Three island sorties. Rings to thread, mail to deliver, one gentle landing.', CANVAS_W / 2, 178);
  const cx = CANVAS_W / 2;
  const buttons = {
    start: button(ctx, 'Start flying  —  Enter', cx, 560, 300, 52, true),
    how: button(ctx, 'How to fly', cx, 622, 300, 44, false),
  };
  // The mute toggle sits at the bottom-right corner, out of the way.
  buttons.mute = button(ctx, muted ? 'Sound: off' : 'Sound: on', CANVAS_W - 110, CANVAS_H - 52, 180, 40, false);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#cfe8f2';
  ctx.fillText('Keyboard: ↑ throttle & climb · ↓ slow & descend · ← → bank & turn · R restart · P pause', cx, 540);
  return buttons;
}

/** The "how to fly" card, drawn over the title scene. */
export function drawHowTo(ctx) {
  ctx.fillStyle = 'rgba(6, 18, 32, 0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, CANVAS_W / 2 - 330, 130, 660, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('How to fly', CANVAS_W / 2, 185);
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    '↑  Open the throttle and climb — hold it to build speed.',
    '↓  Close the throttle and descend — easy does it near the ground.',
    '←  →  Bank the wings; the plane turns into the bank.',
    'Fly through every glowing ring, in order, then land',
    'gently on the Coral Bay strip: slow, level, sink under 9 ft/s.',
    '',
    'Below stall speed the wing stops flying and the nose drops.',
    'Watch the fuel — an empty tank is a glider with a deadline.',
    'Later sorties bring gusts that push you sideways. Correct early.',
    '',
    'R  restart the sortie      P  pause      M  mute',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2 - 290, 230 + i * 30);
  });
  ctx.textAlign = 'center';
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#9fc4de';
  ctx.fillText('Click anywhere, or press Enter, to go back', CANVAS_W / 2, 540);
}

/** The briefing card before each sortie. Returns its button rectangles. */
export function drawBriefing(ctx, game) {
  const m = game.mission;
  ctx.fillStyle = 'rgba(6, 18, 32, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, CANVAS_W / 2 - 360, 150, 720, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAmber;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`SORTIE ${m.index + 1} OF 3`, CANVAS_W / 2, 196);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(m.name, CANVAS_W / 2, 244);
  ctx.font = '19px sans-serif';
  wrapText(ctx, m.brief, CANVAS_W / 2, 284, 640, 28);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#cfe8f2';
  ctx.fillText(
    `${m.rings.length} rings  ·  Wind ${m.windStrength} ft/s  ·  Fuel ${m.fuelStart}%  ·  Par ${Math.floor(m.parTime / 60)}:${String(m.parTime % 60).padStart(2, '0')}`,
    CANVAS_W / 2, 400,
  );
  const buttons = {
    fly: button(ctx, 'Fly the sortie  —  Enter', CANVAS_W / 2, 448, 300, 52, true),
  };
  return buttons;
}

/** Wrap a paragraph into centred lines. */
function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lh));
}

/** The pause veil. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 18, 32, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('Paused', CANVAS_W / 2, CANVAS_H / 2 - 10);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8f2';
  ctx.fillText('P to carry on  ·  R to restart the sortie', CANVAS_W / 2, CANVAS_H / 2 + 36);
}

/**
 * The end screen after a landing or a crash. Returns its button rectangles.
 */
export function drawEnd(ctx, game) {
  const result = game.endResult;
  const won = result === 'landed';
  ctx.fillStyle = won ? 'rgba(10, 40, 24, 0.55)' : 'rgba(40, 10, 8, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, CANVAS_W / 2 - 360, 150, 720, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.hudGreen : COLORS.hudRed;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(won ? 'Delivery complete!' : result === 'landed-short' ? 'Down safe — short run' : 'Down — the plane is done', CANVAS_W / 2, 220);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '19px sans-serif';
  ctx.fillText(game.endWords, CANVAS_W / 2, 258);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#cfe8f2';
  const lines = [
    `Rings flown: ${game.mission.rings.filter((r) => r.passed).length} of ${game.mission.rings.length}`,
    `Sortie score: ${game.mission.score}   ·   Total score: ${game.totalScore}`,
    `Time: ${fmtTime(game.mission.time)}  (par ${fmtTime(game.mission.parTime)})`,
  ];
  if (game.endBonus) lines.push(game.endBonus);
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 300 + i * 32));
  const buttons = {};
  if (won && game.mission.index + 1 < 3) {
    buttons.next = button(ctx, 'Next sortie  —  Enter', CANVAS_W / 2, 440, 300, 52, true);
  } else {
    buttons.retry = button(ctx, won ? 'Fly again  —  Enter' : 'Try again  —  R', CANVAS_W / 2, 440, 300, 52, true);
  }
  buttons.title = button(ctx, 'Back to title', CANVAS_W / 2, 504, 200, 38, false);
  return buttons;
}

