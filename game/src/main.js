// Sky Courier — the game loop and the state machine.
// One job: run the game, from the title screen to the delivery, and back.

import { CANVAS_W, CANVAS_H } from './config.js';
import { makeTerrain } from './terrain.js';
import { makePlane, stepPlane } from './plane.js';
import { buildMission, nextRing, checkRing, scoreRing, scoreLanding, evaluateTouchdown, touchdownWords, SORTIE_COUNT } from './missions.js';
import { makeAudio, startAudio, updateEngineSound, playRingChime, playLandingFanfare, playCrashThud, playFuelWarning, playClick, setMuted } from './audio.js';
import { makeInput, attachInput, keyPressed, stickFromInput, clickedRect, consumeFrame } from './input.js';
import { drawScene, drawHud, drawTitle, drawHowTo, drawBriefing, drawPaused, drawEnd } from './render.js';
import { gustAt } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot') || '';

const audio = makeAudio();
const input = attachInput(makeInput(), canvas);

/** A fresh game: new world, first sortie, plane on the home strip. */
function newGame() {
  return {
    mode: 'title',
    seed,
    terrain: makeTerrain(seed),
    mission: buildMission(0, seed),
    plane: makePlane(),
    time: 0,
    totalScore: 0,
    windNow: 0,
    message: '',
    messageTimer: 0,
    endResult: '',
    endWords: '',
    endBonus: '',
    fuelWarned: false,
    buttons: {},
    shotApplied: false,
  };
}

let game = newGame();
game.plane.fuel = game.mission.fuelStart;

// The first gesture wakes the sound engine; browsers demand a gesture.
window.addEventListener('pointerdown', () => startAudio(audio), { once: true });
window.addEventListener('keydown', () => startAudio(audio), { once: true });

/** Start one sortie from the beginning: fresh plane, fresh rings. */
function startSortie(index) {
  game.mission = buildMission(index, seed);
  game.plane = makePlane();
  game.plane.fuel = game.mission.fuelStart;
  game.message = '';
  game.messageTimer = 0;
  game.fuelWarned = false;
  game.mode = 'briefing';
}

/** The plane is over a strip when it is inside either runway's footprint. */
function overAnyRunway(plane) {
  for (const r of [game.mission.home, game.mission.runway]) {
    if (Math.abs(plane.x - r.x) <= r.halfWidth + 12 && plane.z >= r.z - 60 && plane.z <= r.z + r.length + 80) {
      return true;
    }
  }
  return false;
}

/** End the sortie with a result: landings score, crashes do not. */
function endSortie(result) {
  game.endResult = result;
  game.endWords = touchdownWords(result);
  game.endBonus = '';
  if (result === 'landed') {
    const bonus = scoreLanding(game.mission, game.plane.fuel);
    game.totalScore += game.mission.score;
    game.endBonus = `Landing ${500} + time bonus ${bonus.timeBonus} + fuel bonus ${bonus.fuelBonus} = ${bonus.gained} pts`;
    playLandingFanfare(audio);
  } else if (result === 'landed-short') {
    game.totalScore += game.mission.score;
    playLandingFanfare(audio);
  } else {
    playCrashThud(audio);
  }
  game.mode = 'ended';
}

/** One frame of flying: wind, physics, rings, and the ground below. */
function stepFlying(dt) {
  const plane = game.plane;
  const mission = game.mission;
  game.windNow = mission.windStrength * gustAt(game.time, seed + mission.index);
  const wasAirborne = !plane.onGround;
  const sinkBefore = plane.vspeed;
  const groundH = Math.max(game.terrain.heightAt(plane.x, plane.z), 0);
  stepPlane(plane, stickFromInput(input), dt, game.windNow, groundH);
  mission.time += dt;

  // The next ring, when the plane threads it, pays and chimes.
  const ring = nextRing(mission);
  if (ring && checkRing(plane, ring)) {
    ring.passed = true;
    scoreRing(mission);
    game.message = `Ring! +250`;
    game.messageTimer = 2.2;
    playRingChime(audio);
  }

  // Fuel gone: the engine quits, and the pilot has one glide left.
  if (plane.fuel <= 0 && !game.fuelWarned) {
    game.fuelWarned = true;
    game.message = 'Fuel empty — glide her in!';
    game.messageTimer = 3;
    playFuelWarning(audio);
  }

  // Wheels down after being airborne: judge the touchdown. Any contact
  // with the ground counts — a hillside at speed is a crash, not a slide.
  const touchedGround = plane.y <= groundH + 0.5;
  if (wasAirborne && touchedGround) {
    endSortie(evaluateTouchdown(plane, mission, sinkBefore));
    return;
  }
  // Rolling off the strip into the rough at speed is a crash, not a taxi.
  if (plane.onGround && plane.speed > 8 && !overAnyRunway(plane)) {
    endSortie('crash-terrain');
    return;
  }
  updateEngineSound(audio, plane.throttle, !plane.onGround);
}

