// The screenshot scenes behind ?shot=start|punch|special|ko. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a small scripted autopilot, so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { PHASE_FIGHT, PHASE_ROUND_END } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const LIMIT_SECONDS = 60;

function emptyPad() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false, dash: false };
}

/** P1 walks to jab range and jabs; P2 stands still. Returns pads for one step. */
function jabAutopilot(world) {
  const p1 = world.state.fighters[0];
  const p2 = world.state.fighters[1];
  const pad1 = emptyPad();
  const pad2 = emptyPad();
  const distance = Math.abs(p2.x - p1.x);
  const attacking = p1.state === 'jab' || p1.state === 'kick' || p1.state === 'special';
  const stunned = p1.state === 'hit' || p1.state === 'blockstun';
  if (!attacking && !stunned && p1.state !== 'dash') {
    if (distance > 96) {
      if (p2.x > p1.x) pad1.right = true;
      else pad1.left = true;
    } else {
      pad1.jab = true;
    }
  }
  return { pad1, pad2 };
}

function stageStart(world) {
  world.reset();
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.tickAmbient(STEP);
  return { screen: SCREEN_TITLE };
}

function stagePunch(world) {
  world.reset();
  world.state.phase = PHASE_FIGHT;
  world.state.phaseT = 1; // past the FIGHT! banner
  for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
    const { pad1, pad2 } = jabAutopilot(world);
    world.step(STEP, pad1, pad2);
    const defender = world.state.fighters[1];
    if (defender.state === 'hit' || world.state.floaters.length > 0) {
      // Let the hit spark and damage number sit for a few frames, then freeze.
      for (let j = 0; j < 3; j += 1) world.step(STEP, emptyPad(), emptyPad());
      break;
    }
  }
  return { screen: SCREEN_PLAY };
}

function stageSpecial(world) {
  world.reset();
  world.state.phase = PHASE_FIGHT;
  world.state.phaseT = 1;
  world.state.fighters[0].meter = 100; // full meter, ready to throw
  let thrown = false;
  for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
    const pad1 = emptyPad();
    const pad2 = emptyPad();
    if (!thrown) {
      pad1.special = true;
      thrown = true;
    }
    world.step(STEP, pad1, pad2);
    const proj = world.state.projectiles[0];
    if (proj && proj.x > FIELD.width / 2 - 60 && proj.x < FIELD.width / 2 + 140) break; // mid-flight
  }
  return { screen: SCREEN_PLAY };
}

function stageKo(world) {
  world.reset();
  world.state.phase = PHASE_FIGHT;
  world.state.phaseT = 1;
  for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
    const { pad1, pad2 } = jabAutopilot(world);
    world.step(STEP, pad1, pad2);
    if (world.state.phase === PHASE_ROUND_END && world.state.roundEndReason === 'ko') break;
  }
  // Let the K.O. banner pop for a few frames, then freeze.
  for (let j = 0; j < 8; j += 1) world.step(STEP, emptyPad(), emptyPad());
  return { screen: SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (start, punch, special or ko; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'punch') return stagePunch(world);
  if (name === 'special') return stageSpecial(world);
  if (name === 'ko') return stageKo(world);
  return stageStart(world);
}
