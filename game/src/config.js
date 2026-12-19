// Sky Courier — shared tuning constants.
// One job: every magic number the other modules agree on lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Perspective: focal length in pixels for the pseudo-3D projection.
export const FOCAL = 640;
export const VIEW_FAR = 6800; // farthest terrain slice, in feet
export const VIEW_NEAR = 60; // nearest terrain slice, in feet

// Flight model (arcade, but honest about energy).
export const STALL_SPEED = 55; // knots — below this the wing stops flying
export const MAX_SPEED = 170; // knots at full throttle, level flight
export const TAKEOFF_SPEED = 62; // knots — enough lift to leave the strip
export const CLIMB_RATE = 14; // ft/s at full power, level pitch
export const SINK_RATE = 11; // ft/s gliding with the throttle closed
export const TURN_RATE = 0.55; // rad/s of heading per rad of bank
export const ROLL_RATE = 2.4; // rad/s the wings roll toward the stick
export const PITCH_RATE = 0.55; // rad/s of pitch change
export const MAX_BANK = 1.05; // rad — about 60 degrees
export const MAX_PITCH = 0.42; // rad — about 24 degrees
export const FUEL_BURN = 0.55; // percent of tank per second at full throttle
export const FUEL_IDLE = 0.12; // percent per second at idle
export const GENTLE_VSPEED = 9; // ft/s — sink slower than this to land soft
export const GENTLE_SPEED = 95; // knots — faster than this on touchdown is rough
export const CRASH_VSPEED = 26; // ft/s — harder than this on the ground is a crash

// Wind: gusts push the plane sideways; later sorties gust harder.
export const WIND_BASE = 0; // ft/s lateral drift, sortie 1 (calm morning)
export const WIND_GUST = 26; // ft/s peak gust strength, sortie 3
export const GUST_PERIOD = 7; // seconds between gust peaks

// Screenshot poses the game can be opened in (?shot=...&seed=...).
export const SHOTS = ['start', 'fly', 'ring', 'land'];

// The world: feet, with the route running down +Z from the home strip.
export const ROUTE_LENGTH = 11500; // feet from home strip to the far strip
export const STRIP_HALF_WIDTH = 55; // feet
export const RING_RADIUS = 95; // feet — generous, flying is the fun part
export const SCORE_RING = 250;
export const SCORE_LANDING = 500;
export const SCORE_TIME_BONUS = 5; // points per second under par, on landing

// Palette — one warm island style for sky, sea and land alike.
export const COLORS = {
  skyTop: '#2f6fb4',
  skyMid: '#7fb6dd',
  skyLow: '#cfe8f2',
  sunCore: '#fff3b0',
  sunGlow: '#ffd76a',
  seaDeep: '#14608f',
  seaShallow: '#2f8fb8',
  sand: '#e8d29a',
  grass: '#5da24a',
  grassDark: '#3f7d33',
  rock: '#8a7a6a',
  snow: '#f2f2ee',
  cloud: '#ffffff',
  runway: '#3c3f45',
  runwayEdge: '#f4f4ee',
  ring: '#ffcf3d',
  ringGlow: '#ffe98a',
  hudPanel: 'rgba(8, 22, 38, 0.62)',
  hudText: '#eaf6ff',
  hudAmber: '#ffcf3d',
  hudRed: '#ff5d4d',
  hudGreen: '#7ee787',
  planeCream: '#fdf3d8',
  planeRed: '#c0392b',
  planeDark: '#2c2f36',
};

export const GAME_NAME = 'Sky Courier';
export const GAME_TAGLINE = 'Island mail run — rings, wind, and one gentle landing.';
