// Sky Courier — sound, made from oscillators, no audio files.
// One job: the engine's hum, the ring chime, and the landing fanfare.

/** Create the sound engine. Nothing sounds until the player interacts. */
export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    muted: false,
    started: false,
  };
}

/** Start the audio graph. Call from a user gesture (key or click). */
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);

    // The engine: two detuned sawtooth oscillators through a lowpass.
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.connect(audio.master);
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineGain.connect(filter);
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 52;
    audio.engineOsc.connect(audio.engineGain);
    audio.engineOsc2 = audio.ctx.createOscillator();
    audio.engineOsc2.type = 'sawtooth';
    audio.engineOsc2.frequency.value = 78;
    audio.engineOsc2.connect(audio.engineGain);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    audio.started = true;
  } catch (e) {
    // Sound is garnish; a silent game is still a game.
    audio.started = false;
  }
}

/** The engine follows the throttle: louder and higher as the power rises. */
export function updateEngineSound(audio, throttle, airborne) {
  if (!audio.started || !audio.engineGain) return;
  const t = audio.ctx.currentTime;
  const target = airborne || throttle > 2 ? 0.05 + (throttle / 100) * 0.11 : 0;
  audio.engineGain.gain.setTargetAtTime(target, t, 0.12);
  audio.engineOsc.frequency.setTargetAtTime(46 + throttle * 0.85, t, 0.1);
  audio.engineOsc2.frequency.setTargetAtTime(69 + throttle * 1.28, t, 0.1);
}

/** One short note on a sine oscillator. */
function blip(audio, freq, when, dur, vol) {
  if (!audio.started) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Two bright notes when the plane threads a ring. */
export function playRingChime(audio) {
  if (!audio.started || audio.muted) return;
  blip(audio, 880, 0, 0.22, 0.32);
  blip(audio, 1318, 0.09, 0.3, 0.28);
}

/** A little rising fanfare for a delivery made. */
export function playLandingFanfare(audio) {
  if (!audio.started || audio.muted) return;
  blip(audio, 523, 0, 0.25, 0.3);
  blip(audio, 659, 0.12, 0.25, 0.3);
  blip(audio, 784, 0.24, 0.4, 0.32);
}

/** A low thud for a crash, made from filtered noise. */
export function playCrashThud(audio) {
  if (!audio.started || audio.muted) return;
  try {
    const dur = 0.5;
    const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * dur, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start();
  } catch (e) {
    // Silence is acceptable; the crash is visible either way.
  }
}

/** Mute or unmute everything at once. */
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

/** A soft click for menu buttons, so the interface answers back. */
export function playClick(audio) {
  if (!audio.started || audio.muted) return;
  blip(audio, 660, 0, 0.07, 0.18);
}

/** A low warning tone when the fuel needle drops under a quarter tank. */
export function playFuelWarning(audio) {
  if (!audio.started || audio.muted) return;
  blip(audio, 330, 0, 0.18, 0.25);
  blip(audio, 330, 0.22, 0.18, 0.25);
}
