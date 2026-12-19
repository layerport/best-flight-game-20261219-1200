// Sky Courier — missions: three sorties, rings, landings and scoring.
// One job: what a sortie asks of the pilot, and whether it was flown well.

import { ROUTE_LENGTH, STRIP_HALF_WIDTH, RING_RADIUS, SCORE_RING, SCORE_LANDING, SCORE_TIME_BONUS, GENTLE_VSPEED, GENTLE_SPEED } from './config.js';
import { makeRng, randRange } from './random.js';

export const SORTIE_COUNT = 3;

/** The far airstrip every sortie ends on. */
export function destinationRunway() {
  return { x: 0, z: ROUTE_LENGTH, length: 900, halfWidth: STRIP_HALF_WIDTH, name: 'Coral Bay' };
}

/** The home strip the plane starts on. */
export function homeRunway() {
  return { x: 0, z: 0, length: 900, halfWidth: STRIP_HALF_WIDTH, name: 'Palm Harbour' };
}

const SORTIE_NAMES = ['First Light', 'Crosswind Mail', 'Storm Post'];
const SORTIE_BRIEFS = [
  'Calm morning, full tank. Thread the four rings over the lagoon, then put her down gentle on the Coral Bay strip.',
  'The sea breeze is up and the gusts push you sideways. Five rings this time, and the tank is the same size. Mind your drift.',
  'Six rings, a low cloud deck and the strongest gusts of the season. Fly smooth, watch the fuel, and bring the mail home.',
];

/**
 * Build one sortie. Rings march down the route from the home strip to
 * Coral Bay, each offset sideways and up or down so the pilot must work.
 */
export function buildMission(index, seed) {
  const rng = makeRng(seed * 331 + index * 97 + 7);
  const ringCount = 4 + index;
  const rings = [];
  for (let i = 0; i < ringCount; i++) {
    const t = (i + 1) / (ringCount + 1);
    rings.push({
      x: randRange(rng, -650, 650) * (0.4 + 0.6 * (i % 2 === 0 ? 1 : 0.7)),
      y: randRange(rng, 260, 560),
      z: 1500 + t * (ROUTE_LENGTH - 2600),
      r: RING_RADIUS,
      passed: false,
    });
  }
  return {
    index,
    name: SORTIE_NAMES[index] || `Sortie ${index + 1}`,
    brief: SORTIE_BRIEFS[index] || 'Fly the rings, land gentle.',
    rings,
    runway: destinationRunway(),
    home: homeRunway(),
    windStrength: [0, 15, 27][index] || 0,
    fuelStart: [100, 100, 92][index] || 100,
    parTime: [150, 170, 200][index] || 180,
    score: 0,
    time: 0,
  };
}

/** The next ring the pilot must fly through, or null when all are done. */
export function nextRing(mission) {
  return mission.rings.find((r) => !r.passed) || null;
}

/** How many rings are still unflown. */
export function ringsRemaining(mission) {
  return mission.rings.filter((r) => !r.passed).length;
}

/** True when the plane is inside a ring's circle; marks it passed. */
export function checkRing(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.z - ring.z;
  return dx * dx + dy * dy + dz * dz < ring.r * ring.r;
}

/**
 * Judge a touchdown. Call it the moment the wheels first touch after being
 * airborne, passing the sink rate at that moment.
 * Returns 'landed' | 'landed-short' | 'crash-hard' | 'crash-terrain'.
 */
export function evaluateTouchdown(plane, mission, sinkAtTouch) {
  const r = mission.runway;
  const overRunway =
    Math.abs(plane.x - r.x) <= r.halfWidth + 12 &&
    plane.z >= r.z - 60 &&
    plane.z <= r.z + r.length + 80;
  const gentle = sinkAtTouch >= -GENTLE_VSPEED && plane.speed <= GENTLE_SPEED;
  const allRings = ringsRemaining(mission) === 0;
  if (overRunway && gentle) return allRings ? 'landed' : 'landed-short';
  if (overRunway) return 'crash-hard';
  return 'crash-terrain';
}

/** Points for flying a ring, added to the sortie score. */
export function scoreRing(mission) {
  mission.score += SCORE_RING;
  return SCORE_RING;
}

/** Points for a completed delivery: landing plus a bonus for beating par. */
export function scoreLanding(mission, fuelLeft) {
  const timeBonus = Math.max(0, Math.round((mission.parTime - mission.time) * SCORE_TIME_BONUS));
  const fuelBonus = Math.round(fuelLeft * 2);
  const gained = SCORE_LANDING + timeBonus + fuelBonus;
  mission.score += gained;
  return { gained, timeBonus, fuelBonus };
}

/** One line telling the pilot what to do next, for the HUD. */
export function objectiveText(mission, plane) {
  const left = ringsRemaining(mission);
  if (left > 0) {
    const ring = nextRing(mission);
    const where = ring.x < -180 ? 'left' : ring.x > 180 ? 'right' : 'ahead';
    const dist = plane
      ? Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z))
      : Math.max(0, Math.round(ring.z));
    return `Ring ${mission.rings.length - left + 1} of ${mission.rings.length} — ${where}, ${dist} ft`;
  }
  return `All rings flown — land at ${mission.runway.name}`;
}

/** Short human words for a touchdown result, shown on the end screen. */
export function touchdownWords(result) {
  if (result === 'landed') return 'Delivery complete — the mail is home.';
  if (result === 'landed-short') return 'Down safe, but rings were missed — the run counts short.';
  if (result === 'crash-hard') return 'Too hard on the strip — the undercarriage gave up.';
  return 'Down in the rough — the plane will not fly again today.';
}
