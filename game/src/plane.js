// Sky Courier — the bush plane: arcade flight physics and its drawing.
// One job: how the plane moves through the air, and what it looks like.

import { CANVAS_W, CANVAS_H, FOCAL, STALL_SPEED, MAX_SPEED, TAKEOFF_SPEED, TURN_RATE, ROLL_RATE, PITCH_RATE, MAX_BANK, MAX_PITCH, FUEL_BURN, FUEL_IDLE, COLORS } from './config.js';

const KT_TO_FPS = 1.68781; // knots to feet per second

/** A fresh plane sitting on the home strip, engine warm, tank full. */
export function makePlane() {
  return {
    x: 0,
    y: 0, // feet above sea level; the strip is at 0
    z: 0,
    heading: 0, // radians, 0 = due north along the route
    roll: 0, // radians, positive = banking right
    pitch: 0, // radians, positive = nose up
    speed: 0, // knots
    throttle: 0, // percent
    fuel: 100, // percent of tank
    vspeed: 0, // ft/s, positive = climbing
    onGround: true,
    propAngle: 0, // radians, for the spinning propeller blur
  };
}

/**
 * Advance the plane one step. `input` is { pitch: -1..1, roll: -1..1,
 * throttle: -1..1 } from the stick, `wind` is lateral ft/s, `groundH` is the
 * terrain height under the plane. Returns nothing; the plane is mutated.
 */
export function stepPlane(plane, input, dt, wind, groundH) {
  // Throttle lever: the stick moves it, the engine answers smoothly.
  plane.throttle = clamp(plane.throttle + input.throttle * 35 * dt, 0, 100);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Airspeed chases the throttle, and climbing bleeds it off.
  const desired = 25 + (plane.throttle / 100) * (MAX_SPEED - 25);
  plane.speed += (desired - plane.speed) * 0.45 * dt;
  plane.speed -= Math.sin(plane.pitch) * 26 * dt;
  plane.speed = Math.max(0, plane.speed);

  // Roll follows the stick and settles level when the stick is centred.
  plane.roll += input.roll * ROLL_RATE * dt;
  if (input.roll === 0) plane.roll -= plane.roll * 1.6 * dt;
  plane.roll = clamp(plane.roll, -MAX_BANK, MAX_BANK);

  // Pitch follows the stick and settles back toward level slowly, so a
  // descent the pilot sets stays set while they watch the strip.
  plane.pitch += input.pitch * PITCH_RATE * dt;
  if (input.pitch === 0) plane.pitch -= plane.pitch * 0.3 * dt;
  plane.pitch = clamp(plane.pitch, -MAX_PITCH, MAX_PITCH);

  // A banked wing turns the plane; the harder the bank, the faster the turn.
  plane.heading += plane.roll * TURN_RATE * dt;

  // Lift: above stall speed the wing flies the pitch; below it, it sinks.
  const fps = plane.speed * KT_TO_FPS;
  if (plane.speed > STALL_SPEED) {
    plane.vspeed = Math.sin(plane.pitch) * fps * 0.85;
  } else {
    // No lift: the nose drops and the plane sinks fast — trade altitude
    // for speed or it will not end well.
    plane.vspeed -= (STALL_SPEED - plane.speed) * 5.5 * dt;
    plane.vspeed = Math.max(plane.vspeed, -55);
  }
  if (plane.onGround && plane.speed < TAKEOFF_SPEED) plane.vspeed = 0;

  // Move through the world: forward along the heading, wind pushing sideways.
  plane.x += Math.sin(plane.heading) * fps * dt + wind * dt;
  plane.z += Math.cos(plane.heading) * fps * dt;
  plane.y += plane.vspeed * dt;

  // The ground is solid: rolling on it, or touching down, stops the fall.
  if (plane.y <= groundH) {
    plane.y = groundH;
    if (plane.vspeed < 0) plane.vspeed = 0;
    plane.onGround = plane.speed < TAKEOFF_SPEED;
  } else {
    plane.onGround = false;
  }

  // Fuel burns with the throttle; an empty tank means a dead engine.
  const burn = FUEL_IDLE + (plane.throttle / 100) * (FUEL_BURN - FUEL_IDLE);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);

  plane.propAngle += (0.6 + plane.throttle / 100) * 28 * dt;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Speed in feet per second, for anything that measures distance. */
export function planeSpeedFps(plane) {
  return plane.speed * KT_TO_FPS;
}