/** Move between screens with keys and clicks. */
function handleScreens() {
  if (keyPressed(input, 'm')) {
    setMuted(audio, !audio.muted);
  }
  if (game.mode === 'title') {
    if (keyPressed(input, 'enter') || clickedRect(input, game.buttons.start)) {
      playClick(audio);
      startSortie(0);
    } else if (keyPressed(input, 'h') || clickedRect(input, game.buttons.how)) {
      playClick(audio);
      game.mode = 'howto';
    } else if (clickedRect(input, game.buttons.mute)) {
      setMuted(audio, !audio.muted);
    }
  } else if (game.mode === 'howto') {
    if (keyPressed(input, 'enter') || keyPressed(input, 'escape') || input.clicked) {
      game.mode = 'title';
    }
  } else if (game.mode === 'briefing') {
    if (keyPressed(input, 'enter') || clickedRect(input, game.buttons.fly)) {
      playClick(audio);
      game.mode = 'flying';
    }
  } else if (game.mode === 'flying') {
    if (keyPressed(input, 'p') || keyPressed(input, 'escape')) game.mode = 'paused';
    else if (keyPressed(input, 'r')) startSortie(game.mission.index);
  } else if (game.mode === 'paused') {
    if (keyPressed(input, 'p') || keyPressed(input, 'enter') || keyPressed(input, 'escape')) game.mode = 'flying';
    else if (keyPressed(input, 'r')) startSortie(game.mission.index);
  } else if (game.mode === 'ended') {
    const next = game.endResult === 'landed' && game.mission.index + 1 < SORTIE_COUNT;
    if (keyPressed(input, 'r') || clickedRect(input, game.buttons.retry)) {
      startSortie(game.mission.index);
    } else if ((keyPressed(input, 'enter') || clickedRect(input, game.buttons.next)) && next) {
      startSortie(game.mission.index + 1);
    } else if (keyPressed(input, 'enter') && !next) {
      startSortie(game.mission.index);
    } else if (clickedRect(input, game.buttons.title)) {
      game = newGame();
      game.plane.fuel = game.mission.fuelStart;
    }
  }
}

// ---------------------------------------------------------------------------
// Screenshot poses: ?shot=start|fly|ring|land&seed=1
// Each one parks the game in a fixed, attractive state for a still image.
// ---------------------------------------------------------------------------

/** Pose the plane and the mission for one named screenshot. */
function applyShot(name) {
  const p = game.plane;
  const m = game.mission;
  if (name === 'start') {
    game.mode = 'title';
    p.y = 420;
    p.z = 1200;
    p.speed = 112;
    p.throttle = 68;
    p.pitch = 0.02;
  } else if (name === 'fly') {
    game.mode = 'flying';
    m.time = 42;
    game.totalScore = 500;
    p.y = 430;
    p.z = 2400;
    p.x = 120;
    const ring0 = nextRing(m);
    p.heading = Math.atan2(ring0.x - p.x, ring0.z - p.z);
    p.speed = 122;
    p.throttle = 72;
    p.fuel = 78;
    p.onGround = false;
  } else if (name === 'ring') {
    game.mode = 'flying';
    m.time = 58;
    game.totalScore = 500;
    const ring = nextRing(m);
    p.x = ring.x * 0.4;
    p.y = ring.y;
    p.z = ring.z - 750;
    p.heading = Math.atan2(ring.x - p.x, ring.z - p.z);
    p.speed = 118;
    p.throttle = 70;
    p.fuel = 71;
    p.onGround = false;
  } else if (name === 'land') {
    game.mode = 'flying';
    m.time = 128;
    game.totalScore = 1250;
    for (const r of m.rings) r.passed = true;
    p.x = -40;
    p.y = 140;
    p.z = m.runway.z - 700;
    p.speed = 82;
    p.throttle = 34;
    p.fuel = 41;
    p.onGround = false;
  }
  game.shotApplied = true;
}

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

let last = performance.now();

/** One frame: advance the clock, step the game, draw it, forget the keys. */
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.time += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;

  if (!game.shotApplied && shot) applyShot(shot);
  if (game.mode === 'flying') stepFlying(dt);
  handleScreens();

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (game.mode === 'title') {
    game.buttons = drawTitle(ctx, game, game.time, audio.muted);
  } else if (game.mode === 'howto') {
    drawScene(ctx, game, game.time);
    drawHowTo(ctx);
  } else if (game.mode === 'briefing') {
    drawScene(ctx, game, game.time);
    game.buttons = drawBriefing(ctx, game);
  } else if (game.mode === 'flying' || game.mode === 'paused') {
    drawScene(ctx, game, game.time);
    drawHud(ctx, game);
    if (game.mode === 'paused') drawPaused(ctx);
  } else if (game.mode === 'ended') {
    drawScene(ctx, game, game.time);
    game.buttons = drawEnd(ctx, game);
  }
  consumeFrame(input);
  requestAnimationFrame(frame);
}

// For play-testing and screenshots: the live game, reachable from the page.
window.__skyCourier = { get game() { return game; }, seed, shot };
requestAnimationFrame(frame);

