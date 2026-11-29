// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 30;

export const FIGHTER = {
  width: 62,
  height: 168,
  walkSpeed: 265,
  jumpVel: 800,
  gravity: 2350,
  dashSpeed: 740,
  dashTime: 0.16,
  dashCooldown: 0.55,
};

// One move each: jab is fast and short, kick is long and heavy but slow to recover,
// special throws a projectile and costs meter. Times are in seconds.
export const MOVES = {
  jab: {
    range: 98, damage: 6, chip: 1,
    startup: 0.06, active: 0.05, recovery: 0.13,
    hitstun: 0.18, blockstun: 0.11, knockback: 70,
    hitstop: 0.05, meter: 5, sound: 'jab',
  },
  kick: {
    range: 142, damage: 13, chip: 2,
    startup: 0.16, active: 0.07, recovery: 0.30,
    hitstun: 0.28, blockstun: 0.18, knockback: 190,
    hitstop: 0.09, meter: 9, sound: 'kick',
  },
  special: {
    range: 0, damage: 10, chip: 2,
    startup: 0.20, active: 0.05, recovery: 0.34,
    hitstun: 0.24, blockstun: 0.15, knockback: 130,
    hitstop: 0.05, meter: 0, sound: 'special',
  },
};

export const PROJECTILE = {
  speed: 470, width: 52, height: 34, heightAboveGround: 96,
};

export const PALETTE = {
  backdrop: '#1a0f1e',
  skyTop: '#2b1b4d',
  skyMid: '#7a2e4d',
  skyLow: '#e0643a',
  sun: '#ffb347',
  sunCore: '#ffe9a8',
  mountainFar: '#4a2b52',
  mountainNear: '#2e1a33',
  floorTop: '#5a3a28',
  floor: '#3a2418',
  floorLine: '#6b4630',
  lanternGlow: '#ffcf6e',
  lanternRed: '#d9382b',
  lanternGold: '#f2a541',
  torchFlame: '#ff9a2a',
  torchFlameCore: '#ffe27a',
  text: '#fff3e0',
  muted: '#d8b48f',
  panel: 'rgba(24, 10, 20, 0.88)',
  panelEdge: '#ffb347',
  pyra: '#ff7a2a',
  pyraDark: '#c33d12',
  pyraLight: '#ffd9a0',
  pyraFlame: '#ffcf3d',
  marina: '#2ec4b6',
  marinaDark: '#0f6f6a',
  marinaLight: '#b8f2e6',
  marinaWave: '#7fd8ff',
  healthFull: '#ffcf3d',
  healthLow: '#ff4d2e',
  healthBack: '#2a1420',
  meterFlame: '#ff7a2a',
  meterWave: '#2ec4b6',
  spark: '#ffe27a',
  sparkHeavy: '#ff8a3d',
  blockSpark: '#9fd8ff',
  damageText: '#ffffff',
  chipText: '#9fd8ff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
