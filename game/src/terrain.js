// Sky Courier — island terrain, sky, sea and the pseudo-3D renderer.
// One job: the world the plane flies over, and how it is drawn.

import { CANVAS_W, CANVAS_H, FOCAL, VIEW_FAR, VIEW_NEAR, COLORS, ROUTE_LENGTH, STRIP_HALF_WIDTH } from './config.js';
import { makeRng, randRange, fbmNoise } from './random.js';

// ---------------------------------------------------------------------------
// Heightmap
// ---------------------------------------------------------------------------

/** Build a terrain for one seed: rolling hills, island bumps, flat strips. */
export function makeTerrain(seed) {
  const rng = makeRng(seed * 7919 + 13);
  // A handful of island hills scattered off the mail route.
  const bumps = [];
  for (let i = 0; i < 9; i++) {
    bumps.push({
      x: randRange(rng, -4200, 4200),
      z: randRange(rng, 800, ROUTE_LENGTH + 2200),
      r: randRange(rng, 700, 1600),
      h: randRange(rng, 260, 620),
    });
  }
  // Drifting clouds, placed high above the sea.
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    clouds.push({
      x: randRange(rng, -5200, 5200),
      y: randRange(rng, 900, 1600),
      z: randRange(rng, -1500, ROUTE_LENGTH + 4000),
      s: randRange(rng, 160, 420),
      drift: randRange(rng, 4, 11),
    });
  }

  /** Height in feet at world (x, z). Sea level is 0; land rises above it. */
  function heightAt(x, z) {
    // Rolling hills, strongest away from the mail corridor.
    const corridor = Math.min(1, Math.abs(x) / 1600);
    const hills = fbmNoise(x * 0.00042, z * 0.00042, seed, 4);
    let h = (hills - 0.42) * 520 * (0.25 + 0.75 * corridor);
    for (const b of bumps) {
      const dx = (x - b.x) / b.r;
      const dz = (z - b.z) / b.r;
      const d2 = dx * dx + dz * dz;
      // Hills stay low over the mail corridor so the route stays flyable.
      if (d2 < 4) h += b.h * Math.exp(-d2 * 1.4) * (0.2 + 0.8 * corridor);
    }
    // The sea floor stays below the water; the shore is a gentle shelf.
    if (h < 0) h = Math.max(h, -60);
    // Flatten the ground around both airstrips so landings are fair.
    h = flattenNear(h, x, z, 0, 0, 420, 900);
    h = flattenNear(h, x, z, 0, ROUTE_LENGTH, 420, 900);
    return h;
  }

  return { seed, bumps, clouds, heightAt };
}

/** Ease the height to 0 inside a radius around (cx, cz). */
function flattenNear(h, x, z, cx, cz, inner, outer) {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d >= outer) return h;
  if (d <= inner) return 0;
  const t = (d - inner) / (outer - inner);
  return h * t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

/**
 * Project a world point into screen space from a camera.
 * Returns { sx, sy, depth } or null when the point is behind the camera.
 */
export function project(cam, wx, wy, wz) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const depth = dx * sinH + dz * cosH; // distance along the view axis
  if (depth < 8) return null;
  const lateral = dx * cosH - dz * sinH; // distance across the view axis
  const horizonY = CANVAS_H * 0.52 + cam.pitch * FOCAL;
  const sx = CANVAS_W / 2 + (lateral * FOCAL) / depth;
  const sy = horizonY - (dy * FOCAL) / depth;
  return { sx, sy, depth };
}

/** Colour of the land at a height: grassy flats, a sandy shore, then rock. */
export function landColor(h) {
  if (h < 4) return COLORS.grass;
  if (h < 30) return COLORS.sand;
  if (h < 190) return COLORS.grass;
  if (h < 330) return COLORS.grassDark;
  if (h < 480) return COLORS.rock;
  return COLORS.snow;
}

// ---------------------------------------------------------------------------
// Sky, sea and terrain drawing
// ---------------------------------------------------------------------------