/** True when the wheels have left the ground. */
export function isAirborne(plane) {
  return !plane.onGround;
}

// ---------------------------------------------------------------------------
// Drawing — the plane, seen from behind and slightly above, as the pilot does
// ---------------------------------------------------------------------------

/** Draw the plane in chase view, banking with its roll, pitching with climb. */
export function drawPlane(ctx, plane) {
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H * 0.60 + plane.pitch * 130;
  const s = 1.0 + plane.speed * 0.0006; // a touch bigger as the air rushes
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.9);
  ctx.scale(s, s);

  // Spinning propeller blur, peeking above the nose.
  ctx.save();
  ctx.translate(0, -26);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = 'rgba(220, 225, 230, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main wings, wide and straight, red tips like the courier's livery.
  ctx.fillStyle = COLORS.planeCream;
  ctx.strokeStyle = COLORS.planeDark;
  ctx.lineWidth = 2.5;
  wing(ctx, -1);
  wing(ctx, 1);

  // Tailplane.
  ctx.fillStyle = COLORS.planeRed;
  ctx.beginPath();
  ctx.moveTo(-58, 26);
  ctx.lineTo(-30, 18);
  ctx.lineTo(-30, 30);
  ctx.lineTo(-58, 34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(58, 26);
  ctx.lineTo(30, 18);
  ctx.lineTo(30, 30);
  ctx.lineTo(58, 34);
  ctx.closePath();
  ctx.fill();

  // Fuselage: a warm cream body with the courier's red cheatline.
  ctx.fillStyle = COLORS.planeCream;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(20, -28, 22, -6);
  ctx.lineTo(24, 26);
  ctx.quadraticCurveTo(24, 38, 0, 38);
  ctx.quadraticCurveTo(-24, 38, -24, 26);
  ctx.lineTo(-22, -6);
  ctx.quadraticCurveTo(-20, -28, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red cheatline and the mail satchel badge.
  ctx.fillStyle = COLORS.planeRed;
  ctx.fillRect(-22, 2, 44, 7);
  ctx.fillStyle = '#fdf3d8';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAIL', 0, 24);

  // Vertical tail fin, red with a cream tip.
  ctx.fillStyle = COLORS.planeRed;
  ctx.beginPath();
  ctx.moveTo(-12, -30);
  ctx.lineTo(0, -62);
  ctx.lineTo(12, -30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.planeCream;
  ctx.beginPath();
  ctx.moveTo(-5, -44);
  ctx.lineTo(0, -62);
  ctx.lineTo(5, -44);
  ctx.closePath();
  ctx.fill();

  // Tail light, blinking once a second.
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ff5d4d';
    ctx.beginPath();
    ctx.arc(0, 38, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One wing, mirrored by `side` (-1 left, +1 right). */
function wing(ctx, side) {
  ctx.beginPath();
  ctx.moveTo(side * 18, -14);
  ctx.lineTo(side * 128, -6);
  ctx.lineTo(side * 128, 8);
  ctx.lineTo(side * 18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.planeRed;
  ctx.beginPath();
  ctx.moveTo(side * 108, -7);
  ctx.lineTo(side * 128, -6);
  ctx.lineTo(side * 128, 8);
  ctx.lineTo(side * 108, 8);
  ctx.closePath();
  ctx.fill();
}

/** The plane's shadow on the ground below, fading with height. */
export function drawPlaneShadow(ctx, cam, plane, terrain) {
  const groundH = terrain.heightAt(plane.x, plane.z);
  if (plane.y - groundH > 900) return;
  const p = { x: plane.x, y: groundH + 2, z: plane.z };
  // Project the ground point through the same view as the terrain.
  const dx = p.x - cam.x;
  const dz = p.z - cam.z;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const depth = dx * sinH + dz * cosH;
  if (depth < 10) return;
  const lateral = dx * cosH - dz * sinH;
  const horizonY = CANVAS_H * 0.52 + cam.pitch * FOCAL;
  const sx = CANVAS_W / 2 + (lateral * FOCAL) / depth;
  const sy = horizonY - ((p.y - cam.y) * FOCAL) / depth;
  const alt = Math.max(0, plane.y - groundH);
  const alpha = Math.max(0.04, 0.30 - alt / 3000);
  const r = Math.max(6, (140 * FOCAL) / depth / (1 + alt / 500));
  ctx.fillStyle = `rgba(10, 30, 20, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy, r, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}