/** Paint the sky gradient, the sun and the drifting clouds. */
export function drawSky(ctx, cam, terrain, time) {
  const horizonY = CANVAS_H * 0.52 + cam.pitch * FOCAL;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(Math.max(0.15, Math.min(0.85, horizonY / CANVAS_H)), COLORS.skyMid);
  g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The sun hangs low ahead-left of the route, warm and steady.
  const sun = project(cam, cam.x - 2600, 1500, cam.z + 9000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.sx, sun.sy, 4, sun.sx, sun.sy, 130);
    glow.addColorStop(0, COLORS.sunCore);
    glow.addColorStop(0.35, COLORS.sunGlow);
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.sx, sun.sy, 130, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds drift slowly with the wind, drawn as soft puffs.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const c of terrain.clouds) {
    const driftX = c.x + time * c.drift;
    const p = project(cam, driftX, c.y, c.z);
    if (!p || p.sy > CANVAS_H * 0.75) continue;
    const s = (c.s * FOCAL) / p.depth;
    if (s < 4) continue;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, s, s * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(p.sx - s * 0.55, p.sy + s * 0.08, s * 0.6, s * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(p.sx + s * 0.55, p.sy + s * 0.08, s * 0.6, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paint the sea from the horizon down, with a slow shimmer. */
export function drawSea(ctx, cam, time) {
  const horizonY = CANVAS_H * 0.52 + cam.pitch * FOCAL;
  const g = ctx.createLinearGradient(0, horizonY, 0, CANVAS_H);
  g.addColorStop(0, COLORS.seaShallow);
  g.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.max(0, horizonY), CANVAS_W, CANVAS_H);
  // Shimmer lines that slide with time, only below the horizon.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const y = horizonY + 30 + ((i * 53 + time * 12) % 320);
    if (y > CANVAS_H) continue;
    const w = 60 + (i % 5) * 40;
    const x = ((i * 331 + time * 8) % (CANVAS_W + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Terrain strips, runway and rings
// ---------------------------------------------------------------------------

/**
 * Draw the land as perspective strips, far to near, so nearer ground
 * overwrites farther ground. Each strip is the terrain cross-section at one
 * depth; columns where the land is above the sea get a filled quad.
 */
export function drawTerrainStrips(ctx, cam, terrain) {
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const horizonY = CANVAS_H * 0.52 + cam.pitch * FOCAL;
  const cols = 96;
  const colW = CANVAS_W / cols;
  // Log-spaced depths: dense nearby where the ground moves fastest.
  const slices = 46;
  const depths = [];
  for (let i = 0; i < slices; i++) {
    const t = i / (slices - 1);
    depths.push(VIEW_NEAR * Math.pow(VIEW_FAR / VIEW_NEAR, t));
  }
  // Screen y of the ground at each column, for the previous (farther) slice.
  let prevSy = new Float32Array(cols);
  let prevH = new Float32Array(cols);
  for (let i = 0; i < slices; i++) {
    const d = depths[i];
    const fwdX = sinH * d;
    const fwdZ = cosH * d;
    const curSy = new Float32Array(cols);
    const curH = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const sx = (c + 0.5) * colW;
      const lateral = ((sx - CANVAS_W / 2) * d) / FOCAL;
      const wx = cam.x + fwdX + cosH * lateral;
      const wz = cam.z + fwdZ - sinH * lateral;
      const h = terrain.heightAt(wx, wz);
      curH[c] = h;
      curSy[c] = horizonY - ((h - cam.y) * FOCAL) / d;
    }
    if (i > 0) {
      // Fill runs of above-water columns between this slice and the last.
      let runStart = -1;
      for (let c = 0; c <= cols; c++) {
        const above = c < cols && curH[c] > 2;
        if (above && runStart < 0) runStart = c;
        if (!above && runStart >= 0) {
          fillStripRun(ctx, runStart, c - 1, colW, prevSy, curSy, prevH, curH);
          runStart = -1;
        }
      }
    }
    prevSy = curSy;
    prevH = curH;
  }
}

/** Fill one contiguous run of land columns between two depth slices. */
function fillStripRun(ctx, a, b, colW, prevSy, curSy, prevH, curH) {
  const x0 = a * colW;
  const x1 = (b + 1) * colW;
  // Colour by the average height of the run's near edge.
  let sum = 0;
  for (let c = a; c <= b; c++) sum += curH[c];
  ctx.fillStyle = landColor(sum / (b - a + 1));
  ctx.beginPath();
  ctx.moveTo(x0, prevSy[a]);
  for (let c = a; c <= b; c++) ctx.lineTo((c + 1) * colW, prevSy[c]);
  for (let c = b; c >= a; c--) ctx.lineTo((c + 1) * colW, curSy[c]);
  ctx.lineTo(x0, curSy[a]);
  ctx.closePath();
  ctx.fill();
  // A faint darker edge along the near side gives the ground its relief.
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, curSy[a]);
  for (let c = a; c <= b; c++) ctx.lineTo((c + 1) * colW, curSy[c]);
  ctx.stroke();
}

/** Draw a runway strip: dark asphalt, white edges and centre dashes. */
export function drawRunway(ctx, cam, runway) {
  const hw = runway.halfWidth;
  const corners = [
    project(cam, runway.x - hw, 2, runway.z),
    project(cam, runway.x + hw, 2, runway.z),
    project(cam, runway.x + hw, 2, runway.z + runway.length),
    project(cam, runway.x - hw, 2, runway.z + runway.length),
  ];
  if (corners.some((p) => p === null)) return;
  ctx.fillStyle = COLORS.runway;
  ctx.beginPath();
  ctx.moveTo(corners[0].sx, corners[0].sy);
  for (const p of corners.slice(1)) ctx.lineTo(p.sx, p.sy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.runwayEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Centre dashes, marching away from the threshold.
  ctx.fillStyle = COLORS.runwayEdge;
  const dashes = 8;
  for (let i = 0; i < dashes; i++) {
    const z0 = runway.z + (i + 0.25) * (runway.length / dashes);
    const z1 = runway.z + (i + 0.7) * (runway.length / dashes);
    const a = project(cam, runway.x, 3, z0);
    const b = project(cam, runway.x, 3, z1);
    if (!a || !b) continue;
    const w = Math.max(1.5, (3 * FOCAL) / a.depth);
    ctx.fillRect(a.sx - w / 2, Math.min(a.sy, b.sy), w, Math.abs(a.sy - b.sy) + 1);
  }
  // Threshold chevrons at the near end.
  const t0 = project(cam, runway.x - hw + 6, 3, runway.z + 8);
  const t1 = project(cam, runway.x + hw - 6, 3, runway.z + 8);
  if (t0 && t1) {
    ctx.strokeStyle = COLORS.runwayEdge;
    ctx.lineWidth = Math.max(2, 90 / t0.depth);
    ctx.beginPath();
    ctx.moveTo(t0.sx, t0.sy);
    ctx.lineTo(t1.sx, t1.sy);
    ctx.stroke();
  }
}

/** Draw one glowing target ring, pulsing gently, with its distance. */
export function drawRing(ctx, cam, ring, time, isNext) {
  const p = project(cam, ring.x, ring.y, ring.z);
  if (!p) return;
  const r = (ring.r * FOCAL) / p.depth;
  if (r < 2 || r > 900) return;
  const pulse = isNext ? 1 + 0.07 * Math.sin(time * 4) : 1;
  const rr = r * pulse;
  ctx.save();
  ctx.globalAlpha = isNext ? 0.95 : 0.45;
  // Halo.
  ctx.strokeStyle = COLORS.ringGlow;
  ctx.lineWidth = Math.max(2, rr * 0.28);
  ctx.globalAlpha *= 0.35;
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, rr, 0, Math.PI * 2);
  ctx.stroke();
  // The ring itself.
  ctx.globalAlpha = isNext ? 0.95 : 0.5;
  ctx.strokeStyle = isNext ? COLORS.ring : '#c9b458';
  ctx.lineWidth = Math.max(2, rr * 0.1);
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, rr, 0, Math.PI * 2);
  ctx.stroke();
  // Tick marks around the rim, like a clock face.
  ctx.lineWidth = Math.max(1.5, rr * 0.05);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(p.sx + Math.cos(a) * rr * 0.82, p.sy + Math.sin(a) * rr * 0.82);
    ctx.lineTo(p.sx + Math.cos(a) * rr * 0.98, p.sy + Math.sin(a) * rr * 0.98);
    ctx.stroke();
  }
  if (isNext && p.depth > 300) {
    ctx.font = `bold ${Math.max(13, Math.min(22, rr * 0.22))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff8d6';
    ctx.fillText(`${Math.round(p.depth)} ft`, p.sx, p.sy - rr - 10);
  }
  ctx.restore();
}

